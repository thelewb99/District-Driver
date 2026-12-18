"""Starter menu Lighthouse audit. Pass a JSON filename to retain full report.
Set LIGHTHOUSE and CHROMIUM for custom executables, or use npm install --no-save lighthouse.
"""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def audit(path):
    executable = os.environ.get("LIGHTHOUSE") or shutil.which("lighthouse") or "node_modules/.bin/lighthouse"
    env = dict(os.environ)
    if env.get("CHROMIUM"):
        env["CHROME_PATH"] = env["CHROMIUM"]
    flags = "--headless --disable-dev-shm-usage --enable-unsafe-swiftshader --use-angle=swiftshader"
    with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            subprocess.run([executable, f"http://127.0.0.1:{server.server_port}/",
                            "--only-categories=performance,accessibility,best-practices",
                            "--output=json", f"--output-path={path}",
                            f"--chrome-flags={flags} {env.get('LIGHTHOUSE_FLAGS', '')}",
                            "--quiet"], env=env, check=True, timeout=150)
        finally:
            server.shutdown()
    report = json.loads(path.read_text())
    if report.get("runtimeError"):
        raise RuntimeError(report["runtimeError"])
    for name, category in report["categories"].items():
        print(name, round(category["score"] * 100))
        if name == "accessibility":
            for ref in category["auditRefs"]:
                item = report["audits"][ref["id"]]
                if item["score"] == 0:
                    print("  ", item["title"])
    for key in ("first-contentful-paint", "largest-contentful-paint", "total-blocking-time",
                "cumulative-layout-shift", "total-byte-weight"):
        print(key, report["audits"][key].get("displayValue", "n/a"))
    for warning in report.get("runWarnings", []):
        print("Warning", warning)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        audit(Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tmp) / "lighthouse.json")
