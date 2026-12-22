"""Локальный запуск: python serve.py, затем открыть http://localhost:8123"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
class H(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
if __name__ == '__main__':
    print('http://localhost:8123'); ThreadingHTTPServer(('127.0.0.1', 8123), H).serve_forever()
