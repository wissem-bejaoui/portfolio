"""Stage only tracked, explicitly approved browser files from the current checkout."""
from pathlib import Path, PurePosixPath
import shutil
import subprocess

root = Path(__file__).resolve().parent.parent
dest = root / ".admin-assets"
if dest.is_symlink() or (hasattr(dest, 'is_junction') and dest.is_junction()):
    raise SystemExit("Refusing linked staging directory")
if dest.exists():
    shutil.rmtree(dest)
dest.mkdir()
pages = {name + ".html" for name in ("index", "experience", "skills", "education", "projects", "contact", "cnc", "n8n", "cv", "404")}
approved = {
    "admin": {".js", ".html"},
    "core": {".js"},
    "styles": {".css"},
    "assets": {".svg", ".png", ".webp", ".jpg", ".jpeg", ".ico", ".avif", ".gif", ".mp4", ".webm"},
    "data": {".json"},
    "locales": {".json"},
}
content_files = {"data/portfolio.json", "locales/fr.json", "locales/en.json", "locales/ar.json"}
tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=root).decode("utf-8").split("\0")
copied = set()
for raw in tracked:
    if not raw:
        continue
    rel = PurePosixPath(raw)
    if rel.is_absolute() or any(part in ("..", ".") or part.startswith(".") for part in rel.parts):
        continue
    first = rel.parts[0]
    if raw not in pages and (len(rel.parts) < 2 or rel.suffix.lower() not in approved.get(first, set())):
        continue
    if first in ("data", "locales") and raw not in content_files:
        continue
    source = root.joinpath(*rel.parts)
    # Reject symlink or junction paths and out-of-tree targets.
    for parent in (source, *source.parents):
        if parent == root:
            break
        if parent.is_symlink() or (hasattr(parent, "is_junction") and parent.is_junction()):
            raise SystemExit(f"Refusing linked path: {raw}")
    if not source.is_file() or not source.resolve().is_relative_to(root.resolve()):
        raise SystemExit(f"Invalid source: {raw}")
    target = dest.joinpath(*rel.parts)
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, target)
    copied.add(raw)
required = pages | content_files | {"admin/index.html", "admin/app.js", "admin/schema.js", "core/presentation.js", "core/data.js", "core/i18n.js", "core/preview.js", "styles/theme.css"}
if not required.issubset(copied):
    raise SystemExit("Missing browser files: " + ", ".join(sorted(required - copied)))
print(f"Admin assets prepared: {len(copied)} tracked files")
