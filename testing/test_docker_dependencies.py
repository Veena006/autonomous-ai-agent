from sandbox.project_runner import check_docker_dependencies


def test_docker_dependencies():
    result = check_docker_dependencies(
        ["fastapi", "numpy"]
    )

    print("\n========== DOCKER DEPENDENCY CHECK ==========")
    print("Installed:", result["installed"])
    print("Missing:", result["missing"])

    assert "fastapi" in result["missing"]
    assert "numpy" in result["missing"]

    print("\nDOCKER DEPENDENCY TEST PASSED!")


if __name__ == "__main__":
    test_docker_dependencies()