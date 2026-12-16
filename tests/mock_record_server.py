"""기록 받는 가짜 구글 시트. 받은 POST 본문을 한 줄씩 posts.log 에 씁니다.  (python tests/mock_record_server.py)"""
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
LOG = os.environ.get('POSTS_LOG', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'posts.log'))
class H(BaseHTTPRequestHandler):
    def do_POST(self):
        n=int(self.headers.get('Content-Length',0)); b=self.rfile.read(n).decode()
        open(LOG,'a',encoding='utf8').write(b+"\n"); self.send_response(200); self.end_headers(); self.wfile.write(b'ok')
    def log_message(self,*a): pass
HTTPServer(('localhost',8766),H).serve_forever()
