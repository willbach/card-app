"""Generate the stand-alone Expo Go preview in a new directory."""
from pathlib import Path
from shutil import copyfile
import argparse
import subprocess

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("destination", type=Path, help="A new folder outside the repository")
target = parser.parse_args().destination.resolve()
here = Path(__file__).resolve().parent
repo = here.parents[2]
if target == repo or repo in target.parents or target.exists():
    parser.error("Choose an unused path outside the repository")

target.mkdir(parents=True)
for path in ("app.json", "package.json", "package-lock.json", "tsconfig.json", "index.tsx"):
    copyfile(here / path, target / path)
for folder, extensions in [
    ("src/fold", {".ts", ".tsx", ".js"}),
    ("assets/fold", {".jpg", ".ttf", ".png", ".txt"}),
]:
    (target / folder).mkdir(parents=True)
    for path in (repo / folder).iterdir():
        if path.is_file() and not path.is_symlink() and path.suffix in extensions:
            copyfile(path, target / folder / path.name)
(target / "src/lib").mkdir()
copyfile(here / "api.ts", target / "src/lib/api.ts")
copyfile(here / "deviceReminders.ts", target / "src/fold/deviceReminders.ts")
subprocess.run(["patch", "-p0", "-f", "-i", str(here / "sdk58.patch")], cwd=target, check=True)
print("Created", target)
