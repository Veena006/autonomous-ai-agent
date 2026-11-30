from agent.file_editor import validate_file_path
from pathlib import Path



PROJECT_PATH = "."


# TEST 1: Valid file path
print("\n========== TEST 1: VALID PATH ==========")

try:
    path = validate_file_path(PROJECT_PATH, "app.py")
    print("Success:", path)

except ValueError as error:
    print("Failed:", error)


# TEST 2: Path traversal protection
print("\n========== TEST 2: INVALID PATH ==========")

try:
    path = validate_file_path(PROJECT_PATH, "../secret.txt")
    print("Unexpected success:", path)

except ValueError as error:
    print("Correctly blocked:", error)


print("\nFILE EDITOR TEST COMPLETED!")


from agent.file_editor import create_backup

# TEST 3: Backup creation
print("\n========== TEST 3: BACKUP CREATION ==========")

try:
    source_file = validate_file_path(
        PROJECT_PATH,
        "agent/file_editor.py"
    )

    backup_path = create_backup(source_file)

    print("Backup created successfully!")
    print("Backup location:", backup_path)

except Exception as error:
    print("Backup failed:", error)


from agent.file_editor import read_file

# TEST 4: Read existing file
print("\n========== TEST 4: READ FILE ==========")

try:
    content = read_file(source_file)

    print("File read successfully!")
    print("First 5 lines:")
    print("\n".join(content.splitlines()[:5]))

except Exception as error:
    print("File reading failed:", error)


import tempfile
from pathlib import Path
from agent.file_editor import write_file


# TEST 5: Safe file modification
print("\n========== TEST 5: FILE MODIFICATION ==========")

try:
    with tempfile.TemporaryDirectory() as temp_dir:

        test_file = Path(temp_dir) / "demo.py"

        original_content = "print('Hello')\n"
        updated_content = "print('Hello World')\n"

        test_file.write_text(original_content, encoding="utf-8")

        backup = write_file(
            test_file,
            updated_content,
            original_content
        )

        print("File updated successfully!")
        print("Updated content:", test_file.read_text())
        print("Backup exists:", backup.exists())

except Exception as error:
    print("Modification failed:", error)


# TEST 6: Prevent unexpected overwrites
print("\n========== TEST 6: CHANGE DETECTION ==========")

try:
    with tempfile.TemporaryDirectory() as temp_dir:

        test_file = Path(temp_dir) / "demo.py"

        test_file.write_text("Original code", encoding="utf-8")

        expected = "Original code"

        # Simulate a manual change after the agent reads the file.
        test_file.write_text("Manually changed code", encoding="utf-8")

        write_file(
            test_file,
            "Agent's updated code",
            expected
        )

        print("ERROR: Unexpected overwrite!")

except RuntimeError as error:
    print("Correctly blocked:", error)