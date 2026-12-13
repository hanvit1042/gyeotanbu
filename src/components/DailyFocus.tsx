import { useState } from 'react'
import type { CareProps } from '../lib/care'
import { today } from '../lib/care'
import { useFamily } from '../lib/family'
import { chooseQuestion } from '../lib/dailyQuestion'
import { Modal } from './Modal'
import Icon from './Icon'
import '../styles/dailyFocus.css'
export function DailyFocus({ entries, navigate }: Pick<CareProps, 'entries' | 'navigate'>) {
  const family = useFamily()
  const shared = family.consent && family.shared.includes('dailyAnswer')
  const q = shared ? chooseQuestion(entries, family, today()) : null
  const answer = q && entries.find(r => r.kind === 'dailyAnswer' && r.day === today()
    && (r.meta.source === 'sample') === q.example && r.meta.ruleId === q.id)
  const basis = q?.basis === 'drug' ? '처방약 기반' : '질환 기반'
  const [why, setWhy] = useState(false)
  return <section className="daily-focus" aria-labelledby="focus-title">
    <div className="focus-heading">
      <span className="focus-symbol"><Icon name="clipboard" size={19}/></span>
      <h2 id="focus-title">오늘의 질문</h2>
      {q && <span className="focus-basis">{q.example ? '예시 · ' : ''}{basis}</span>}
    </div>
    <h3>{!shared ? '생활 질문 공유가 꺼져 있어요' : q?.text || '질문을 고를 근거가 아직 없어요'}</h3>
    <p>{!shared ? '가족 설정에서 공유 범위를 확인해 주세요.' : answer ?
      `오늘의 ${q?.example ? '예시 ' : ''}기록 · ${answer.value === '미응답' ? '건너뜀 (미응답)' : answer.value}` :
      q ? '안부와 별개로, 평소와 달랐던 점 한 가지를 물어요.' : '진료팀에서 확인한 질환이나 대조한 처방약을 등록해 주세요.'}</p>
    <div className="focus-actions">
      <button className="focus-open" onClick={() => navigate(shared && q ? 'daily' : 'settings')}>
        {q ? answer ? '응답 보기' : '질문 열기' : '가족 설정 보기'}<Icon name="arrow" size={14}/>
      </button>
      {q && <button className="focus-why" onClick={() => setWhy(true)}>
        <Icon name="info" size={14}/>왜 물었나요?</button>}
    </div>
    {why && q && <Modal title="왜 물었나요?" close={() => setWhy(false)}>
      <div className="focus-evidence">
        <span className="focus-basis">{q.example ? '체험 예시 · ' : ''}{basis}</span>
        <h3>{q.text}</h3><p>{q.reason}</p>
        <dl><dt>질문 근거</dt><dd>{q.source}</dd>
          <dt>질문 규칙</dt><dd>{q.id}</dd>
          {q.checkedAt && <><dt>확인일</dt><dd>{q.checkedAt}</dd></>}</dl>
        {q.sourceUrl.startsWith('https://') && <a href={q.sourceUrl} target="_blank" rel="noreferrer">
          허가자료 확인 <Icon name="external" size={13}/></a>}
        <p className="focus-footnote">{q.example ? '시연용 질문이에요. 실제 진료 기록과 따로 저장해요.' :
          '관찰한 변화를 기록하는 질문이에요. 질환이나 약의 부작용을 판정하지 않아요.'}</p>
      </div><div className="dialog-actions">
        {family.shared.includes('prescription')&&<button className="secondary-btn" onClick={()=>navigate('meds')}>
          처방약 대조하기</button>}
        <button className="primary-btn" onClick={() => setWhy(false)}>확인</button></div>
    </Modal>}
  </section>
}
