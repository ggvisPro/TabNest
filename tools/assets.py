"""Restore the six runtime assets from a verified TabNest download."""
import hashlib
import sys
from pathlib import Path
from zipfile import ZipFile

DIGESTS = {
    "6ee9c04ce0faa5fe06fdfe81e3de64a132630bf46fb15791aaa77dcbbe12a889",
    "551b24e6418e9029fabacbf05222b6520b5078de38aceec04fd1aba13beba87d",
    "10e8a0acecb95150e48358deb57440e83580b52988864a283d83ce6a95489e6f",
    "2ad8b7d530726c705c647e56b5df1afb7da5c1be3279a815cde72e8c061ad0ad",
    "1d61ad2714b4e85bc513dcae4b3bef1d435c71ba8cfac8aee70a2e620d8c3441",
    "e2f1381574d7433f7edaa6dc224b87f865cd063f298f1efdf629551f0442fed0",
    "094896b84c78057319e914826d65f4c0203ca6e05bc5a9b4da69ac7723940834",
}
NAMES = ("16.png", "32.png", "48.png", "128.png", "bird.svg", "robin.png")


def restore(archive):
    if hashlib.sha256(archive.read_bytes()).hexdigest() not in DIGESTS:
        raise SystemExit("Expected the original TabNest 1.2.0, 1.2.1, 1.3.0, 1.4.0, 1.5.0, 1.5.1 or 1.6.0 package")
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
        raise SystemExit("Usage: python3 tools/assets.py TabNest-1.6.0.zip")
    restore(Path(sys.argv[1]))
