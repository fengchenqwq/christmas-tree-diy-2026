"""本机静态预览，仅提供网页运行所需文件。"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
PUBLIC_FILES = {'index.html', 'style.css', 'studio.js', 'app.js', 'tree.js', 'decorations.js'}


class PreviewHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        name = urlsplit(self.path).path.lstrip('/') or 'index.html'
        if name not in PUBLIC_FILES:
            self.send_error(404)
            return
        data = (ROOT / name).read_bytes()
        mime = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css'}
        self.send_response(200)
        self.send_header('Content-Type', mime[Path(name).suffix] + '; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(data)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 8766), PreviewHandler) as server:
        print('本机预览 http://127.0.0.1:8766/', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
