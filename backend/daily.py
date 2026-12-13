import json
import sqlite3
from fastapi import HTTPException


def migrate_questions(conn):
    # Preserve observations and consent. Never derive a diagnosis from free text.
    cfg = json.loads(conn.execute("SELECT value FROM care_config WHERE key='family'").fetchone()[0])
    if 'heartFailureMode' not in cfg:
        default_demo = cfg.get('diagnosis') == 'AL 아밀로이드증 · 심부전'
        cfg['heartFailureMode'] = 'example' if default_demo else 'off'
        cfg['conditionCheckedOn'] = ''
        if 'checkin' in cfg['shared']:
            cfg['shared'].append('dailyAnswer')
        conn.execute("UPDATE care_config SET value=? WHERE key='family'", (json.dumps(cfg, ensure_ascii=False),))
    conn.execute('''CREATE UNIQUE INDEX IF NOT EXISTS one_daily_answer_per_source
        ON care_records(day,json_extract(meta,'$.source')) WHERE kind='dailyAnswer' ''')


def visible_record(cfg, row):
    if not cfg['consent'] or row['kind'] not in cfg['shared']:
        return False
    if row['kind'] != 'dailyAnswer':
        return True
    meta = row['meta'] if isinstance(row['meta'], dict) else json.loads(row['meta'])
    return 'checkin' in cfg['shared'] and (meta.get('basis') != 'drug' or 'prescription' in cfg['shared'])


def validate_answer(row):
    if (row.value not in ('네', '아니요', '잘 모르겠어요', '미응답')
            or row.meta.get('source') not in ('actual', 'sample')
            or row.meta.get('basis') not in ('condition', 'drug')
            or not row.meta.get('ruleId') or not row.meta.get('reason') or not row.meta.get('sourceLabel')):
        raise HTTPException(422, '질문과 선택한 답을 다시 확인해 주세요.')


def insert_record(conn, fields):
    try:
        return conn.execute('''INSERT INTO care_records(kind,day,time,title,value,detail,author,meta)
            VALUES(?,?,?,?,?,?,?,?)''', fields)
    except sqlite3.IntegrityError:
        if fields[0] == 'dailyAnswer':
            raise HTTPException(409, '이미 오늘의 답변이 있어요. 새로 불러온 뒤 응답 수정을 선택해 주세요.')
        raise
