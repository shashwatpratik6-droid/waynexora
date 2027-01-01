"""Local-only Waynexora pilot. No external services or AI calls."""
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
def init():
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
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def send_json(self,data,code=200,cookie=None):
        b=json.dumps(data,ensure_ascii=False).encode(); self.send_response(code); self.send_header('Content-Type','application/json; charset=utf-8'); self.send_header('Cache-Control','no-store'); self.send_header('X-Content-Type-Options','nosniff')
        if cookie: self.send_header('Set-Cookie',cookie)
        self.end_headers(); self.wfile.write(b)
    def session(self,c):
        ck=SimpleCookie(self.headers.get('Cookie','')); token=ck['wn'].value if 'wn' in ck else ''; u=c.execute('SELECT * FROM users WHERE id=?',(token,)).fetchone()
        return u
    def do_GET(self):
        p=urlsplit(self.path).path
        if p in ('/','/style.css','/app.js'):
            name={'/':'index.html','/style.css':'style.css','/app.js':'app.js'}[p]; data=(ROOT/'static'/name).read_bytes(); self.send_response(200); self.send_header('Content-Type',{'/':'text/html','/style.css':'text/css','/app.js':'text/javascript'}[p]+'; charset=utf-8'); self.send_header('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"); self.send_header('X-Content-Type-Options','nosniff'); self.end_headers(); self.wfile.write(data); return
        if p!='/api/state': return self.send_json({'error':'Not found'},404)
        with closing(db()) as c:
            u=self.session(c); uid=u['id'] if u else ''; me=None if not u else {k:u[k] for k in ('alias','adult','helper','topic')}
            entries=rows(c.execute("SELECT e.id,e.kind,e.topic,e.title,e.body,u.alias FROM entries e JOIN users u ON u.id=e.owner WHERE e.status='approved' AND e.visibility='community' ORDER BY e.id DESC LIMIT 100"))
            mine=rows(c.execute('SELECT id,kind,topic,title,body,visibility,status FROM entries WHERE owner=? ORDER BY id DESC',(uid,)))
            peers=rows(c.execute("SELECT id AS token,alias,topic FROM users WHERE adult=1 AND helper=1 AND id<>?",(uid,))) if u and u['adult'] else []
            # Never expose session tokens: use opaque request handles derived separately.
            for peer in peers: peer['token']=handle(peer['token'])
            reqs=rows(c.execute('SELECT r.id,r.status,CASE WHEN r.sender=? THEN 1 ELSE 0 END AS outgoing, u.alias FROM requests r JOIN users u ON u.id=CASE WHEN r.sender=? THEN r.recipient ELSE r.sender END WHERE r.sender=? OR r.recipient=?',(uid,uid,uid,uid)))
            for r in reqs:
                r['messages']=rows(c.execute('SELECT m.body,m.created,u.alias FROM messages m JOIN users u ON u.id=m.owner WHERE m.request_id=? ORDER BY m.id',(r['id'],))) if r['status']=='accepted' else []
            vote=c.execute('SELECT vote FROM votes WHERE owner=?',(uid,)).fetchone(); self.send_json({'me':me,'entries':entries,'samples':SAMPLES,'mine':mine,'peers':peers,'requests':reqs,'vote':vote['vote'] if vote else None,'topics':TOPICS})
    def do_POST(self):
        # Custom JSON header and same-origin checks prevent ordinary cross-site form posts.
        if self.headers.get('Content-Type','').split(';')[0]!='application/json' or self.headers.get('X-Waynexora')!='1' or self.headers.get('Sec-Fetch-Site')=='cross-site': return self.send_json({'error':'Invalid request'},403)
        if self.headers.get('Origin') and self.headers['Origin']!='http://'+self.headers.get('Host',''): return self.send_json({'error':'Invalid origin'},403)
        try:
            n=int(self.headers.get('Content-Length','0')); assert 0<n<=16000
            d=json.loads(self.rfile.read(n)); assert isinstance(d,dict)
            action=urlsplit(self.path).path.removeprefix('/api/')
            with closing(db()) as c, c:
                u=self.session(c)
                if action=='join':
                    if d.get('adult') is not True: raise ValueError('This pilot is for adults aged 18+.')
                    if u: raise ValueError('You already joined.')
                    uid=secrets.token_urlsafe(32); alias='Peer '+secrets.token_hex(3).upper(); c.execute('INSERT INTO users(id,alias,adult) VALUES(?,?,1)',(uid,alias)); c.commit(); return self.send_json({'ok':True},cookie=f'wn={uid}; HttpOnly; SameSite=Strict; Path=/')
                if not u or not u['adult']: return self.send_json({'error':'Join the adult pilot first.'},401)
                uid=u['id']; topic=d.get('topic')
                if action in ('entry','helper','guide') and topic not in TOPICS: raise ValueError('Choose a topic.')
                if action=='entry':
                    kind=d.get('kind'); visibility=d.get('visibility')
                    if kind not in ('problem','story') or visibility not in ('private','community'): raise ValueError('Invalid entry.')
                    if visibility=='community' and d.get('consent') is not True: raise ValueError('Community sharing requires consent.')
                    c.execute('INSERT INTO entries(owner,kind,topic,title,body,visibility,status) VALUES(?,?,?,?,?,?,?)',(uid,kind,topic,safe(d.get('title'),100),safe(d.get('body'),2000),visibility,'pending' if visibility=='community' else 'private'))
                elif action=='delete-entry': c.execute('DELETE FROM entries WHERE id=? AND owner=?',(d.get('id'),uid))
                elif action=='helper':
                    opt=int(d.get('opt') is True); c.execute('UPDATE users SET helper=?,topic=? WHERE id=?',(opt,topic if opt else '',uid))
                elif action=='request':
                    target=next((x['id'] for x in c.execute('SELECT id FROM users WHERE helper=1 AND adult=1 AND id<>?',(uid,)) if handle(x['id'])==d.get('token')),None)
                    if not target: raise ValueError('Peer not available.')
                    c.execute('INSERT OR IGNORE INTO requests(sender,recipient) VALUES(?,?)',(uid,target))
                elif action=='respond':
                    status=d.get('status'); rid=d.get('id')
                    if status not in ('accepted','declined','closed'): raise ValueError('Invalid status.')
                    if status=='closed': c.execute("UPDATE requests SET status='closed' WHERE id=? AND (sender=? OR recipient=?)",(rid,uid,uid))
                    else: c.execute("UPDATE requests SET status=? WHERE id=? AND recipient=? AND status='pending'",(status,rid,uid))
                elif action=='message':
                    rid=d.get('id'); r=c.execute("SELECT id FROM requests WHERE id=? AND status='accepted' AND (sender=? OR recipient=?)",(rid,uid,uid)).fetchone()
                    if not r: return self.send_json({'error':'Conversation unavailable.'},403)
                    c.execute('INSERT INTO messages(request_id,owner,body) VALUES(?,?,?)',(rid,uid,safe(d.get('body'),1000)))
                elif action=='vote':
                    v=d.get('vote'); reason=d.get('reason','');
                    if v not in ('Yes','No','Not sure'): raise ValueError('Choose a response.')
                    c.execute('INSERT INTO votes VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET vote=excluded.vote,reason=excluded.reason',(uid,v,safe(reason,500) if reason else ''))
                elif action=='report':
                    e=c.execute("SELECT id FROM entries WHERE id=? AND visibility='community' AND status='approved'",(d.get('id'),)).fetchone()
                    if not e: raise ValueError('Entry unavailable.')
                    c.execute('INSERT OR IGNORE INTO reports(owner,target,reason) VALUES(?,?,?)',(uid,e['id'],safe(d.get('reason'),300)))
                elif action=='guide':
                    text=safe(d.get('body'),1000); stories=rows(c.execute("SELECT id,title,body FROM entries WHERE kind='story' AND topic=? AND visibility='community' AND status='approved' LIMIT 3",(topic,)))
                    if re.search(r'\b(suicide|kill myself|end my life|self.harm)\b',text,re.I): return self.send_json({'reply':'If you may be in immediate danger, contact local emergency services or a trusted person now. This pilot is not monitored in real time and cannot provide crisis support.','stories':[]})
                    return self.send_json({'reply':'This is a local, rule-based guide, not an AI or a person. '+('Here are approved stories on your chosen topic. Consider what fits your situation; you do not have to follow any suggestion.' if stories else 'No approved peer stories match yet. You can try a community topic, write privately, or seek a trusted person. What kind of support would feel useful today?'),'stories':stories})
                elif action=='delete-account':
                    c.execute('DELETE FROM users WHERE id=?',(uid,)); c.commit(); return self.send_json({'ok':True},cookie='wn=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/')
                else: return self.send_json({'error':'Not found'},404)
                c.commit(); self.send_json({'ok':True})
        except (ValueError,AssertionError,TypeError,sqlite3.IntegrityError) as e: self.send_json({'error':str(e) or 'Invalid request.'},400)
        except Exception: self.send_json({'error':'Request failed.'},500)

def handle(token):
    import hashlib
    return hashlib.sha256(('peer:'+token).encode()).hexdigest()
def admin(args):
    with closing(db()) as c,c:
        if args[0]=='review':
            print(json.dumps(rows(c.execute("SELECT id,topic,kind,title,body,status FROM entries WHERE status='pending' OR id IN (SELECT target FROM reports)")),indent=2,ensure_ascii=False))
        elif args[0] in ('approve','reject') and len(args)==2:
            c.execute("UPDATE entries SET status=? WHERE id=? AND visibility='community'",('approved' if args[0]=='approve' else 'rejected',int(args[1])))
        elif args[0]=='metrics':
            print(json.dumps({'accounts':c.execute('SELECT count(*) FROM users').fetchone()[0],'submissions':c.execute('SELECT count(*) FROM entries').fetchone()[0],'requests':c.execute('SELECT count(*) FROM requests').fetchone()[0],'accepted':c.execute("SELECT count(*) FROM requests WHERE status='accepted'").fetchone()[0],'votes':rows(c.execute('SELECT vote,count(*) AS count FROM votes GROUP BY vote'))},indent=2))
        else: print('Commands: review | approve ID | reject ID | metrics')
if __name__=='__main__':
    init()
    if len(sys.argv)>1: admin(sys.argv[1:])
    else:
        port=int(os.environ.get('PORT','8000')); print(f'Waynexora local pilot: http://127.0.0.1:{port}',flush=True); ThreadingHTTPServer(('127.0.0.1',port),Handler).serve_forever()
