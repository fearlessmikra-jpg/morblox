#!/usr/bin/env python3
"""Morblox — статический фолбэк (только для просмотра вёрстки).

ВНИМАНИЕ: этот скрипт отдаёт лишь файлы. Аккаунты, друзья, WebSocket
и сохранение образа работают только в настоящем сервере:

    node server/index.js --port 8000 --bind 0.0.0.0

Без него экран регистрации покажет «Сервер Morblox не отвечает».

Отдаёт статику из папки проекта и запрещает кэширование,
чтобы после каждой правки браузер показывал свежие файлы
(а не старую версию с того же адреса).

    python3 serve.py [порт]
"""

import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
ROOT = os.path.dirname(os.path.abspath(__file__))

NO_CACHE = (
    ("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0"),
    ("Pragma", "no-cache"),
    ("Expires", "0"),
)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        for key, value in NO_CACHE:
            self.send_header(key, value)
        super().end_headers()

    def send_head(self):
        # корень всегда отдаём как index.html
        if self.path in ("/", ""):
            self.path = "/index.html"
        return super().send_head()

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"Morblox → http://0.0.0.0:{PORT}  (root: {ROOT}, без кэша)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.shutdown()
