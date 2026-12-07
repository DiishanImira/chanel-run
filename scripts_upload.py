# Tiny local receiver for convert.html: POST /name.glb -> assets/people/name.glb  (python3 scripts_upload.py)
import http.server,os,re
OUT='assets/people'; os.makedirs(OUT,exist_ok=True)
class H(http.server.BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header('Access-Control-Allow-Origin','*');self.send_header('Access-Control-Allow-Methods','POST, OPTIONS');self.send_header('Access-Control-Allow-Headers','*')
    def do_OPTIONS(self): self.send_response(204);self._cors();self.end_headers()
    def do_POST(self):
        name=re.sub(r'[^a-z0-9_]','',self.path.strip('/').replace('.glb',''))
        n=int(self.headers['Content-Length']);data=self.rfile.read(n)
        open(f'{OUT}/{name}.glb','wb').write(data)
        self.send_response(200);self._cors();self.end_headers();self.wfile.write(f'saved {name}.glb {n//1024} KB'.encode())
    def log_message(self,*a): pass
http.server.HTTPServer(('127.0.0.1',8788),H).serve_forever()
