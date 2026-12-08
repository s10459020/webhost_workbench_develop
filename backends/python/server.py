"""WHW local-only Python adapter; no PHP or third-party runtime dependency."""
import argparse, hashlib, json, os, platform, re, stat
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

BUILD = 't10-python-0.1.0'
VER = '1.0'
FILE_OPS = ('fs.list', 'fs.read_text')
CORE = ('core.bootstrap', 'env.summary', 'capability.verify')

class ApiError(Exception):
    def __init__(self, code, status, message):
        super().__init__(message); self.code, self.status = code, status

def reject(code, status, message):
    raise ApiError(code, status, message)

def root():
    raw = os.environ.get('WHW_WORKSPACE')
    if not raw: reject('TEMPORARY_FAILURE', 503, 'Workspace is not configured.')
    try:
        p = Path(raw).resolve(strict=True)
        if p.is_dir(): return p
    except OSError: pass
    reject('TEMPORARY_FAILURE', 503, 'Workspace is not configured.')

def operations():
    profile = os.environ.get('WHW_FILE_OPERATIONS')
    return [op for op in FILE_OPS if profile is None or op in profile.split(',')]

def support(op):
    if op == 'fs.list': return 'supported' if callable(getattr(os, 'scandir', None)) else 'unsupported'
    if op == 'fs.read_text': return 'supported' if callable(getattr(os, 'open', None)) and callable(getattr(os, 'read', None)) else 'unsupported'
    return 'unknown'

def context():
    p = root(); s = p.stat()
    data = [BUILD, platform.python_version(), platform.system(), str(p), s.st_dev, s.st_ino, getattr(os,'geteuid',lambda:None)(), os.environ.get('WHW_CONTEXT_GENERATION'), operations(), [support(x) for x in FILE_OPS], os.environ.get('WHW_PROBE_FILE'), os.environ.get('WHW_PROBE_SHA256')]
    return hashlib.sha256(json.dumps(data).encode()).hexdigest()

def summary():
    return {'runtime':'Python','runtimeVersion':platform.python_version(),'sapi':'stdlib HTTP server','os':platform.system(),'workspace':'Configured workspace','limits':{},'source':'runtime','unknown':['host administrator configuration','host memory and execution limits']}

def scoped(path):
    if not isinstance(path,str) or len(path.encode('utf-8'))>1024 or any(c in path for c in ('\0','\\',':')) or path.startswith('/'):
        reject('INVALID_INPUT',400,'Expected a relative workspace path.')
    p = base = root()
    for part in path.split('/'):
        if part in ('','.'): continue
        if part == '..': reject('ACCESS_RESTRICTED',403,'Path is outside workspace.')
        p = p / part
        if p.is_symlink(): reject('ACCESS_RESTRICTED',403,'Links are not supported.')
    try: p = p.resolve(strict=True)
    except FileNotFoundError: reject('RESOURCE_NOT_FOUND',404,'Resource not found.')
    except PermissionError: reject('ACCESS_RESTRICTED',403,'Resource cannot be accessed.')
    if not p.is_relative_to(base): reject('ACCESS_RESTRICTED',403,'Path is outside workspace.')
    return p

def file_op(op, inp):
    p = scoped(inp.get('path'))
    try:
        if op == 'fs.list':
            if not p.is_dir(): reject('INVALID_INPUT',400,'Expected a directory.')
            entries = []; truncated = False
            with os.scandir(p) as it:
                for item in it:
                    if item.is_symlink(): continue
                    if len(entries)>=200: truncated=True; break
                    kind = 'directory' if item.is_dir(follow_symlinks=False) else 'file' if item.is_file(follow_symlinks=False) else 'other'
                    entries.append({'name':item.name,'type':kind})
            return {'entries':sorted(entries,key=lambda e:e['name'].encode('utf-8')),'truncated':truncated}
        if not p.is_file(): reject('INVALID_INPUT',400,'Expected a regular file.')
        # Reject final symlink and non-regular objects at open; local fixture only.
        fd = os.open(p, os.O_RDONLY | getattr(os,'O_NOFOLLOW',0) | getattr(os,'O_NONBLOCK',0))
        with os.fdopen(fd,'rb') as f:
            if not stat.S_ISREG(os.fstat(f.fileno()).st_mode): reject('INVALID_INPUT',400,'Expected a regular file.')
            raw = f.read(65537)
        if len(raw)>65536: reject('RESOURCE_LIMIT',413,'Text exceeds 65536 bytes.')
        try: text = raw.decode('utf-8')
        except UnicodeDecodeError: reject('CAPABILITY_UNSUPPORTED',422,'Resource is not supported UTF-8 text.')
        if '\0' in text: reject('CAPABILITY_UNSUPPORTED',422,'Resource is not supported UTF-8 text.')
        return {'text':text,'encoding':'utf-8'}
    except PermissionError: reject('ACCESS_RESTRICTED',403,'Resource cannot be read.')
    except FileNotFoundError: reject('RESOURCE_NOT_FOUND',404,'Resource not found.')
    except OSError: reject('TEMPORARY_FAILURE',503,'Resource could not be read.')

def verify(inp):
    op = inp.get('operation')
    if op not in FILE_OPS: reject('INVALID_INPUT',400,'Expected a verifiable file operation.')
    ev = {'operation':op,'operationVersion':VER,'backend':'python','build':BUILD,'support':support(op),'adapter':'present' if op in operations() else 'absent','outcome':'none','contextId':context(),'condition':'configured representative fixture','observedAt':datetime.now(timezone.utc).isoformat(),'reason':'No representative evidence.'}
    selected = 'path' in inp
    if selected:
        path=inp['path']
        if not isinstance(path,str) or len(path.encode('utf-8'))>1024: reject('INVALID_INPUT',400,'Expected a relative verification path.')
        ev.update(scopePath=path,condition='selected resource; observed operation at verification time, not a global guarantee')
    if ev['support']=='unsupported': return dict(ev,outcome='definitive_fail',reason='Required native API is unavailable.')
    if ev['adapter']=='absent': return dict(ev,reason='Operation adapter is not included in this deployment.')
    if selected:
        try:
            file_op(op,{'path':path}); return dict(ev,outcome='pass',reason='Selected resource operation succeeded.')
        except ApiError as e: return dict(ev,outcome='inconclusive',reason=e.code+': '+str(e))
    path,expected=os.environ.get('WHW_PROBE_FILE'),os.environ.get('WHW_PROBE_SHA256')
    if not path or not expected or not re.fullmatch('[a-f0-9]{64}',expected): return dict(ev,reason='No configured verification fixture.')
    try:
        if op=='fs.list': ok={'name':Path(path).name,'type':'file'} in file_op(op,{'path':str(Path(path).parent)})['entries']
        else: ok=hashlib.sha256(file_op(op,{'path':path})['text'].encode()).hexdigest()==expected
        return dict(ev,outcome='pass' if ok else 'inconclusive',reason='Representative fixture verified.' if ok else 'Representative fixture differs or was not listed.')
    except ApiError: return dict(ev,outcome='inconclusive',reason='Representative fixture could not be verified.')

def dispatch(req):
    if req.get('version')!=VER: reject('CONTRACT_MISMATCH',409,'Contract version is incompatible.')
    rid,op,inp=req.get('requestId'),req.get('operation'),req.get('input')
    if not isinstance(rid,str) or not rid or len(rid.encode('utf-8'))>80 or not isinstance(op,str) or not isinstance(inp,dict): reject('INVALID_INPUT',400,'Invalid request envelope.')
    ctx=context()
    if op!='core.bootstrap' and req.get('contextId')!=ctx: reject('CONTEXT_CHANGED',409,'Bootstrap again before operation.')
    if op not in (*CORE,*operations()): reject('OPERATION_NOT_IMPLEMENTED',501,'Operation is not implemented.')
    if support(op)=='unsupported': reject('CAPABILITY_UNSUPPORTED',422,'Required native API is unavailable.')
    if op=='core.bootstrap': data={'backend':'python','build':BUILD,'environment':summary(),'operations':[*CORE,*operations()],'verifiable':list(FILE_OPS)}
    elif op=='env.summary': data=summary()
    elif op=='capability.verify': data=verify(inp)
    else: data=file_op(op,inp)
    return {'version':VER,'requestId':rid,'operation':op,'contextId':ctx,'ok':True,'data':data}

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(Path(__file__).resolve().parents[2]/'public'),**kwargs)
    def list_directory(self,path): self.send_error(404); return None
    def do_GET(self):
        # Serve only packaged static assets, never a private directory or its listings.
        p=Path(self.translate_path(self.path)); base=Path(self.directory).resolve()
        if not p.resolve().is_relative_to(base) or any(q.is_symlink() for q in [p,*p.parents] if q!=base and q.is_relative_to(base)) or urlsplit(self.path).path=='/whw/api': self.send_error(404); return
        super().do_GET()
    def do_HEAD(self):
        # Same static confinement as GET; no directory listings.
        p=Path(self.translate_path(self.path)); base=Path(self.directory).resolve()
        if not p.resolve().is_relative_to(base) or any(q.is_symlink() for q in [p,*p.parents] if q!=base and q.is_relative_to(base)): self.send_error(404); return
        super().do_HEAD()
    def do_POST(self):
        if urlsplit(self.path).path!='/whw/api': self.send_error(404); return
        req={}; status=200
        try:
            if self.client_address[0] not in ('127.0.0.1','::1'): reject('ACCESS_RESTRICTED',403,'Local test endpoint only.')
            if not self.headers.get('Content-Type','').lower().startswith('application/json'): reject('INVALID_INPUT',400,'POST application/json required.')
            try: length=int(self.headers.get('Content-Length','-1'))
            except ValueError: reject('INVALID_INPUT',400,'Invalid length.')
            if length<0: reject('INVALID_INPUT',400,'Invalid length.')
            if length>16384: reject('RESOURCE_LIMIT',413,'Request too large.')
            try: decoded=json.loads(self.rfile.read(length))
            except (ValueError,UnicodeError,RecursionError): reject('INVALID_INPUT',400,'Invalid JSON.')
            if not isinstance(decoded,dict): reject('INVALID_INPUT',400,'Invalid envelope.')
            req=decoded; result=dispatch(req)
            body=json.dumps(result,ensure_ascii=False).encode('utf-8')
        except Exception as e:
            status=e.status if isinstance(e,ApiError) else 500
            result={'version':VER,'requestId':req.get('requestId') if isinstance(req.get('requestId'),str) else None,'operation':req.get('operation') if isinstance(req.get('operation'),str) else None,'contextId':None,'ok':False,'error':{'code':e.code if isinstance(e,ApiError) else 'INTERNAL_ERROR','message':str(e) if isinstance(e,ApiError) else 'Operation failed.'}}
            body=json.dumps(result).encode()
        self.send_response(status); self.send_header('Content-Type','application/json; charset=utf-8'); self.send_header('Cache-Control','no-store'); self.send_header('X-Content-Type-Options','nosniff'); self.send_header('Content-Length',str(len(body))); self.end_headers(); self.wfile.write(body)

if __name__=='__main__':
    parser=argparse.ArgumentParser(); parser.add_argument('--port',type=int,default=8765); args=parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',args.port),Handler) as server: server.serve_forever()
