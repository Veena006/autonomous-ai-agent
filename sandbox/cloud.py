"""One disposable E2B VM per execution. No local execution fallback."""
import io
import logging
from pathlib import Path
import shlex
import tarfile
import threading
from functools import lru_cache

from e2b import Sandbox, CommandExitException, TimeoutException
from packaging.requirements import Requirement, InvalidRequirement

from config.settings import get_settings
from config.project_limits import MAX_PROJECT_BYTES, MAX_PROJECT_FILES


class CloudError(RuntimeError):
    """Safe to show to the caller."""


@lru_cache
def _slots(limit):
    return threading.BoundedSemaphore(limit)


def _archive(project, code):
    files = {}
    if project is None:
        if code is not None:
            files["main.py"] = code.encode()
    else:
        total = 0
        for path in project.rglob("*"):
            if path.is_symlink():
                raise ValueError("Sandbox projects cannot include symbolic links.")
            if path.is_dir():
                continue
            if not path.is_file():
                raise ValueError("Only regular files are supported.")
            total += path.stat().st_size
            if total > MAX_PROJECT_BYTES or len(files) >= MAX_PROJECT_FILES:
                raise ValueError("Project exceeds sandbox upload limits.")
            files[path.relative_to(project).as_posix()] = path

    data = io.BytesIO()
    with tarfile.open(fileobj=data, mode="w") as archive:
        for name, source in files.items():
            content = source.read_bytes() if isinstance(source, Path) else source
            item = tarfile.TarInfo(name)
            item.size = len(content)
            item.mode = 0o444
            archive.addfile(item, io.BytesIO(content))
    requirements = files.get("requirements.txt")
    return data.getvalue(), requirements.read_bytes() if requirements else None


def _install(vm, requirements):
    if not requirements:
        raise ValueError("Approved dependencies require requirements.txt.")
    packages = []
    for line in requirements.decode().splitlines():
        line = line.partition("#")[0].strip()
        if not line:
            continue
        try:
            requirement = Requirement(line)
        except InvalidRequirement:
            raise ValueError("Use standard PyPI package requirements.") from None
        if requirement.url:
            raise ValueError("Direct package URLs are disabled.")
        packages.append(str(requirement))
    if packages:
        # No user project files or source builds during network access.
        cmd = ["python3", "-m", "pip", "install", "--isolated", "--only-binary=:all:",
               "--target", "/opt/agent-deps", "--no-cache-dir", "--", *packages]
        try:
            vm.commands.run(shlex.join(cmd), user="root", timeout=45, retain_output=False)
        except (CommandExitException, TimeoutException):
            raise CloudError("Dependency installation failed. Check PyPI wheel availability.") from None
    vm.update_network({"deny_out": ["0.0.0.0/0"], "allow_out": []})


def _execute(vm, command, timeout, limit):
    out, err = bytearray(), bytearray()

    def collect(buffer, chunk):
        remaining = limit - len(out) - len(err)
        if remaining > 0:
            buffer.extend(chunk.encode()[:remaining])

    argv = list(command)
    if argv[0] == "python":
        argv[0] = "python3"
    timed_out = False
    try:
        result = vm.commands.run(
            shlex.join(argv), cwd="/workspace/project", user="nobody",
            envs={"PYTHONUNBUFFERED": "1", "PYTHONDONTWRITEBYTECODE": "1",
                  "PYTHONPATH": "/opt/agent-deps", "HOME": "/tmp"},
            timeout=timeout, retain_output=False,
            on_stdout=lambda data: collect(out, data),
            on_stderr=lambda data: collect(err, data),
        )
        status = result.exit_code
    except CommandExitException as exc:
        status = exc.exit_code
    except TimeoutException:
        timed_out = True
        status = None
        err = bytearray(b"Execution timed out.")
    return dict(success=status == 0, exit_code=status, timed_out=timed_out,
                stdout=out.decode(errors="replace"), stderr=err.decode(errors="replace"))


def run(command, timeout, *, project: Path | None = None, code=None, install=False):
    settings = get_settings()
    key = settings.e2b_api_key.get_secret_value()
    if not key:
        raise CloudError("Set E2B_API_KEY on the backend to enable execution.")
    if not command or not 1 <= timeout <= 120:
        raise ValueError("Invalid sandbox command or timeout.")
    archive, requirements = _archive(project, code)
    slots = _slots(settings.e2b_max_concurrent)
    if not slots.acquire(blocking=False):
        raise CloudError("Execution capacity reached. Please retry shortly.")
    vm = None
    try:
        network = {"allow_public_traffic": False, "deny_out": ["0.0.0.0/0"]}
        if install:
            network["allow_out"] = ["pypi.org", "files.pythonhosted.org"]
        vm = Sandbox.create(template=settings.e2b_template, api_key=key, secure=True,
                            timeout=timeout + (90 if install else 40), network=network)
        if install:
            _install(vm, requirements)
        vm.files.write("/tmp/source.tar", archive, user="root")
        vm.commands.run(
            "mkdir -p /workspace/project && tar -xf /tmp/source.tar -C /workspace/project"
            " && chmod -R a+rX,a-w /workspace/project && rm /tmp/source.tar",
            user="root", timeout=10,
        )
        return _execute(vm, command, timeout, settings.sandbox_max_output_bytes)
    except (CloudError, ValueError):
        raise
    except Exception as exc:
        logging.error("E2B request failed (%s)", type(exc).__name__)
        raise CloudError("Sandbox unavailable. Check E2B key, template and quota.") from None
    finally:
        if vm is not None:
            try:
                vm.kill()
            except Exception:
                logging.warning("E2B cleanup failed. Sandbox lifetime is limited.")
        slots.release()
