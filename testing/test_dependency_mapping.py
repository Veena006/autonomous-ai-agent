from agent.dependency_detector import map_imports_to_dependencies


def test_dependency_mapping():

    file_analyses = [
        {
            "imports": [
                "fastapi",
                "pandas",
                "os",
                "sqlite3",
            ]
        },
        {
            "imports": [
                "numpy",
                "requests",
            ]
        },
    ]

    declared_packages = [
        "fastapi",
        "pandas",
        "numpy",
        "flask",
    ]

    result = map_imports_to_dependencies(
        file_analyses,
        declared_packages,
    )

    print("\n========== DEPENDENCY MAPPING ==========")
    print("Matched:", result["matched_dependencies"])
    print("Unused:", result["unused_dependencies"])
    print("Undeclared:", result["undeclared_imports"])


if __name__ == "__main__":
    test_dependency_mapping()