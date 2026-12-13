"""Local accounts and distinct family-owned record collections. Legacy tables stay untouched."""
import hashlib
import json
import os
import secrets
import sqlite3
import time
from contextlib import contextmanager
from fastapi import HTTPException
try:
    from .seed import seed
    from .daily import migrate_questions
except ImportError:
    from seed import seed
    from daily import migrate_questions
COOKIE = 'gyeot_family_session'
def connect():
    path = os.environ.get('CARE_DB_PATH') or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'app.db')
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    conn = sqlite3.connect(path, timeout=8)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys=ON')
    return conn
@contextmanager
def transaction(write=False):
    conn = connect()
    try:
        conn.execute('BEGIN IMMEDIATE' if write else 'BEGIN')
        yield conn
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()
def init_accounts():
    with transaction(True) as c:
        c.executescript('''
        CREATE TABLE IF NOT EXISTS care_users(id INTEGER PRIMARY KEY,login TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,role TEXT NOT NULL,salt TEXT NOT NULL,secret TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS care_sessions(token TEXT PRIMARY KEY,user_id INTEGER NOT NULL
            REFERENCES care_users(id),expires INTEGER NOT NULL,tag TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS care_spaces(id INTEGER PRIMARY KEY,owner INTEGER NOT NULL UNIQUE
            REFERENCES care_users(id),config TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS care_links(user_id INTEGER PRIMARY KEY REFERENCES care_users(id),
            space INTEGER NOT NULL REFERENCES care_spaces(id));
        CREATE TABLE IF NOT EXISTS care_invites(id INTEGER PRIMARY KEY,space INTEGER NOT NULL REFERENCES care_spaces(id),
            target INTEGER NOT NULL REFERENCES care_users(id),digest TEXT NOT NULL UNIQUE,expires INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS family_records(id INTEGER PRIMARY KEY AUTOINCREMENT,
            space INTEGER NOT NULL REFERENCES care_spaces(id),kind TEXT NOT NULL,day TEXT NOT NULL,time TEXT NOT NULL,
            title TEXT NOT NULL,value TEXT NOT NULL,detail TEXT NOT NULL,author TEXT NOT NULL,meta TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS family_lookup ON family_records(space,day);
        CREATE UNIQUE INDEX IF NOT EXISTS family_one_answer ON family_records(space,day,json_extract(meta,'$.source'))
            WHERE kind='dailyAnswer';
        CREATE TABLE IF NOT EXISTS family_revisions(id INTEGER PRIMARY KEY,space INTEGER NOT NULL,
            record_id INTEGER NOT NULL,previous TEXT NOT NULL,changed_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS care_attempts(key TEXT PRIMARY KEY,count INTEGER NOT NULL,expires INTEGER NOT NULL);
        ''')
def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()
def password_key(password, salt):
    return hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1, dklen=32).hex()
def session(c, request, required=True):
    token = request.cookies.get(COOKIE, '')
    row = c.execute('''SELECT u.id,u.login,u.name,u.role,s.tag FROM care_users u JOIN care_sessions s
        ON s.user_id=u.id WHERE s.token=? AND s.expires>?''', (digest(token), time.time())).fetchone()
    if row and required and request.headers.get('x-care-session')!=row['tag']:
        raise HTTPException(401,'계정이 변경되었어요. 화면을 다시 열어 주세요.')
    if not row and required:
        raise HTTPException(401, '로그인이 필요해요. 다시 로그인해 주세요.')
    return row
def space_for(c, user, required=True):
    if user['role'] == 'guardian':
        row = c.execute('SELECT s.* FROM care_spaces s JOIN care_links l ON l.space=s.id WHERE l.user_id=?',
                        (user['id'],)).fetchone()
    else:
        row = c.execute('SELECT * FROM care_spaces WHERE owner=?', (user['id'],)).fetchone()
    if not row and required:
        raise HTTPException(403, '연결된 가족이 없어요. 가족 초대를 확인해 주세요.')
    return row
def issue(c, request, response, uid):
    token = secrets.token_urlsafe(36)
    ttl = 60*60*12
    c.execute('DELETE FROM care_sessions WHERE expires<=? OR token=?',
              (time.time(), digest(request.cookies.get(COOKIE, ''))))
    c.execute('INSERT INTO care_sessions VALUES(?,?,?,?)',
              (digest(token), uid, int(time.time())+ttl, secrets.token_hex(16)))
    secure = (request.url.scheme == 'https' or request.headers.get('x-forwarded-proto') == 'https'
              or os.getenv('CARE_HTTPS_ONLY') == '1')
    response.set_cookie(COOKIE, token, max_age=ttl, httponly=True, secure=secure, samesite='lax', path='/')
def throttle(request, category, maximum, window=600):
    key = digest(category + ':' + (request.client.host if request.client else 'local'))
    with transaction(True) as c:
        now = int(time.time())
        c.execute('DELETE FROM care_attempts WHERE expires<=?', (now,))
        row = c.execute('SELECT count FROM care_attempts WHERE key=?', (key,)).fetchone()
        if row and row[0]>=maximum:
            raise HTTPException(429, '여러 번 시도했어요. 잠시 후 다시 시도해 주세요.')
        c.execute('INSERT INTO care_attempts VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1',
                  (key, now+window))
def new_space(c, uid, name, demo=False):
    cfg = dict(name=name,relation='어르신',caregiver='보호자',consent=False,questions=['숨참','발목 붓기'],
               shared=[],remind=True,diagnosis='',contact='',heartFailureMode='off',conditionCheckedOn='')
    rows = []
    if demo:
        # Only code-defined synthetic examples: never copy the previous installation's user's records.
        sample = sqlite3.connect(':memory:')
        try:
            sample.execute('CREATE TABLE care_config(key TEXT PRIMARY KEY,value TEXT)')
            sample.execute('CREATE TABLE care_records(id INTEGER PRIMARY KEY,kind,day,time,title,value,detail,author,meta)')
            seed(sample)
            migrate_questions(sample)
            cfg = json.loads(sample.execute('SELECT value FROM care_config').fetchone()[0])
            rows = sample.execute('SELECT * FROM care_records ORDER BY id').fetchall()
        finally:
            sample.close()
    sid = c.execute('INSERT INTO care_spaces(owner,config) VALUES(?,?)', (uid,json.dumps(cfg))).lastrowid
    ids = {}
    for old,kind,day,t,title,value,detail,author,meta in rows:
        m = json.loads(meta)
        if 'rx' in m:
            m['rx'] = str(ids[int(m['rx'])])
        ids[old] = c.execute('''INSERT INTO family_records(space,kind,day,time,title,value,detail,author,meta)
            VALUES(?,?,?,?,?,?,?,?,?)''', (sid,kind,day,t,title,value,detail,author,json.dumps(m))).lastrowid
    return sid
