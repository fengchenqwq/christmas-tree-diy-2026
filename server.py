"""圣诞树作品与回复服务。仅依赖 Python 标准库，默认仅监听本机。"""
import argparse
import base64
import binascii
from collections import defaultdict, deque
from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import math
import os
from pathlib import Path
import re
import sqlite3
import threading
import time
from urllib.parse import urlsplit, parse_qs
import uuid

ROOT = Path(__file__).resolve().parent
MAX_BODY = 3_000_000
PUBLIC_FILES = {'index.html', 'style.css', 'studio.js', 'app.js', 'tree.js', 'decorations.js'}
TYPES = {
    'tree': 'green frost pink blue gold'.split(),
    'background': 'village aurora rose fire'.split(),
    'lights': 'warm rainbow ice breathe twinkle none'.split(),
    'top': 'star bow crystal hat crown none'.split(),
    'ornament': 'ruby bow candy bell cookie crystal gold sock bear heart holly blue star mint hat'.split(),
    'base': 'box parcel snowman deer bear cream'.split(),
}

class ClientError(Exception):
    def __init__(self, message, status=400):
        self.message, self.status = message, status


def check(ok, message='作品数据不完整或超出容量'):
    if not ok:
        raise ClientError(message)


def number(value, low, high):
    check(type(value) in (int, float) and math.isfinite(value) and low <= value <= high)
    return value


def text(value, limit):
    check(isinstance(value, str) and len(value.encode('utf-16-le')) // 2 <= limit)
    return value


def validate_gift(gift):
    check(isinstance(gift, dict) and isinstance(gift.get('scene'), dict))
    raw, scene = gift['scene'], {}
    for key in ('tree', 'background', 'lights', 'top'):
        check(raw.get(key) in TYPES[key]); scene[key] = raw[key]
    for key in ('snow', 'lightOn'):
        check(type(raw.get(key)) is bool); scene[key] = raw[key]
    tint = raw.get('tint')
    check(tint is None or isinstance(tint, str) and re.fullmatch(r'#[\da-fA-F]{6}', tint))
    scene['tint'] = tint
    for key, low, high in [('snowSize', .25, 3), ('snowDensity', .2, 2), ('snowSpeed', .2, 2)]:
        scene[key] = number(raw.get(key, 1), low, high)
    items = raw.get('ornaments')
    check(isinstance(items, list) and len(items) <= 300)
    scene['ornaments'], photos = [], 0
    for index, obj in enumerate(items):
        check(isinstance(obj, dict) and obj.get('category') in ('ornament', 'base', 'photo'))
        category = obj['category']
        check(category == 'photo' or obj.get('type') in TYPES[category])
        item = dict(id=index + 1, category=category, type=obj.get('type'), memo=text(obj.get('memo', ''), 60))
        for key, low, high in [('x', -265, 265), ('y', 85, 780), ('scale', .38, 1.8), ('rotation', -1e6, 1e6)]:
            item[key] = number(obj.get(key), low, high)
        if category == 'photo':
            photos += 1
            check(photos <= 10 and obj.get('frame') in ('circle', 'heart', 'polaroid', 'star', 'original'))
            image = obj.get('image')
            check(isinstance(image, str) and len(image) <= 240000)
            match = re.fullmatch(r'data:image/(webp|png|jpeg);base64,([a-zA-Z0-9+/]+={0,2})', image)
            check(match is not None)
            try:
                data = base64.b64decode(match[2], validate=True)
            except binascii.Error:
                raise ClientError('无法读取图片')
            signatures = {'png': data.startswith(b'\x89PNG\r\n\x1a\n'), 'jpeg': data.startswith(b'\xff\xd8\xff'), 'webp': data[:4] == b'RIFF' and data[8:12] == b'WEBP'}
            check(signatures[match[1]], '图片格式不正确')
            item.update(image=image, frame=obj['frame'], type='photo')
        scene['ornaments'].append(item)
    strokes = raw.get('strokes', [])
    check(isinstance(strokes, list) and len(strokes) <= 250)
    scene['strokes'], total = [], 0
    for stroke in strokes:
        check(isinstance(stroke, dict))
        check(isinstance(stroke.get('color'), str) and re.fullmatch(r'#[\da-fA-F]{6}', stroke['color']))
        check(type(stroke.get('erase')) is bool)
        points = stroke.get('points')
        check(isinstance(points, list) and 2 <= len(points) <= 800 and not len(points) % 2)
        total += len(points); check(total <= 20000)
        scene['strokes'].append(dict(color=stroke['color'], erase=stroke['erase'], size=number(stroke.get('size'), 8, 100), opacity=number(stroke.get('opacity'), .1, 1), points=[number(v, -1000, 1800 if i % 2 else 1000) for i, v in enumerate(points)]))
    return dict(scene=scene, **{k: text(gift.get(k, ''), limit) for k, limit in [('recipient', 18), ('wish', 72), ('sender', 18)]})


class Store:
    def __init__(self, path):
        self.path = str(path)
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as db:
            db.executescript('''PRAGMA journal_mode=WAL;
                CREATE TABLE IF NOT EXISTS gifts (id TEXT PRIMARY KEY, body TEXT NOT NULL, created TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS replies (id TEXT PRIMARY KEY, gift TEXT NOT NULL, item INTEGER NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL, created TEXT NOT NULL, FOREIGN KEY(gift) REFERENCES gifts(id));
                CREATE INDEX IF NOT EXISTS reply_gift_item ON replies(gift,item,created);''')
        self.events = defaultdict(deque)
        self.lock = threading.Lock()

    @contextmanager
    def connect(self):
        connection = sqlite3.connect(self.path, timeout=10)
        connection.row_factory = sqlite3.Row
        connection.execute('PRAGMA foreign_keys=ON')
        try:
            with connection:
                yield connection
        finally:
            connection.close()

    def rate(self, address, action, limit):
        key = (hashlib.sha256(address.encode()).hexdigest(), action)
        now = time.monotonic()
        with self.lock:
            if len(self.events) > 10000:
                self.events = defaultdict(deque, {k: v for k, v in self.events.items() if v and now-v[-1]<3600})
            entries = self.events[key]
            while entries and now - entries[0] >= 3600: entries.popleft()
            if len(entries) >= limit: raise ClientError('操作太频繁，请稍后再试', 429)
            entries.append(now)


class Handler(BaseHTTPRequestHandler):
    server_version = 'WinterPost/1'

    def setup(self):
        super().setup(); self.connection.settimeout(25)

    def log_message(self, format, *args):
        # 不记录作品链接、回复内容或访问者的 IP。
        pass

    def origin_ok(self):
        origin = self.headers.get('Origin')
        return origin is None or origin in self.server.origins

    def send_headers(self, code, kind='application/json; charset=utf-8', length=0):
        self.send_response(code)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(length))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        origin = self.headers.get('Origin')
        if origin in self.server.origins:
            self.send_header('Access-Control-Allow-Origin', origin)
            self.send_header('Vary', 'Origin')
        self.end_headers()

    def respond(self, payload, code=200):
        data = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode('utf-8')
        self.send_headers(code, length=len(data)); self.wfile.write(data)

    def do_OPTIONS(self):
        if not self.origin_ok(): self.respond({'error':'来源未获允许'}, 403); return
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', self.headers.get('Origin', ''))
        self.send_header('Vary', 'Origin')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Max-Age', '600')
        self.send_header('Content-Length', '0'); self.end_headers()

    def do_GET(self): self.handle_request(False)
    def do_POST(self): self.handle_request(True)

    def handle_request(self, write):
        try:
            if not self.origin_ok(): raise ClientError('来源未获允许', 403)
            parsed = urlsplit(self.path); path = parsed.path
            if not path.startswith('/api/'):
                if write: raise ClientError('接口不存在', 404)
                filename = path.lstrip('/') or 'index.html'
                if filename not in PUBLIC_FILES: raise ClientError('文件不存在', 404)
                data = (ROOT / filename).read_bytes()
                if filename == 'index.html': data = data.replace(b'name="christmas-api" content=""', b'name="christmas-api" content="/api"')
                kind = 'text/html' if filename.endswith('.html') else 'text/css' if filename.endswith('.css') else 'text/javascript'
                self.send_headers(200, kind+'; charset=utf-8', len(data)); self.wfile.write(data); return
            if not write and path == '/api/health': self.respond({'ok':True}); return
            body = None
            if write:
                if self.headers.get('Transfer-Encoding'): raise ClientError('不支持此请求格式', 400)
                if self.headers.get('Content-Type', '').split(';')[0] != 'application/json': raise ClientError('仅支持 JSON 请求', 415)
                try: size = int(self.headers.get('Content-Length', '0'))
                except ValueError: raise ClientError('请求长度不正确')
                if not 0 < size <= MAX_BODY: raise ClientError('内容过大，请减少图片或涂色', 413)
                body = json.loads(self.rfile.read(size))
                check(isinstance(body, dict))
            store = self.server.store
            if path == '/api/gifts' and write:
                store.rate(self.client_address[0], 'publish', 30)
                gift = validate_gift(body)
                if os.path.getsize(store.path) >= self.server.max_bytes: raise ClientError('作品存储空间已满，请联系网站维护者', 507)
                id = uuid.uuid4().hex; now = datetime.now(timezone.utc).isoformat()
                with store.connect() as db:
                    db.execute('INSERT INTO gifts VALUES (?,?,?)', (id, json.dumps(gift, ensure_ascii=False), now))
                self.respond({'id':id}, 201); return
            match = re.fullmatch(r'/api/gifts/([a-f0-9]{32})(/replies)?', path)
            if not match: raise ClientError('接口不存在', 404)
            id, replies = match.groups()
            with store.connect() as db:
                row = db.execute('SELECT body FROM gifts WHERE id=?', (id,)).fetchone()
                if not row: raise ClientError('没有找到这棵树，请确认链接完整', 404)
                gift = json.loads(row['body'])
                if not replies:
                    if write: raise ClientError('作品发布后不可修改，请重新发布', 405)
                    self.respond(gift); return
                if write:
                    store.rate(self.client_address[0], 'reply', 60)
                    item = body.get('item'); name = text(body.get('name'),18).strip(); message = text(body.get('text'),300).strip()
                    check(type(item) is int and name and message, '请填写昵称与回复')
                    check(any(o['id']==item and o['memo'] for o in gift['scene']['ornaments']), '这件挂饰没有可回复的留言')
                    db.execute('BEGIN IMMEDIATE')
                    count = db.execute('SELECT COUNT(*) FROM replies WHERE gift=?', (id,)).fetchone()[0]
                    if count >= 500: raise ClientError('这棵树的回信已经收满', 409)
                    reply_id = uuid.uuid4().hex
                    db.execute('INSERT INTO replies VALUES (?,?,?,?,?,?)', (reply_id,id,item,name,message,datetime.now(timezone.utc).isoformat()))
                    db.commit(); self.respond({'id':reply_id},201); return
                query = parse_qs(parsed.query)
                try: item = int(query.get('item', ['0'])[0])
                except ValueError: raise ClientError('挂件编号不正确')
                rows = db.execute('SELECT id,name,text,created FROM replies WHERE gift=? AND item=? ORDER BY created', (id,item)).fetchall()
                self.respond({'replies':[dict(r) for r in rows]})
        except ClientError as error: self.respond({'error':error.message},error.status)
        except (ValueError, TypeError, KeyError, UnicodeError): self.respond({'error':'请求数据格式不正确'},400)
        except (BrokenPipeError, ConnectionResetError, TimeoutError): pass
        except Exception:
            self.respond({'error':'服务暂时繁忙，请稍后重试'},503)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    def __init__(self, address, store, origins=()):
        super().__init__(address, Handler)
        self.store = store
        port = self.server_address[1]
        self.origins = set(origins) | {f'http://localhost:{port}', f'http://127.0.0.1:{port}'}
        self.max_bytes = int(os.environ.get('MAX_DB_BYTES', 500_000_000))
        self.slots = threading.BoundedSemaphore(32)
    def process_request(self, request, address):
        if not self.slots.acquire(blocking=False): request.close(); return
        try: super().process_request(request,address)
        except Exception: self.slots.release(); raise
    def process_request_thread(self, request, address):
        try: super().process_request_thread(request,address)
        finally: self.slots.release()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=8766)
    parser.add_argument('--database', default=str(ROOT/'data'/'christmas.sqlite3'))
    args = parser.parse_args()
    origins = [v.strip() for v in os.environ.get('ALLOWED_ORIGINS','').split(',') if v.strip()]
    server = Server((args.host,args.port), Store(args.database), origins)
    print(f'本机预览 http://{args.host}:{server.server_address[1]}', flush=True)
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()

if __name__ == '__main__': main()
