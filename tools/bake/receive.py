"""Development only. Saves what tools/bake/export.js posts from the browser.

    python3 tools/bake/receive.py <folder>
"""
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

folder = Path(sys.argv[1] if len(sys.argv) > 1 else "tools/bake/work")
folder.mkdir(parents=True, exist_ok=True)
ALLOWED = {"room.json", "room.bin"}


class Receiver(BaseHTTPRequestHandler):
    def do_POST(self):
        name = self.path.strip("/")
        if name not in ALLOWED:
            self.send_response(404)
            self.end_headers()
            return
        size = int(self.headers.get("Content-Length", 0))
        (folder / name).write_bytes(self.rfile.read(size))
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        print(f"saved {name} ({size} bytes)", flush=True)

    def log_message(self, *args):
        pass


HTTPServer(("127.0.0.1", 8799), Receiver).serve_forever()
