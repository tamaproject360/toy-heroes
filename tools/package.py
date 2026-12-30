"""Build portable release archives from a tested checkout, following project junctions."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).absolute().parents[1]
release = root / "release"
release.mkdir(exist_ok=True)


def archive(name, files):
    path = release / f"Toy-Heroes-{name}.zip"
    with ZipFile(path, "w", ZIP_DEFLATED, compresslevel=6) as z:
        for filename, relative in files:
            if filename.is_file():
                z.write(filename, str(relative))
    with ZipFile(path) as z:
        assert z.testzip() is None
        assert "index.html" in z.namelist()
        assert not any(i.endswith(".dat") for i in z.namelist())
        if name == "web":
            assert "world/room5.glb" in z.namelist()
            assert "models/alino.glb" in z.namelist()
            assert "licenses/ASSETS.md" in z.namelist()
            assert not any(i.startswith("art/") for i in z.namelist())
        else:
            assert "art/references/house.glb" in z.namelist()
            assert "docs/report.html" in z.namelist()
            assert "art/characters/cast.py" in z.namelist()
            assert "output/playwright/ending.png" in z.namelist()
    print(name, path.stat().st_size, "bytes")
    return sha256(path.read_bytes()).hexdigest() + "  " + path.name


def sources():
    for f in [".gitignore", "index.html", "package.json", "package-lock.json",
              "tsconfig.json", "vite.config.ts", "README.md"]:
        yield root / f, f
    for directory in ["src", "public", "art", "qa", "tools", "docs", "output/playwright"]:
        for f in sorted((root / directory).rglob("*")):
            if f.name in ("choices.json", "look.jpg", "overview.jpg", "playthrough-2.json"):
                continue
            if directory == "qa" and f.suffix not in (".mjs", ".log") and f.name != "blueprint.jpg":
                continue
            if f.suffix in (".dat", ".blend1", ".pyc") or f.name.startswith("failure-"):
                continue
            yield f, f.relative_to(root)


if __name__ == "__main__":
    web = root / "dist"
    checksums = [
        archive("web", ((f, f.relative_to(web)) for f in sorted(web.rglob("*")))),
        archive("source", sources()),
    ]
    (release / "SHA256SUMS.txt").write_text("\n".join(checksums) + "\n", encoding="utf-8")
