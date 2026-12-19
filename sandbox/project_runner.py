"""Execute existing projects inside an isolated Docker sandbox."""

from __future__ import annotations

from dataclasses import dataclass
import shutil
import tempfile
from pathlib import Path


import docker
import requests
from docker.errors import DockerException

import json

import hashlib

from config.settings import get_settings


@dataclass
class ProjectExecutionResult:
    success: bool
    stdout: str
    stderr: str
    exit_code: int | None
    timed_out: bool = False


def create_project_copy(project_path: str) -> Path:
    """
    Create a temporary copy of an existing project.

    Reject symbolic links before and after copying
    to prevent unintended access outside the project.
    """

    original_source = Path(project_path).expanduser()

    if original_source.is_symlink():
        raise ValueError("Symbolic links are not supported.")

    source = original_source.resolve()

    if not source.exists() or not source.is_dir():
        raise ValueError("Invalid project directory.")

    # Reject existing symbolic links.
    for item in source.rglob("*"):
        if item.is_symlink():
            raise ValueError(
                f"Symbolic links are not supported: {item}"
            )

    temp_root = get_settings().sandbox_temp_dir
    if temp_root is not None:
        temp_root.mkdir(parents=True, exist_ok=True)
        temporary_directory = Path(
            tempfile.mkdtemp(prefix="agent_project_", dir=str(temp_root))
        )
    else:
        temporary_directory = Path(
            tempfile.mkdtemp(prefix="agent_project_")
        )

    project_copy = temporary_directory / source.name

    ignored = shutil.ignore_patterns(
        ".git",
        ".venv",
        "venv",
        "__pycache__",
        "node_modules",
        ".pytest_cache",
        ".agent_backups",
        ".env",
        ".env.*",
        "*.pem",
        "*.key",
        "*.p12",
        "*.pfx",
        "*.secret",
        "credentials.json",
        "service-account.json",
    )

    try:
        shutil.copytree(
            source,
            project_copy,
            ignore=ignored,
            symlinks=True,
        )

        # Reject symlinks that appeared during copying.
        for item in project_copy.rglob("*"):
            if item.is_symlink():
                raise ValueError(
                    f"Symbolic link detected during copying: {item}"
                )

        return project_copy

    except Exception:
        shutil.rmtree(
            temporary_directory,
            ignore_errors=True,
        )
        raise
def cleanup_project_copy(project_copy: Path) -> None:
    """
    Remove the temporary project copy and its parent directory.
    """

    project_copy = Path(project_copy).resolve()
    temporary_directory = project_copy.parent

    if not temporary_directory.name.startswith("agent_project_"):
        raise ValueError("Invalid temporary project directory.")

    if project_copy.exists():
        shutil.rmtree(temporary_directory)

def create_project_docker_client():
    """
    Connect to Docker and verify the connection.
    """

    try:
        client = docker.from_env(version="1.45")
        client.ping()

        print("Docker connection successful!")

        return client

    except DockerException as error:
        raise RuntimeError(
            f"Could not connect to Docker: {error}"
        ) from error


def execute_project(
    project_copy: Path,
    command: list[str],
    timeout: int = 30,
    image: str = "agent-sandbox:latest",
) -> ProjectExecutionResult:
    """
    Execute a command inside an isolated Docker container.
    The project directory is mounted read-only.
    """

    if get_settings().sandbox_provider == "e2b":
        from sandbox.cloud import run
        return ProjectExecutionResult(**run(
            command, timeout, project=project_copy, install=image == "e2b:approved"
        ))

    client = create_project_docker_client()
    container = None

    try:
        container = client.containers.create(
            image=image,
            command=command,
            working_dir="/workspace/project",
            volumes={
                str(project_copy.resolve()): {
                    "bind": "/workspace/project",
                    "mode": "ro",
                }
            },
            detach=True,
            network_disabled=True,
            mem_limit="256m",
            nano_cpus=500_000_000,
            pids_limit=64,
            read_only=True,
            tmpfs={
                "/tmp": "rw,noexec,nosuid,size=64m"
            },
            user="10001:10001",
            security_opt=["no-new-privileges:true"],
            cap_drop=["ALL"],
            environment={
                "PYTHONDONTWRITEBYTECODE": "1",
                "PYTHONUNBUFFERED": "1",
            },
        )

        container.start()
        try:
            result = container.wait(timeout=timeout)
            exit_code = result["StatusCode"]

            stdout = container.logs(
                stdout=True,
                stderr=False,
            )

            stderr = container.logs(
                stdout=False,
                stderr=True,
            )

            return ProjectExecutionResult(
                success=exit_code == 0,
                stdout=stdout[:1_000_000].decode(
                    "utf-8",
                    errors="replace",
                ),
                stderr=stderr[:1_000_000].decode(
                   "utf-8",
                   errors="replace",
                ),
                exit_code=exit_code,
            )

        except (
            requests.exceptions.ReadTimeout,
            requests.exceptions.ConnectionError,
        ):
            try:
                container.kill()
            except docker.errors.APIError:
                pass

            return ProjectExecutionResult(
                success=False,
                stdout="",
                stderr=f"Execution exceeded {timeout} seconds.",
                exit_code=None,
                timed_out=True,
            )
        except DockerException as error:
         return ProjectExecutionResult(
            success=False,
            stdout="",
            stderr=f"Docker execution error: {error}",
            exit_code=None,
        )

    finally:
        if container is not None:
            try:
                container.remove(force=True)
            except docker.errors.APIError:
                pass

        client.close()

def check_docker_dependencies(
    required_packages: list[str],
    image: str = "agent-sandbox:latest",
) -> dict:
    """
    Check which required packages are installed
    inside the Docker sandbox image.
    """

    script = """
import sys
import json
import re
from importlib import metadata

packages = json.loads(sys.argv[1])

installed = {
    re.sub(r"[-_.]+", "-", dist.metadata["Name"]).lower()
    for dist in metadata.distributions()
    if dist.metadata.get("Name")
}

results = {
    "installed": [],
    "missing": [],
}

for package in packages:
    normalized = re.sub(r"[-_.]+", "-", package).lower()

    if normalized in installed:
        results["installed"].append(package)
    else:
        results["missing"].append(package)

print(json.dumps(results))
"""

    if get_settings().sandbox_provider == "e2b":
        if not required_packages:
            return {"installed": [], "missing": []}
        from sandbox.cloud import run
        result = run(["python3", "-B", "-c", script, json.dumps(required_packages)], 15)
        if not result["success"]:
            raise RuntimeError("Sandbox dependency check failed.")
        return json.loads(result["stdout"])

    client = create_project_docker_client()
    container = None

    try:
        container = client.containers.create(
            image=image,
            command=[
                "python",
                "-B",
                "-c",
                script,
                json.dumps(required_packages),
            ],
            detach=True,
            network_disabled=True,
            mem_limit="256m",
            nano_cpus=500_000_000,
            pids_limit=64,
            read_only=True,
            user="10001:10001",
            security_opt=["no-new-privileges:true"],
            cap_drop=["ALL"],
        )

        container.start()

        result = container.wait(timeout=15)

        if result["StatusCode"] != 0:
            raise RuntimeError("Docker dependency check failed.")

        output = container.logs(
            stdout=True,
            stderr=False,
        )

        return json.loads(output.decode("utf-8"))

    finally:
        if container is not None:
            try:
                container.remove(force=True)
            except docker.errors.APIError:
                pass

        client.close()

def build_project_image(
    project_path: str,
    approved: bool = False,
) -> dict:
    """
    Build a project-specific Docker image using
    the project's requirements.txt.

    Building requires explicit user approval.
    """

    if approved is not True:
        return {
            "success": False,
            "error": "Docker image building requires approval.",
        }

    project = Path(project_path).resolve()

    if not project.exists() or not project.is_dir():
        raise ValueError("Invalid project directory.")

    requirements_file = project / "requirements.txt"

    if requirements_file.is_symlink():
        raise ValueError("Symbolic dependency files are not supported.")

    if not requirements_file.is_file():
        raise ValueError("requirements.txt not found.")

    dockerfile = Path(__file__).with_name("project.Dockerfile")

    if not dockerfile.is_file():
        raise FileNotFoundError("project.Dockerfile not found.")

    requirements_content = requirements_file.read_bytes()

    image_hash = hashlib.sha256(
        requirements_content
    ).hexdigest()[:12]

    image_tag = f"agent-project:{image_hash}"

    client = create_project_docker_client()

    try:
        with tempfile.TemporaryDirectory(
            prefix="agent_build_"
        ) as build_directory:

            build_context = Path(build_directory)

            shutil.copy2(
                requirements_file,
                build_context / "requirements.txt",
            )

            shutil.copy2(
                dockerfile,
                build_context / "project.Dockerfile",
            )

            image, build_logs = client.images.build(
                path=str(build_context),
                dockerfile="project.Dockerfile",
                tag=image_tag,
                rm=True,
                pull=True,
            )

            return {
                "success": True,
                "image": image.tags,
                "image_id": image.id,
            }

    except docker.errors.BuildError as error:
        raise RuntimeError(
            f"Project Docker image build failed: {error}"
        ) from error

    finally:
        client.close()