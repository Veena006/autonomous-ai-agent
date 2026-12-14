"""Safely extract an uploaded ZIP archive into an isolated folder.

Nothing inside the archive is ever executed. Every entry is validated BEFORE
anything is written, and sizes are re-checked while writing, because the sizes
stored in a ZIP header can be falsified.
"""

from __future__ import annotations

import stat
import zipfile
from dataclasses import dataclass
from pathlib import Path, PurePosixPath

CHUNK = 64 * 1024
MIB = 1024 * 1024
JUNK_NAMES = {".DS_Store", "Thumbs.db"}


class UnsafeArchiveError(ValueError):
    """The archive is invalid or contains something dangerous (HTTP 400)."""


class ArchiveTooLargeError(ValueError):
    """The archive exceeds a configured size limit (HTTP 413)."""


@dataclass(frozen=True)
class UploadLimits:
    max_archive_bytes: int = 50 * MIB
    max_extracted_bytes: int = 200 * MIB
    max_file_bytes: int = 5 * MIB
    max_entries: int = 5000
    max_depth: int = 20
    max_ratio: int = 100  # applied to entries of 1 MiB or more

    @classmethod
    def from_settings(cls, settings) -> "UploadLimits":
        return cls(
            max_archive_bytes=settings.upload_max_archive_mb * MIB,
            max_extracted_bytes=settings.upload_max_extracted_mb * MIB,
            max_file_bytes=settings.upload_max_file_mb * MIB,
            max_entries=settings.upload_max_entries,
            max_depth=settings.upload_max_depth,
            max_ratio=settings.upload_max_ratio,
        )


@dataclass(frozen=True)
class ExtractionResult:
    root_name: str | None  # wrapper folder that was removed, if any
    file_count: int


@dataclass(frozen=True)
class _Entry:
    info: zipfile.ZipInfo
    parts: tuple[str, ...]
    is_dir: bool


def _normalise(name: str, limits: UploadLimits) -> tuple[str, ...]:
    if "\x00" in name:
        raise UnsafeArchiveError("The archive contains an invalid file name.")
    name = name.replace("\\", "/")
    if name.startswith("/") or (len(name) > 1 and name[1] == ":"):
        raise UnsafeArchiveError("The archive contains absolute paths.")
    parts = tuple(p for p in PurePosixPath(name).parts if p not in ("", "."))
    if any(p == ".." for p in parts):
        raise UnsafeArchiveError("The archive tries to write outside the project folder.")
    if any(len(p) > 255 for p in parts):
        raise UnsafeArchiveError("The archive contains a file name that is too long.")
    if len(parts) > limits.max_depth:
        raise UnsafeArchiveError("The archive is nested too deeply.")
    return parts


def _check_entry_type(info: zipfile.ZipInfo) -> None:
    mode = info.external_attr >> 16
    kind = stat.S_IFMT(mode)
    if kind == stat.S_IFLNK:
        raise UnsafeArchiveError("The archive contains symbolic links, which are not allowed.")
    if kind not in (0, stat.S_IFREG, stat.S_IFDIR):
        raise UnsafeArchiveError("The archive contains special files, which are not allowed.")


def _validate(zf: zipfile.ZipFile, limits: UploadLimits) -> list[_Entry]:
    infos = zf.infolist()
    if len(infos) > limits.max_entries:
        raise ArchiveTooLargeError(f"The archive has more than {limits.max_entries} entries.")

    entries: list[_Entry] = []
    seen: set[tuple[str, ...]] = set()
    declared_total = 0

    for info in infos:
        if info.flag_bits & 0x1:
            raise UnsafeArchiveError("Encrypted archives are not supported.")
        _check_entry_type(info)
        parts = _normalise(info.filename, limits)
        if not parts or parts[0] == "__MACOSX" or parts[-1] in JUNK_NAMES:
            continue

        is_dir = info.is_dir()
        key = tuple(p.lower() for p in parts)  # catches case-only collisions (Windows / macOS)
        if key in seen:
            raise UnsafeArchiveError("The archive contains duplicate file names.")
        seen.add(key)

        if not is_dir:
            if info.file_size > limits.max_file_bytes:
                raise ArchiveTooLargeError(
                    f"'{parts[-1]}' is larger than {limits.max_file_bytes // MIB} MB."
                )
            if info.file_size >= MIB and info.compress_size and (
                info.file_size / info.compress_size > limits.max_ratio
            ):
                raise UnsafeArchiveError("The archive looks like a zip bomb (extreme compression ratio).")
            declared_total += info.file_size
            if declared_total > limits.max_extracted_bytes:
                raise ArchiveTooLargeError(
                    f"The extracted project would exceed {limits.max_extracted_bytes // MIB} MB."
                )
        entries.append(_Entry(info, parts, is_dir))

    if not entries:
        raise UnsafeArchiveError("The archive is empty.")

    # A name must not be both a file and a folder.
    files = {e.parts for e in entries if not e.is_dir}
    for e in entries:
        for i in range(1, len(e.parts)):
            if e.parts[:i] in files:
                raise UnsafeArchiveError("The archive has a file and a folder with the same name.")
    return entries


def _wrapper_folder(entries: list[_Entry]) -> str | None:
    """Return the single top-level folder every entry lives in, if there is one."""
    firsts = {e.parts[0] for e in entries}
    if len(firsts) != 1:
        return None
    (first,) = firsts
    if any(len(e.parts) == 1 and not e.is_dir for e in entries):
        return None  # a plain file at the top, not a folder
    return first


def extract_zip_safely(zip_path: Path, dest: Path, limits: UploadLimits) -> ExtractionResult:
    """Validate and extract `zip_path` into `dest` (which must not already exist)."""
    if not zipfile.is_zipfile(zip_path):
        raise UnsafeArchiveError("The file is not a valid ZIP archive.")

    try:
        with zipfile.ZipFile(zip_path) as zf:
            entries = _validate(zf, limits)
            wrapper = _wrapper_folder(entries)

            dest.mkdir(parents=True, exist_ok=False)
            dest_resolved = dest.resolve()
            written_total = 0
            file_count = 0

            for entry in entries:
                parts = entry.parts[1:] if wrapper else entry.parts
                if not parts:
                    continue
                target = dest.joinpath(*parts)
                if not target.resolve().is_relative_to(dest_resolved):  # defence in depth
                    raise UnsafeArchiveError("The archive tries to write outside the project folder.")

                if entry.is_dir:
                    target.mkdir(parents=True, exist_ok=True)
                    continue

                target.parent.mkdir(parents=True, exist_ok=True)
                written = 0
                with zf.open(entry.info) as src, open(target, "xb") as out:
                    while chunk := src.read(CHUNK):
                        written += len(chunk)
                        written_total += len(chunk)
                        if written > limits.max_file_bytes:
                            raise ArchiveTooLargeError(
                                f"'{parts[-1]}' is larger than {limits.max_file_bytes // MIB} MB."
                            )
                        if written_total > limits.max_extracted_bytes:
                            raise ArchiveTooLargeError(
                                f"The extracted project exceeds {limits.max_extracted_bytes // MIB} MB."
                            )
                        out.write(chunk)
                target.chmod(0o644)  # never keep executable bits from the archive
                file_count += 1
    except (zipfile.BadZipFile, EOFError, NotImplementedError, RuntimeError) as exc:
        raise UnsafeArchiveError("The ZIP archive is corrupted or uses an unsupported feature.") from exc

    if file_count == 0:
        raise UnsafeArchiveError("The archive contains no files.")
    return ExtractionResult(root_name=wrapper, file_count=file_count)
