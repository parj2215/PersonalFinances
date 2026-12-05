"""Local data locations; configuration is stored independently of the database."""
import json
import os
import sqlite3
from pathlib import Path

APP_DATA_DIR = Path(os.environ.get("PERSONAL_FINANCES_DATA_DIR") or (Path(os.environ.get("XDG_DATA_HOME", Path.home() / ".local" / "share")) / "personal-finances")).expanduser().resolve()
CONFIG_PATH = APP_DATA_DIR / "storage.json"
SECRET_PATH = APP_DATA_DIR / ".flask_secret"

def _configured_paths():
    try:
        settings = json.loads(CONFIG_PATH.read_text())
    except (OSError, ValueError):
        settings = {}
    def directory(key, fallback):
        return Path(settings.get(key) or fallback).expanduser().resolve()
    return directory("database_dir", APP_DATA_DIR), directory("backup_dir", APP_DATA_DIR / "backups")

DATABASE_DIR, BACKUP_DIR = _configured_paths()
DATABASE_PATH = DATABASE_DIR / "finances.db"

def prepare_storage() -> None:
    for directory in (APP_DATA_DIR, DATABASE_DIR, BACKUP_DIR):
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    # Support legacy data from both the old flat package and the project root.
    project_root = Path(__file__).resolve().parents[2]
    legacy_candidates = (project_root / "finances.db", project_root / "personal_finances" / "finances.db")
    for legacy in legacy_candidates:
        if legacy.is_file() and not DATABASE_PATH.exists():
            with sqlite3.connect(legacy) as source, sqlite3.connect(DATABASE_PATH) as target:
                source.backup(target)
            break
    DATABASE_PATH.touch(mode=0o600, exist_ok=True)
    DATABASE_PATH.chmod(0o600)