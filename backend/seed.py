from datetime import date, timedelta
import json
def seed(conn):
    if conn.execute('SELECT count(*) FROM care_config').fetchone()[0]:
        return
    conn.execute('INSERT INTO care_config VALUES(?,?)', ('family',json.dumps({
        'name':'김정자','relation':'어머니','caregiver':'김지은','consent':True,
        'questions':['숨참','발목 붓기','어지러움'],'remind':True,
        'shared':['checkin','measurement','dose','prescription','appointment','note','question','rxchange'],
        'contact':'','diagnosis':'AL 아밀로이드증 · 심부전'},ensure_ascii=False)))
    day=date.today()
    def add(kind,title,value='',detail='',offset=0,time='08:30',author='어머니',meta=None):
        cur=conn.execute('INSERT INTO care_records(kind,day,time,title,value,detail,author,meta) VALUES(?,?,?,?,?,?,?,?)',
            (kind,(day+timedelta(days=offset)).isoformat(),time,title,value,detail,author,json.dumps({'source':'sample',**(meta or {})},ensure_ascii=False)))
        return str(cur.lastrowid)
    weights=['56.4','56.3','56.5','56.4','56.3','56.4','56.2']
    for i in range(7):
        add('measurement','체중',weights[i],offset=i-6,time='07:40',meta={'unit':'kg'})
        add('measurement','수축기 혈압',str([121,124,119,123,120,122,118][i]),offset=i-6,time='07:45',meta={'unit':'mmHg'})
        add('checkin','오늘의 안부','불편해요' if i==3 else '평소와 같아요','발목 붓기' if i==3 else '',offset=i-6)
    for period,hosp in [('아침','심장내과'),('점심','혈액내과'),('저녁','심장내과')]:
        n=add('prescription',period+' 약봉투',period,hosp,offset=-12,author='보호자',
              meta={'active':'true','drug':'처방전 확인 약봉투','dose':'1봉','hospital':hosp})
        if period!='저녁':
            add('dose',period+' 약봉투','먹었어요',hosp,time='08:40' if period=='아침' else '12:30',meta={'rx':n})
    add('appointment','심장내과','최근 체중과 안부 기록 챙기기','가족 진료병원',offset=3,time='10:30',author='보호자')
    add('appointment','혈액내과','지난 진료 이후의 변화 확인','가족 진료병원',offset=11,time='14:00',author='보호자')
    add('note','통화했어요','','아침에 통화했어요. 식사도 잘 하시고 목소리가 밝으셨어요.',time='09:10',author='김지은')
    add('note','진료 준비','','다음 진료 때 발목 붓기에 대해 여쭤보기로 했어요.',offset=-1,time='18:20',author='김민수')
    add('question','발목이 붓는 날에는 어떤 내용을 더 기록하면 좋을까요?',author='김지은')
