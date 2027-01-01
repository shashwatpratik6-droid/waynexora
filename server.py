"""Local-only Waynexora pilot. Loopback only."""
import os, sqlite3, secrets, json, re, sys
from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from http.cookies import SimpleCookie
from urllib.parse import urlsplit
from contextlib import closing
ROOT=Path(__file__).resolve().parent
DB=os.environ.get('WAYNEXORA_DB',str(ROOT/'waynexora.db'))
TOPICS=['Self-doubt','Relationships','Loneliness','College life','Career','Other']
SAMPLES=[{'id':-1,'topic':'College life','title':'Finding my place on campus','body':'Illustrative example: I joined a small interest group and started by attending one event. It took time to feel comfortable.','alias':'Sample story','sample':True},{'id':-2,'topic':'Self-doubt','title':'Starting with one manageable goal','body':'Illustrative example: I kept a short record of small tasks I completed, rather than comparing myself to everyone else.','alias':'Sample story','sample':True}]
def db():
    c=sqlite3.connect(DB,timeout=5); c.row_factory=sqlite3.Row; c.execute('PRAGMA foreign_keys=ON'); return c
def baseline():
    with closing(db()) as c, c:
        c.executescript('''CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,alias TEXT NOT NULL,adult INTEGER DEFAULT 0,helper INTEGER DEFAULT 0,topic TEXT DEFAULT '');
        CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY, owner TEXT REFERENCES users(id) ON DELETE CASCADE, kind TEXT, topic TEXT, title TEXT, body TEXT, visibility TEXT, status TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS votes(owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, vote TEXT, reason TEXT);
        CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY, sender TEXT REFERENCES users(id) ON DELETE CASCADE, recipient TEXT REFERENCES users(id) ON DELETE CASCADE, status TEXT DEFAULT 'pending', UNIQUE(sender,recipient));
        CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, request_id INTEGER REFERENCES requests(id) ON DELETE CASCADE, owner TEXT REFERENCES users(id) ON DELETE CASCADE, body TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, owner TEXT REFERENCES users(id) ON DELETE CASCADE, target INTEGER REFERENCES entries(id) ON DELETE CASCADE, reason TEXT, UNIQUE(owner,target));''')
def rows(cur): return [dict(r) for r in cur]
def clean(v,n=1000):
    if not isinstance(v,str): raise ValueError('Enter text.')
    v=v.strip()
    if not v or len(v)>n: raise ValueError(f'Enter 1–{n} characters.')
    return v
def safe(v,n=1000):
    v=clean(v,n)
    if re.search(r'\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b|https?://|\b\+?\d[\d -]{8,}\d\b',v,re.I): raise ValueError('Please remove contact information and links.')
    return v


import time, hashlib, threading
from collections import defaultdict,deque
from urllib.request import Request,urlopen

GOALS=['Just listen','Shared experience','Practical steps']
PORT=int(os.getenv('PORT','8000'))
ORIGIN=os.getenv('ORIGIN',f'http://127.0.0.1:{PORT}')
def init():
    baseline()
    with closing(db()) as c,c:
        if not c.execute('pragma user_version').fetchone()[0]:
            c.executescript('BEGIN;\n'+(ROOT/'migration.sql').read_text()+'\nCOMMIT;')

def digest(key):
    return hashlib.sha256(key.encode()).hexdigest()
class Denied(Exception): pass
def require(ok):
    if not ok: raise Denied()
def pick(v,options):
    if v not in options: raise ValueError('Check your selection.')
    return v
def urgent(v):
    return bool(re.search(r'suicid|kill (myself|him|her|them)|end my life|self[ -]?harm|hurt myself|immediate danger|overdose',v,re.I))
def cookie(name,key,ttl):
    return f'{name}={key}; HttpOnly; SameSite=Strict; Path=/; Max-Age={ttl}'+('; Secure' if ORIGIN.startswith('https://') else '')
limits=defaultdict(deque)
lock=threading.Lock()
def limit(key,count):
    with lock:
        now=time.monotonic()
        q=limits[key]
        while q and q[0]<now-60:q.popleft()
        if len(q)>=count:raise ValueError('Please wait a minute and try again.')
        q.append(now)

class Pilot:
    def __init__(self,c,ck):
        self.c=c
        self.cookies=[]
        self.token=digest(ck['wn'].value if 'wn' in ck else '')
        self.u=self.one('select users.* from sessions join users on users.id=sessions.owner where token=? and expires>unixepoch()',self.token)
        self.uid=self.u['id'] if self.u else None
        self.staff=self.u and not self.u['suspended'] and self.u['role'] in ('moderator','admin')
        self.admin=self.staff and self.u['role']=='admin'
        self.visitor=ck['visit'].value if 'visit' in ck else ''
    def run(self,q,*args):return self.c.execute(q,args)
    def one(self,q,*args):return self.run(q,*args).fetchone()
    def all(self,q,*args):return rows(self.run(q,*args))
    def event(self,event):
        self.run('insert or ignore into events(owner,event) values(?,?)',self.uid,event)
    def available(self,peer):
        return peer!=self.uid and self.one('select id from users where id=? and suspended=0',peer) and not self.one('select 1 from blocks where (owner=? and peer=?) or (owner=? and peer=?)',self.uid,peer,peer,self.uid)
    def state(self):
        u=self.u; me=self.uid
        out=dict(topics=TOPICS,goals=GOALS,me=None,line=self.one('select show_line from settings')[0],ai=bool(os.getenv('OPENAI_API_KEY')),samples=SAMPLES)
        if not u:
            if not re.fullmatch('[0-9a-f]{32}',self.visitor):
                self.visitor=secrets.token_hex(16)
                self.cookies.append(cookie('visit',self.visitor,2592000))
            self.run('insert or ignore into visits values(?)',digest(self.visitor))
            return out
        self.event('active')
        out['me']={k:u[k] for k in ('alias','role','topic','goal','until_at','suspended')}
        out['cases']=self.all("select kind,status from cases where owner=?",me)
        if u['suspended']:return out
        out['mine']=self.all('select id,topic,goal,campus,kind,title,body,status,visibility,extra,ai,parent from entries where owner=? order by id desc',me)
        out['groups']=[r[0] for r in self.run('select topic from groups_joined where owner=?',me)]
        out['entries']=self.all("""select e.id,e.kind,e.topic,e.title,e.body,e.extra,e.parent,e.goal,u.alias,
        (select count(*) from reactions where target=e.id) as hearts,
        exists(select 1 from reactions where target=e.id and owner=?) as liked
        from entries e join users u on e.owner=u.id where e.status='approved' and e.visibility='community' and u.suspended=0
        and u.id not in (select peer from blocks where owner=? union select owner from blocks where peer=?)
        order by e.id desc""",me,me,me)
        out['peers']=[dict(alias=p['alias'],topic=p['topic'],goal=p['goal']) for p in self.run('select * from users where helper=1 and until_at>unixepoch()') if self.available(p['id'])]
        out['requests']=[]
        for r in self.run("select * from requests where (sender=? or recipient=?) and status in ('pending','accepted')",me,me):
            outgoing=r['sender']==me
            peer=r['recipient'] if outgoing else r['sender']
            if not self.available(peer):continue
            msgs=self.all('select m.id,m.body,m.created,u.alias from messages m join users u on m.owner=u.id where request_id=? order by m.id',r['id']) if r['status']=='accepted' else []
            out['requests'].append(dict(id=r['id'],outgoing=outgoing,status=r['status'],alias=self.one('select alias from users where id=?',peer)[0],messages=msgs))
        vote=self.one('select vote,helpful,again,actions,reason,followup from votes where owner=?',me)
        out['vote']=dict(vote) if vote else {}
        if self.staff:self.queue(out)
        return out
    def action(self,a,d):
        me=self.uid; u=self.u
        limit(me or 'guest',80 if me else 25)
        if a in ('join','login'):
            require(not u)
            key=secrets.token_urlsafe(32) if a=='join' else clean(d.get('key'),100)
            if a=='join':
                if d.get('adult') is not True:raise ValueError('Confirm you are 18 or older.')
                self.uid=secrets.token_hex(16)
                self.run("insert into users(id,alias,adult,credential) values(?,?,1,?)",self.uid,'Peer '+secrets.token_hex(5).upper(),digest(key))
                self.event('onboarding')
            else:
                row=self.one('select id from users where credential=?',digest(key))
                require(row)
                self.uid=row[0]
            token=secrets.token_urlsafe(32)
            self.run('delete from sessions where expires<=unixepoch()')
            self.run('insert into sessions values(?,?,unixepoch()+28800)',digest(token),self.uid)
            self.cookies.append(cookie('wn',token,28800))
            return {'key':key if a=='join' else None}
        require(u and u['adult'])
        if a in ('logout','delete-account'):
            if a=='delete-account':
                require(d.get('confirm') is True)
                self.run('delete from users where id=?',me)
                self.run('delete from visits where visitor=?',digest(self.visitor))
                self.cookies.append(cookie('visit','',0))
            self.run('delete from sessions where token=?',self.token)
            self.cookies.append(cookie('wn','',0))
            return
        if a=='appeal':
            require(u['suspended'] or self.one("select id from entries where owner=? and status='rejected'",me))
            require(not self.one("select id from cases where owner=? and kind='appeal' and status='open'",me))
            self.case(me,'appeal',None,safe(d.get('reason'),500))
            return
        require(not u['suspended'])
        i=d.get('id')
        if i is not None and (type(i)!=int or not 0<i<2**63):raise ValueError('Invalid selection.')
        topic=d.get('topic');goal=d.get('goal')
        if a in ('entry','helper','group','guide','request'):pick(topic,TOPICS)
        if a in ('entry','helper','guide','request'):pick(goal,GOALS)
        if a=='entry':
            kind=pick(d.get('kind'),['problem','story','reply'])
            vis=pick(d.get('visibility','private'),['private','community'])
            public=vis=='community'
            if public and d.get('consent') is not True:raise ValueError('Sharing needs your permission.')
            parent=None
            if kind=='reply':
                parent=d.get('parent')
                require(type(parent)==int and 0<parent<2**63 and public and self.one("select id from entries where id=? and topic=? and status='approved' and parent is null",parent,topic) and self.one("select 1 from groups_joined where owner=? and topic=?",me,topic))
            title=safe(d.get('title'),100);body=safe(d.get('body'),2000)
            extra={k:safe(d.get(k),600) for k in ('helped','unhelpful','lesson','boundaries')} if kind=='story' else {}
            ai=int(public and kind=='story' and d.get('ai') is True)
            campus=safe(d['campus'],80) if d.get('campus') else ''
            flag=urgent(' '.join([title,body,*extra.values()]))
            args=(kind,topic,title,body,vis,'pending' if public else 'private',goal,campus,json.dumps(extra),ai,parent,int(flag))
            if i:
                require(self.one('select id from entries where owner=? and id=? and kind=? and parent is ?',me,i,kind,parent))
                self.run('update entries set kind=?,topic=?,title=?,body=?,visibility=?,status=?,goal=?,campus=?,extra=?,ai=?,parent=?,urgent=? where id=?',*args,i)
            else:self.run('insert into entries(kind,topic,title,body,visibility,status,goal,campus,extra,ai,parent,urgent,owner) values(?,?,?,?,?,?,?,?,?,?,?,?,?)',*args,me)
            self.event('submission')
            return {'urgent':flag}
        elif a=='delete-entry':
            require(self.run('delete from entries where id=? and owner=?',i,me).rowcount)
        else:return self.community(a,d,i,topic,goal)

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def respond(self,data,status=200,mime='application/json',cookies=()):
        if not isinstance(data,bytes):data=json.dumps(data).encode()
        self.send_response(status)
        for k,v in [('Content-Type',mime+'; charset=utf-8'),('Content-Length',str(len(data))),('Cache-Control','no-store'),('Referrer-Policy','no-referrer'),('X-Content-Type-Options','nosniff'),('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")]:self.send_header(k,v)
        for ck in cookies:self.send_header('Set-Cookie',ck)
        self.end_headers();self.wfile.write(data)
    def dispatch(self):
        try:
            if self.headers.get('Host')!=urlsplit(ORIGIN).netloc:raise Denied()
            p=urlsplit(self.path).path
            post=self.command=='POST'
            if not post and p in ('/','/style.css','/app.js','/art.js'):
                return self.respond((ROOT/'static'/(p[1:] or 'index.html')).read_bytes(),200,'text/html' if p=='/' else 'text/css' if p.endswith('css') else 'text/javascript')
            if not p.startswith('/api/') or (not post and p!='/api/state'):return self.respond({},404)
            if post:
                require(self.headers.get('Origin')==ORIGIN and self.headers.get('X-Waynexora')=='1' and self.headers.get_content_type()=='application/json')
                n=int(self.headers.get('Content-Length',0))
                require(0<n<=24000)
                d=json.loads(self.rfile.read(n))
                require(isinstance(d,dict))
            with closing(db()) as c,c:
                c.execute('begin immediate')
                app=Pilot(c,SimpleCookie(self.headers.get('Cookie','')))
                out=app.action(p[5:],d) if post else app.state()
            self.respond(out or {'ok':True},cookies=app.cookies)
        except Denied:self.respond({'error':'Access denied. Check your sign-in or permissions.'},403)
        except ValueError as e:self.respond({'error':str(e) if type(e)==ValueError and str(e).startswith(('Enter','Please','Confirm','Check','Sharing','Choose','Invalid')) else 'Check your input.'},400)
        except Exception:self.respond({'error':'Unable to complete this request.'},500)
    do_GET=do_POST=dispatch

if __name__=='__main__':
    init()
    if len(sys.argv)>1:operator(sys.argv[1:])
    else:
        print(ORIGIN,flush=True)
        ThreadingHTTPServer(('127.0.0.1',PORT),Handler).serve_forever()

