from sandbox.project_runner import create_project_docker_client


def test_docker_connection():
    client = create_project_docker_client()

    try:
        info = client.info()

        print("Docker connection test passed!")
        print("Docker operating system:", info["OperatingSystem"])

    finally:
        client.close()


if __name__ == "__main__":
    test_docker_connection()