"""Hands the page single frames to show in the window, and saves the pictures it sends back. Listens on this Mac only.
   film_server.py <frames folder> <save folder>"""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import os,re,sys
src,dst=sys.argv[1:3]; os.makedirs(dst,exist_ok=True)
class H(BaseHTTPRequestHandler):
    def head(s,c,n=0,t='text/plain'): s.send_response(c); s.send_header('Access-Control-Allow-Origin','*'); s.send_header('Access-Control-Allow-Headers','*'); s.send_header('Content-Length',str(n)); s.send_header('Content-Type',t); s.end_headers()
    def do_GET(s):
        f=os.path.join(src,re.sub(r'[^0-9]','',s.path.split('?')[0])+'.jpg')
        if not os.path.exists(f): return s.head(404)
        b=open(f,'rb').read(); s.head(200,len(b),'image/jpeg'); s.wfile.write(b)
    def do_POST(s):
        n=int(s.headers['Content-Length']); m=re.fullmatch(r'/([a-z]+)/([0-9]{3}\.jpg)',s.path)
        if not m: return s.head(400)
        os.makedirs(f'{dst}/{m[1]}',exist_ok=True); open(f'{dst}/{m[1]}/{m[2]}','wb').write(s.rfile.read(n)); s.head(200)
    def do_OPTIONS(s): s.head(204)
    def log_message(s,*a): pass
ThreadingHTTPServer(('127.0.0.1',8198),H).serve_forever()
