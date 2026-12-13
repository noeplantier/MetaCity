#!/usr/bin/env python3
"""Serve web/ from this Mac, to it and to a phone on the same Wi-Fi.

    python3 tools/serve_web.py [port]

Offline mode needs HTTPS (or localhost), so on a phone this preview works only while the Mac runs.
"""
import functools
import http.server
import os
import sys


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".webmanifest": "application/manifest+json",
                      ".bin": "application/octet-stream"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)
        return None


def main():
    root = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8017
    server = http.server.ThreadingHTTPServer(("0.0.0.0", port), functools.partial(Handler, directory=root))
    print(f"MetaCity web on http://localhost:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
