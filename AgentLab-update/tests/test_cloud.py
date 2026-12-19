import io
import tarfile
from unittest.mock import MagicMock, patch

import pytest
from e2b import CommandExitException, TimeoutException

from config.settings import get_settings
from sandbox import cloud, runner, project_runner
from agent.project_execution_workflow import run_project_workflow


@pytest.fixture
def vm(monkeypatch):
    monkeypatch.setenv("SANDBOX_PROVIDER", "e2b")
    monkeypatch.setenv("E2B_API_KEY", "fake-test-key")
    get_settings.cache_clear()
    with patch.object(cloud.Sandbox, "create") as create:
        box = create.return_value

        def execute(cmd, **kwargs):
            if "on_stdout" in kwargs:
                kwargs["on_stdout"]("hello")
            return MagicMock(exit_code=0)

        box.commands.run.side_effect = execute
        yield box
    get_settings.cache_clear()


def test_single(vm):
    result = runner.execute_python_code("print('hello')")
    assert result.success and result.stdout == "hello"
    options = cloud.Sandbox.create.call_args.kwargs
    assert options["secure"] and options["network"] == {
        "deny_out": ["0.0.0.0/0"], "allow_public_traffic": False,
    }
    assert vm.commands.run.call_args.kwargs["user"] == "nobody"
    assert "fake-test-key" not in str(vm.mock_calls)
    vm.kill.assert_called_once()


def test_project(vm, tmp_path):
    (tmp_path / "main.py").write_text("import helper")
    (tmp_path / "helper.py").write_text("print('hello')")
    result = project_runner.execute_project(tmp_path, ["python", "main.py", "a b"])
    assert result.success
    with tarfile.open(fileobj=io.BytesIO(vm.files.write.call_args.args[1])) as archive:
        assert sorted(archive.getnames()) == ["helper.py", "main.py"]
    assert vm.commands.run.call_args.args[0] == "python3 main.py 'a b'"


@pytest.mark.parametrize("error, status", [
    (TimeoutException("timeout"), None),
    (CommandExitException("failed", "", 2, None), 2),
])
def test_failure(vm, error, status):
    vm.commands.run.side_effect = [None, error]
    result = runner.execute_python_code("pass")
    assert not result.success and result.exit_code == status
    assert result.timed_out == (status is None)
    vm.kill.assert_called_once()


def test_output(vm):
    def large(cmd, **kwargs):
        if "on_stdout" in kwargs:
            kwargs["on_stdout"]("x" * 100000)
        return MagicMock(exit_code=0)
    vm.commands.run.side_effect = large
    assert len(runner.execute_python_code("pass").stdout) == get_settings().sandbox_max_output_bytes


def test_no_fallback(vm):
    vm.files.write.side_effect = OSError("private")
    with pytest.raises(cloud.CloudError, match="Sandbox unavailable"):
        runner.execute_python_code("pass")
    vm.kill.assert_called_once()


def test_approval(vm, tmp_path):
    (tmp_path / "requirements.txt").write_text("requests==2.32.5")
    with patch("agent.project_execution_workflow.analyze_project",
               return_value={"docker_missing_dependencies": ["requests"]}):
        args = (str(tmp_path), ["python", "main.py"])
        assert run_project_workflow(*args)["status"] == "awaiting_approval"
        cloud.Sandbox.create.assert_not_called()
        assert run_project_workflow(*args, approved=True)["success"]
    names = [call[0] for call in vm.mock_calls]
    assert names.index("update_network") < names.index("files.write")
    assert vm.update_network.call_args.args[0]["allow_out"] == []


def test_missing_key(vm, monkeypatch):
    monkeypatch.setenv("E2B_API_KEY", "")
    get_settings.cache_clear()
    with pytest.raises(cloud.CloudError, match="E2B_API_KEY"):
        runner.execute_python_code("pass")
    cloud.Sandbox.create.assert_not_called()


def test_docker_default(vm, monkeypatch):
    monkeypatch.delenv("SANDBOX_PROVIDER")
    get_settings.cache_clear()
    with patch.object(runner, "create_docker_client", side_effect=RuntimeError("docker")):
        with pytest.raises(RuntimeError, match="docker"):
            runner.execute_python_code("pass")
    cloud.Sandbox.create.assert_not_called()


def test_network_failure_stops_upload(vm, tmp_path):
    (tmp_path / "requirements.txt").write_text("requests")
    vm.update_network.side_effect = OSError("network policy unavailable")
    with pytest.raises(cloud.CloudError):
        cloud.run(["python3", "main.py"], 10, project=tmp_path, install=True)
    vm.files.write.assert_not_called()
    vm.kill.assert_called_once()


def test_capacity(vm):
    slots = cloud._slots(get_settings().e2b_max_concurrent)
    count = get_settings().e2b_max_concurrent
    for _ in range(count):
        assert slots.acquire(blocking=False)
    try:
        with pytest.raises(cloud.CloudError, match="capacity"):
            runner.execute_python_code("pass")
        cloud.Sandbox.create.assert_not_called()
    finally:
        for _ in range(count):
            slots.release()


def test_live_e2b():
    import os
    if os.getenv("RUN_E2B_LIVE") != "yes" or get_settings().sandbox_provider != "e2b":
        pytest.skip("Opt in with SANDBOX_PROVIDER=e2b and RUN_E2B_LIVE=yes")
    result = runner.execute_python_code(
        "import os\nassert os.getuid() != 0\nassert 'E2B_API_KEY' not in os.environ\nprint(2+2)"
    )
    assert result.success and result.stdout.strip() == "4", result
