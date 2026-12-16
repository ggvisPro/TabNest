"""Restore the six runtime assets from the verified TabNest 1.2.0 download."""
import hashlib
import sys
from pathlib import Path
from zipfile import ZipFile

DIGEST = "6ee9c04ce0faa5fe06fdfe81e3de64a132630bf46fb15791aaa77dcbbe12a889"
NAMES = ("16.png", "32.png", "48.png", "128.png", "bird.svg", "robin.png")


def restore(archive):
    if hashlib.sha256(archive.read_bytes()).hexdigest() != DIGEST:
        raise SystemExit("Expected the unmodified TabNest-1.2.0.zip release attachment")
    target = Path(__file__).resolve().parents[1] / "extension" / "icons"
    target.mkdir(parents=True, exist_ok=True)
    with ZipFile(archive) as package:
        for name in NAMES:
            output = target / name
            contents = package.read("TabNest/icons/" + name)
            if output.exists():
                if output.read_bytes() != contents:
                    raise SystemExit(f"Local asset differs, refusing to overwrite {name}")
                continue
            with output.open("xb") as handle:
                handle.write(contents)
    print("Assets ready. Load the extension directory in Chrome.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 tools/assets.py TabNest-1.2.0.zip")
    restore(Path(sys.argv[1]))
