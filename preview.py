from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import os, webbrowser, sys
HERE=Path(__file__).resolve().parent/'docs'
os.chdir(HERE)

class Site(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.woff2':'font/woff2','.webp':'image/webp'}
    def send_head(self):
        p=Path(self.translate_path(self.path)).resolve()
        if p==HERE:
            self.path='/index.html'
        elif not (p.is_file() and (p.parent in (HERE/'photos',HERE/'photos'/'thumbs',HERE/'vendor',HERE/'cats')
                or p.parent==HERE and p.name in {'index.html','album.js','app.js','scene.js','cats.js','style.css','christmas.mp3'})):
            self.send_error(404)
            return None
        return super().send_head()
    def end_headers(self):
        self.send_header('Cache-Control','no-cache')
        super().end_headers()

try:
    server=ThreadingHTTPServer(('127.0.0.1',18765), Site)
except OSError:
    server=ThreadingHTTPServer(('127.0.0.1',0), Site)
url='http://127.0.0.1:%d/'%server.server_port
print('Christmas album',url,'  Ctrl+C to stop',flush=True)
if '--test' not in sys.argv:
    webbrowser.open(url)
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    server.server_close()
