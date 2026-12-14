"""Flag requirements.txt lines that are unsafe to install automatically.

`pip install -r requirements.txt` runs during the Docker image build, with
network access and outside the hardened runtime sandbox. Only plain package
specifiers (name, extras, version pins, environment markers) are considered safe.
"""

import re

SAFE_LINE = re.compile(
    r"^[A-Za-z0-9][A-Za-z0-9._-]*"          # package name
    r"(\[[A-Za-z0-9._,\s-]+\])?"            # optional extras
    r"\s*((==|>=|<=|~=|!=|>|<)\s*[A-Za-z0-9.*+!_-]+\s*,?\s*)*"  # version pins
    r"(;[^#]*)?$"                           # optional environment marker
)


def find_unsafe_requirements(text: str) -> list[str]:
    """Return a human-readable message for every unsafe line."""
    issues = []
    for number, raw in enumerate(text.splitlines(), start=1):
        line = raw.split(" #")[0].strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("-"):
            reason = "a pip option (such as -r, -e or --index-url)"
        elif "://" in line or " @ " in line or line.startswith((".", "/", "~")) or "\\" in line:
            reason = "a URL or a local path"
        elif not SAFE_LINE.match(line):
            reason = "an unrecognised format"
        else:
            continue
        issues.append(f"requirements.txt line {number} is {reason}.")
    return issues
