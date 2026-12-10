"""Build only the browser assets. Never copy server files, secrets or .git."""
from pathlib import Path
import shutil
root = Path(__file__).resolve().parent.parent
dest = root / ".admin-assets"
if dest.exists():
    shutil.rmtree(dest)
dest.mkdir()
for folder in ("admin", "core", "styles", "assets", "data", "locales"):
    shutil.copytree(root / folder, dest / folder)
for name in ("index", "experience", "skills", "education", "projects", "contact", "cnc", "n8n", "cv", "404"):
    shutil.copy2(root / (name + ".html"), dest / (name + ".html"))
print("Admin assets prepared:", dest)
