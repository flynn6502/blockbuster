"""Thin per-project wrapper. Installed as each project's tools/_deploy_now.py."""
from __future__ import annotations

import json
import re
import runpy
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

PROJECT_NAME = Path(__file__).resolve().parents[1].name
ROOT = Path(__file__).resolve().parents[1]
DEPLOY_DIR = Path(__file__).resolve().parents[2] / "_alta_deploy"
DEPLOY = DEPLOY_DIR / "deploy.py"


def bump_and_sync_assets() -> str:
    """Bump version.json and stamp local asset URLs in index.html (AgendaFesta-style)."""
    now = datetime.now(timezone(timedelta(hours=-3)))
    version = now.strftime("%Y.%m.%d.%H%M")
    payload = {
        "version": version,
        "updated_at": now.isoformat(timespec="seconds"),
    }
    (ROOT / "version.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=4) + "\n",
        encoding="utf-8",
    )

    index_path = ROOT / "index.html"
    html = index_path.read_text(encoding="utf-8")
    html = re.sub(
        r"(\./(?:game\.js|styles\.css|assets/blockbuster\.png)\?v=)[^\"']+",
        rf"\g<1>{version}",
        html,
    )
    index_path.write_text(html, encoding="utf-8")
    print(f"version → version.json = {version} (index.html assets synced)")
    return version


if not DEPLOY.is_file():
    raise SystemExit(f"Deploy compartilhado não encontrado: {DEPLOY}")

if "--dry-run" not in sys.argv and "--list" not in sys.argv:
    bump_and_sync_assets()

sys.path.insert(0, str(DEPLOY_DIR))
sys.argv = [str(DEPLOY), PROJECT_NAME, *sys.argv[1:]]
runpy.run_path(str(DEPLOY), run_name="__main__")
