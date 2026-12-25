"""Build deterministic, store-specific packages using only extension runtime files."""

import json
import re
import shutil
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"


def runtime_files(manifest):
    files = {"LICENSE"}
    files.update(manifest["icons"].values())
    files.add(manifest["action"]["default_popup"])
    files.add("popup.js")
    for script in manifest["content_scripts"]:
        files.update(script.get("js", []))
        files.update(script.get("css", []))
    for resource in manifest.get("web_accessible_resources", []):
        files.update(resource["resources"])
    for name in files:
        path = ROOT / name
        if not path.is_file() or not path.resolve().is_relative_to(ROOT):
            raise ValueError(f"Invalid packaged file: {name}")
    return sorted(files)


def build():
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    if not re.fullmatch(r"\d+(?:\.\d+){0,3}", version):
        raise ValueError("Invalid extension version")
    for browser in ("chrome", "firefox"):
        target = DIST / browser
        if target.exists():
            shutil.rmtree(target)
        target.mkdir(parents=True)
        packaged = json.loads(json.dumps(manifest))
        if browser == "chrome":
            packaged.pop("browser_specific_settings", None)
        for name in runtime_files(packaged):
            destination = target / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / name, destination)
        (target / "manifest.json").write_text(
            json.dumps(packaged, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        # Each browser directory owns its artifacts, so old version ZIPs cannot
        # be mistaken for the current release after a rebuild.
        archive = DIST / f"HYU-LMS-dark-{browser}-{version}.zip"
        for old in DIST.glob(f"HYU-LMS-dark-{browser}-*.zip"):
            old.unlink()
        with ZipFile(archive, "w", compression=ZIP_DEFLATED) as output:
            for path in sorted(target.rglob("*")):
                if path.is_file():
                    info = ZipInfo(path.relative_to(target).as_posix(), (2026, 1, 1, 0, 0, 0))
                    info.compress_type = ZIP_DEFLATED
                    info.external_attr = 0o100644 << 16
                    output.writestr(info, path.read_bytes())
        print(f"{archive.relative_to(ROOT)} ({archive.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build()
