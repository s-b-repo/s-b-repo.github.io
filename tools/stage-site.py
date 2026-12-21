#!/usr/bin/env python3
"""Copy the public website into a new deploy directory."""
from pathlib import Path
from shutil import copyfile
import sys


ROOT = Path(__file__).resolve().parent.parent


def stage(destination: Path) -> None:
    pages = list(ROOT.glob("*.html")) + list((ROOT / "af").glob("*.html"))
    assets = [
        path for path in (ROOT / "assets").rglob("*")
        if path.suffix in {".css", ".js", ".png", ".svg", ".woff2"}
    ]
    published_files = pages + assets + list((ROOT / "papers").glob("*.pdf"))
    # Need for Kassie's paid adverts: the sponsor list the game reads, and the advertisers' pictures.
    ads = ROOT / "need-for-kassie" / "ads"
    published_files += [ads / "sponsors.json"] + list(ads.glob("*.webp"))
    published_files.extend(ROOT / name for name in (
        ".nojekyll", "_headers", ".well-known/security.txt", "app-ads.txt", "feed.xml", "llms.txt", "robots.txt",
        "sitemap.xml", "d36cc885471936f7a89115da13f8df68.txt",
    ))
    if (ROOT / "CNAME").exists():
        published_files.append(ROOT / "CNAME")

    for source in published_files:
        if not source.is_file() or source.resolve() != source:
            raise ValueError(f"Expected a regular public file at {source.relative_to(ROOT)}")

    destination.mkdir(parents=True, exist_ok=False)
    for source in sorted(published_files):
        target = destination / source.relative_to(ROOT)
        target.parent.mkdir(parents=True, exist_ok=True)
        copyfile(source, target)
    print(f"Staged {len(published_files)} public files")


if __name__ == "__main__":
    stage(Path(sys.argv[1]))
