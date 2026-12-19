"""Docker-based sandbox execution for generated Python code."""

from dataclasses import dataclass
from typing import Optional

import docker
import requests
from docker.errors import DockerException

from config.settings import get_settings

MAX_OUTPUT_BYTES = 1_000_000


@dataclass
class ExecutionResult:
    """Stores the result of a sandboxed code execution."""

    success: bool
    stdout: str
    stderr: str
    exit_code: Optional[int]
    timed_out: bool = False


def create_docker_client():
    """Connect to the local Docker Engine."""

    try:
        client = docker.from_env(version="1.45")
        client.ping()

        print("Docker connection successful!")
        return client

    except DockerException as error:
        raise RuntimeError(
            f"Could not connect to Docker: {error}"
        ) from error


def execute_python_code(
    code: str,
    timeout: Optional[int] = None,
) -> ExecutionResult:
    """Execute Python code inside an isolated Docker container."""

    settings = get_settings()
    effective_timeout = timeout if timeout is not None else settings.sandbox_timeout_seconds
    if settings.sandbox_provider == "e2b":
        from sandbox.cloud import run
        return ExecutionResult(**run(["python3", "main.py"], effective_timeout, code=code))

    nano_cpus = int(settings.sandbox_cpu_limit * 1_000_000_000)
    max_output = min(settings.sandbox_max_output_bytes, MAX_OUTPUT_BYTES)

    client = create_docker_client()
    container = None

    try:
        container = client.containers.create(
            image=settings.sandbox_image,
            command=["python", "-c", code],
            detach=True,
            network_disabled=not settings.sandbox_network_enabled,
            mem_limit=settings.sandbox_memory_limit,
            nano_cpus=nano_cpus,
            pids_limit=settings.sandbox_pids_limit,
            read_only=True,
            tmpfs={"/tmp": "rw,noexec,nosuid,size=16m"},
            user="10001:10001",
            working_dir="/workspace",
            security_opt=["no-new-privileges:true"],
            cap_drop=["ALL"],
            environment={
                "PYTHONDONTWRITEBYTECODE": "1",
                "PYTHONUNBUFFERED": "1",
            },
            log_config=docker.types.LogConfig(
                type="local",
                config={
                    "max-size": "1m",
                    "max-file": "2",
                },
            ),
        )

        container.start()

        try:
            result = container.wait(timeout=effective_timeout)
            exit_code = result["StatusCode"]

            output = container.logs(
                stdout=True,
                stderr=True,
            )

            output_text = output[:max_output].decode(
                "utf-8",
                errors="replace",
            )

            return ExecutionResult(
                success=exit_code == 0,
                stdout=output_text if exit_code == 0 else "",
                stderr=output_text if exit_code != 0 else "",
                exit_code=exit_code,
                timed_out=False,
            )
        except (
            requests.exceptions.ReadTimeout,
            requests.exceptions.ConnectionError,
        ) as error:
            try:
                container.kill()
            except docker.errors.APIError:
                pass

            return ExecutionResult(
                success=False,
                stdout="",
                stderr=f"Execution exceeded the {effective_timeout}-second time limit.",
                exit_code=None,
                timed_out=True,
            )

        except Exception as error:
            return ExecutionResult(
                success=False,
                stdout="",
                stderr=f"Exception type: {type(error).__module__}.{type(error).__name__} | {error}",
                exit_code=None,
                timed_out=False,
            )
    finally:
        if container is not None:
            try:
                container.remove(force=True)
            except docker.errors.APIError:
                pass

        client.close()