#!/usr/bin/env python3
"""Serve the Assignment 7 task locally and save its output files.

Usage (from the repository root):
    python3 serve.py                      # runs saved under data/
    python3 serve.py --data-dir tests/dev-runs

Then open http://localhost:8683 in a browser on the same computer.

The server only listens on 127.0.0.1. It serves experiment/ and accepts one
kind of POST, /a7/save, which writes trials.csv, rounds.csv, frames.csv or
meta.json into data/p<NN>_<label>_<run>/. Nothing is uploaded anywhere.
Standard library only (Python 3.9+).
"""
import argparse
import json
import re
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock

ROOT = Path(__file__).resolve().parent
ALLOWED_FILES = {"trials.csv", "rounds.csv", "frames.csv", "meta.json"}
LABEL_RE = re.compile(r"^[a-z0-9-]{1,20}$")
RUN_RE = re.compile(r"^[0-9a-fA-F-]{8,40}$")
MAX_BODY = 20 * 1024 * 1024
WRITE_LOCK = Lock()


def build_commit():
    try:
        out = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "--short", "HEAD"],
                             capture_output=True, text=True, timeout=5)
        dirty = subprocess.run(["git", "-C", str(ROOT), "status", "--porcelain", "experiment"],
                               capture_output=True, text=True, timeout=5)
        commit = out.stdout.strip() or "unknown"
        return commit + ("-dirty" if dirty.stdout.strip() else "")
    except Exception:
        return "unknown"


class Handler(SimpleHTTPRequestHandler):
    data_dir = ROOT / "data"

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        if self.command == "POST":
            return
        super().log_message(fmt, *args)

    def do_POST(self):
        if self.path != "/a7/save":
            self.send_error(404)
            return
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > MAX_BODY:
            self.send_error(413)
            return
        try:
            body = json.loads(self.rfile.read(length))
            participant = int(body["participant"])
            label = str(body["label"])
            run_id = str(body["run_id"])
            name = str(body["file"])
            mode = str(body["mode"])
            text = str(body["text"])
        except (ValueError, KeyError, TypeError):
            self.send_error(400, "bad request")
            return
        if not (1 <= participant <= 999 and LABEL_RE.match(label) and RUN_RE.match(run_id)
                and name in ALLOWED_FILES and mode in ("write", "append")):
            self.send_error(400, "invalid fields")
            return
        folder = f"p{participant:02d}_{label}_{run_id[:8]}"
        target_dir = self.data_dir / folder
        with WRITE_LOCK:
            target_dir.mkdir(parents=True, exist_ok=True)
            path = target_dir / name
            if name == "meta.json" and mode == "write":
                meta = json.loads(text)
                meta["build_commit"] = build_commit()
                text = json.dumps(meta, indent=2) + "\n"
            if mode == "append" and path.exists():
                # Drop the repeated header line when appending.
                text = text.split("\n", 1)[1] if "\n" in text else ""
                with path.open("a", encoding="utf-8", newline="") as f:
                    f.write(text)
            else:
                with path.open("w", encoding="utf-8", newline="") as f:
                    f.write(text)
        payload = json.dumps({"ok": True, "folder": folder}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--port", type=int, default=8683)
    ap.add_argument("--data-dir", default="data", help="folder for run output (relative to the repo)")
    args = ap.parse_args()
    Handler.data_dir = (ROOT / args.data_dir).resolve()
    handler = partial(Handler, directory=str(ROOT / "experiment"))
    server = ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    print(f"Serving the task at http://localhost:{args.port}  (saving runs to {Handler.data_dir})")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
