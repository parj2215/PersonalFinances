"""Native Ubuntu webview, using Flask."""
import threading
import subprocess
import sys
from pathlib import Path

# Allow launching directly from the project checkout with the src layout.
sys.path.insert(0, str(Path(__file__).resolve().parent / "src"))
from werkzeug.serving import make_server

from personal_finances.app import app

import gi

gi.require_version("GLib", "2.0")
from gi.repository import GLib

class DesktopAPI:
    def choose_directory(self):
        import webview
        window = webview.windows[0]
        result = window.create_file_dialog(webview.FOLDER_DIALOG)
        return str(result[0]) if result else None

    def open_directory(self, directory):
        from personal_finances.storage import DATABASE_DIR, BACKUP_DIR
        requested = Path(directory).expanduser().resolve()
        if requested not in (DATABASE_DIR, BACKUP_DIR):
            raise ValueError("Folder is not one of the active storage locations")
        subprocess.Popen(["xdg-open", str(requested)])
        return True

def main():
    try:
        import webview
    except ImportError as error:
        raise SystemExit("Install desktop dependencies: pip install -r requirements.txt") from error

    GLib.set_prgname("personal-finances")
    
    server = make_server("127.0.0.1", 0, app, threaded=True)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    
    try:
        webview.create_window("Personal Finances", f"http://127.0.0.1:{server.server_port}", width=1280, height=850, min_size=(850, 600), js_api=DesktopAPI())
        webview.start(gui="gtk", icon="assets/icon.png")
    finally:
        server.shutdown()
        thread.join(timeout=5)

if __name__ == "__main__":
    main()