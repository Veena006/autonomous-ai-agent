import docker

print("Testing Docker SDK...")

client = docker.from_env(version="1.45")

try:
    print("Ping:", client.ping())
    print("Server version:", client.version()["Version"])
except Exception as error:
    print("ERROR:", repr(error))
finally:
    client.close()
