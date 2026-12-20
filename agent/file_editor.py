from pathlib import Path
from config.project_limits import MAX_FILE_BYTES
import shutil
from datetime import datetime


def validate_file_path(project_path: str, relative_path: str) -> Path:
    root = Path(project_path).expanduser().resolve()

    if not root.exists() or not root.is_dir():
        raise ValueError("Invalid project directory.")

    target = (root / relative_path).resolve()

    if not target.is_relative_to(root):
        raise ValueError("File path is outside the project directory.")

    if target.is_symlink():
        raise ValueError("Symbolic links are not supported.")

    return target


def create_backup(file_path: Path) -> Path:
    if not file_path.exists() or not file_path.is_file():
        raise FileNotFoundError("File does not exist.")

    backup_directory = file_path.parent / ".agent_backups"
    backup_directory.mkdir(exist_ok=True)

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")

    backup_path = backup_directory / (
        f"{file_path.name}.{timestamp}.bak"
    )

    shutil.copy2(file_path, backup_path)

    return backup_path

def read_file(file_path: Path) -> str:
    """
    Read the contents of an existing project file.
    """

    if not file_path.exists() or not file_path.is_file():
        raise FileNotFoundError("File does not exist.")

    if file_path.is_symlink():
        raise ValueError("Symbolic links are not supported.")

    if file_path.stat().st_size > MAX_FILE_BYTES:
        raise ValueError("File exceeds the 1 MB size limit.")

    try:
        return file_path.read_text(encoding="utf-8")

    except UnicodeDecodeError as exc:
        raise ValueError("File is not valid UTF-8 text.") from exc

def write_file(
    file_path: Path,
    new_content: str,
    expected_content: str
) -> Path:
    """
    Safely update a file after checking for unexpected changes.
    """

    if not file_path.exists() or not file_path.is_file():
        raise FileNotFoundError("File does not exist.")

    if file_path.is_symlink():
        raise ValueError("Symbolic links are not supported.")

    if not isinstance(new_content, str):
        raise ValueError("New content must be a string.")

    current_content = read_file(file_path)

    # Prevent overwriting changes made after the file was read.
    if current_content != expected_content:
        raise RuntimeError(
            "File has changed since it was read. Update cancelled."
        )

    # Preserve the original file.
    backup_path = create_backup(file_path)

    # Apply the new content.
    file_path.write_text(new_content, encoding="utf-8")

    # Verify the update.
    if read_file(file_path) != new_content:
        raise RuntimeError("File update verification failed.")

    return backup_path