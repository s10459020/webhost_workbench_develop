from pathlib import Path
import os, sys, tempfile, subprocess, socket, time, json, urllib.request, urllib.error, hashlib
from playwright.sync_api import sync_playwright, Error as BrowserError
ROOT=Path(__file__).resolve().parents[2]
results=[]
def check(name, condition, detail=None):
    results.append({'name':name,'pass':bool(condition),'detail':detail})
    if not condition: raise AssertionError(name)
with tempfile.TemporaryDirectory(prefix='whw-t09-') as tmp:
    t=Path(tmp); package=t/'pkg'; fixture=t/'fixture'; fixture.mkdir(); (fixture/'note.txt').write_text('<script>not executable</script>\n測試'); (fixture/'sub').mkdir(); (fixture/'large.txt').write_text('a'*65537); (fixture/'invalid.bin').write_bytes(b'\xff'); (t/'outside.txt').write_text('outside'); (fixture/'link.txt').symlink_to(t/'outside.txt');
    def snapshot(): return {p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in fixture.iterdir() if p.is_file() and not p.is_symlink()}
    before=snapshot(); subprocess.run([sys.executable,str(ROOT/'packaging/build.py'),str(package)],check=True)
    second=t/'second'; subprocess.run([sys.executable,str(ROOT/'packaging/build.py'),str(second)],check=True)
    def hashes(d):return {str(p.relative_to(d)):hashlib.sha256(p.read_bytes()).hexdigest() for p in d.rglob('*') if p.is_file()}
    check('reproducible package',hashes(package)==hashes(second))
    lint=[]
    for p in package.rglob('*.php'):lint.append(subprocess.run(['php','-l',str(p)],capture_output=True).returncode==0)
    check('PHP syntax',all(lint),len(lint))
    s=socket.socket();s.bind(('127.0.0.1',0));port=s.getsockname()[1];s.close(); base=f'http://127.0.0.1:{port}/whw/'
    env={**os.environ,'WHW_WORKSPACE':str(fixture),'WHW_CONTEXT_GENERATION':'test-1',}
    for key in ['WHW_PROBE_FILE','WHW_PROBE_SHA256','WHW_FILE_OPERATIONS']:env.pop(key,None)
    start=time.perf_counter();proc=subprocess.Popen(['php','-S',f'127.0.0.1:{port}','-t',str(package/'public')],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    def get(url):
        try:
            with urllib.request.urlopen(url,timeout=2) as r:return r.status,r.read()
        except urllib.error.HTTPError as e:return e.code,e.read()
    def call(op,input=None,ctx=None,ver='1.0'):
        body={'version':ver,'requestId':'test-1','operation':op,'input':input if input is not None else {}}
        if ctx is not None:body['contextId']=ctx
        req=urllib.request.Request(base+'api.php',json.dumps(body).encode(),{'Content-Type':'application/json'})
        try:
            with urllib.request.urlopen(req,timeout=2) as r:return r.status,json.loads(r.read())
        except urllib.error.HTTPError as e:return e.code,json.loads(e.read())
    try:
        for i in range(100):
            try:
                status,b=call('core.bootstrap');break
            except (urllib.error.URLError,TimeoutError):time.sleep(.02)
        ms=round((time.perf_counter()-start)*1000,2);ctx=b['contextId'];check('bootstrap',status==200 and b['ok'] and b['data']['backend']=='php',{'milliseconds':ms,'runtime':b['data']['environment']['runtimeVersion']})
        status,v=call('env.summary',ctx=ctx);check('summary',status==200 and v['data']['source']=='runtime' and v['data']['runtime']=='PHP')
        status,v=call('capability.verify',{'operation':'fs.read_text','path':'note.txt'},ctx);check('selected verification without configured fixture',status==200 and v['data']['outcome']=='pass' and v['data']['scopePath']=='note.txt')
        for row in json.loads((ROOT/'tests/contract/vectors.json').read_text()):
            status,v=call(row['op'],row['input'],ctx);check('vector '+row['name'],status==row['status'] and v['ok']==(status==200) and (status==200 or v['error']['code']==row['error']))
            if row['name']=='read':check('exact sample text',v['data']['text']==(fixture/'note.txt').read_text())
            if row['name']=='list':check('list fixture and omit links',{'note.txt','sub'}<=set(e['name'] for e in v['data']['entries']) and 'link.txt' not in [e['name'] for e in v['data']['entries']])
        for name,op,inp,ct,ver,code,kind in [('old context','env.summary',{},'wrong','1.0',409,'CONTEXT_CHANGED'),('version','core.bootstrap',{},None,'2.0',409,'CONTRACT_MISMATCH'),('symlink','fs.read_text',{'path':'link.txt'},ctx,'1.0',403,'ACCESS_RESTRICTED'),('limit','fs.read_text',{'path':'large.txt'},ctx,'1.0',413,'RESOURCE_LIMIT'),('invalid utf8','fs.read_text',{'path':'invalid.bin'},ctx,'1.0',422,'CAPABILITY_UNSUPPORTED')]:
            status,v=call(op,inp,ct,ver);check(name,status==code and v['error']['code']==kind)
        private_responses=[get(base+'../private/php/core/dispatch.php'),get(base+'private/php/core/dispatch.php'),get(base.replace('/whw/','/')+'private/php/core/dispatch.php')]; check('private code not public',all(x[0] in (400,403,404) or (x[0]==200 and x[1]==(package/'public/whw/index.html').read_bytes()) for x in private_responses),[x[0] for x in private_responses])
        check('relative frontend',get(base)[0]==200 and get(base+'shell/main.js')[0]==200 and get(base+'deployment.json')[0]==200)
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=browser.new_page();page.goto(base);page.wait_for_function("document.querySelector('#status').textContent.includes('Connected: php')");check('browser bootstrap', 'PHP' in page.locator('#summary').text_content());page.wait_for_function("!document.querySelector('#list').disabled && document.querySelector('#result').textContent.includes('note.txt')");check('browser initial root list without fixture',True);page.get_by_role('button',name='File: note.txt',exact=True).click();check('browser scope not generalized',page.locator('#read').is_disabled());page.locator('#verify-read').click();page.wait_for_function("!document.querySelector('#read').disabled");page.locator('#read').click();page.wait_for_function("document.querySelector('#result').textContent.includes('not executable')");check('browser literal text',page.locator('#result').inner_text()==(fixture/'note.txt').read_text() and page.locator('#result script').count()==0);page.locator('#query').fill('not executable');page.locator('#search').click();check('browser search reused loaded text', '1: <script>not executable</script>' in page.locator('#matches').inner_text() and page.locator('#matches script').count()==0);page.locator('#root').click();check('browser selection clears text and search',page.locator('#search').is_disabled() and not page.locator('#matches').inner_text())
                for name,status,ctype,body,expected in [('missing entry',404,'text/html','missing','ENTRY_MISSING'),('unexpected content',200,'text/html','<html>not api</html>','UNEXPECTED_CONTENT'),('contract mismatch',200,'application/json','{"version":"2.0"}','CONTRACT_MISMATCH')]:
                    def route(r):r.fulfill(status=status,content_type=ctype,body=body)
                    page.route('**/api.php',route);page.locator('#connect').click();page.wait_for_function('(expected)=>document.querySelector("#status").textContent===expected',arg=expected);check('browser '+name,page.locator('#list').is_disabled());page.unroute('**/api.php',route)
                page.locator('#connect').click();page.wait_for_function("document.querySelector('#status').textContent.includes('Connected: php')");check('browser recovery',page.locator('#verify-list').is_enabled());browser.close()
        except BrowserError as exc:
            if 'ERR_BLOCKED_BY_ADMINISTRATOR' not in str(exc): raise
            results.append({'name':'browser navigation','pass':None,'detail':'ERR_BLOCKED_BY_ADMINISTRATOR; browser checks not executed'})
        check('fixture unchanged',snapshot()==before)
    finally:proc.terminate();proc.wait(timeout=5)
print(json.dumps({'tests':len(results),'passed':sum(r['pass'] is True for r in results),'results':results},ensure_ascii=False,indent=2))
