"""Thin per-project wrapper. Installed as each project's tools/_deploy_now.py."""
from __future__ import annotations

import runpy
import sys
from pathlib import Path

PROJECT_NAME = Path(__file__).resolve().parents[1].name
DEPLOY_DIR = Path(__file__).resolve().parents[2] / "_alta_deploy"
DEPLOY = DEPLOY_DIR / "deploy.py"

if not DEPLOY.is_file():
    raise SystemExit(f"Deploy compartilhado não encontrado: {DEPLOY}")

sys.path.insert(0, str(DEPLOY_DIR))
sys.argv = [str(DEPLOY), PROJECT_NAME, *sys.argv[1:]]
runpy.run_path(str(DEPLOY), run_name="__main__")
