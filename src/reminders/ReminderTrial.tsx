import { useState } from 'react'
import Icon from '../components/Icon'
import { timeLabel } from '../lib/care'

export const trialChoices = [
  { value: '먹었어요', icon: 'check', tone: 'taken' },
  { value: '안 먹었어요', icon: 'close', tone: 'missed' },
  { value: '기억 안 나요', icon: 'info', tone: 'uncertain' },
] as const
export type TrialChoice = typeof trialChoices[number]['value']

/**
 * In-app trial only. Nothing here is sent to the server, nothing is stored,
 * and no dose record is created or changed.
 */
export function ReminderTrial({ time, zone, rxTitle }: { time: string; zone: string; rxTitle: string }) {
  const [opened, setOpened] = useState(false)
  const [picked, setPicked] = useState<TrialChoice>()
  const [round, setRound] = useState(0)
  const restart = () => { setOpened(false); setPicked(undefined); setRound(n => n + 1) }
  return <section className="rm-trial" aria-labelledby="rm-trial-title">
    <header className="rm-trial-head">
      <span className="rm-trial-icon"><Icon name="bell" size={20}/></span>
      <div><h2 id="rm-trial-title">앱 안 시험 알림</h2><p>실제 기록을 바꾸지 않는 시뮬레이션이에요.</p></div>
      <span className="rm-trial-badge">시험</span>
    </header>
    <p className="rm-trial-desc">알림이 뜨면 어떤 화면이 보이는지 미리 확인해요. 시험에서는 복약 기록을 저장하지 않아요.</p>
    <div className="rm-lock" role="group" aria-label="알림에 표시되는 내용 미리보기">
      <div className="rm-lock-top"><span className="rm-lock-app"><Icon name="bell" size={14}/>곁안부</span><span className="rm-lock-time">{timeLabel(time)}</span></div>
      <p className="rm-lock-title">복약 기록을 확인해 주세요</p>
      <p className="rm-lock-meta">이름·약명·질환은 표시하지 않아요 · {zone}</p>
    </div>
    {!opened ? <div className="rm-trial-start">
      <p className="rm-trial-hint">버튼을 누르면 시험용 알림 화면이 열려요. 실제 알림은 꺼져 있어도 시험은 해 볼 수 있어요.</p>
      <button type="button" className="rm-primary" onClick={() => setOpened(true)}><Icon name="bell" size={19}/>시험 알림 열기</button>
    </div> : <div className="rm-trial-open">
      {rxTitle && <p className="rm-trial-target">시험 대상 · {rxTitle}<span>시험에서만 보이는 정보예요.</span></p>}
      <div className="rm-choices" role="group" aria-label="시험 응답 선택">
        {trialChoices.map(choice => <button key={`${round}-${choice.value}`} type="button" className={`rm-choice is-${choice.tone}`}
          aria-pressed={picked === choice.value} disabled={picked !== undefined}
          onClick={() => setPicked(choice.value)}>
          <span className="rm-choice-icon"><Icon name={choice.icon} size={24}/></span>{choice.value}
        </button>)}
      </div>
      {picked ? <div className="rm-trial-done" role="status">
        <span className="rm-trial-done-icon"><Icon name="check" size={20}/></span>
        <div><strong>시험 완료 · 실제 기록은 바뀌지 않아요</strong>
          <p>‘{picked}’는 시험 화면에서만 쓰였어요. 복약 기록도, 알림 설정도 바뀌지 않았어요.</p></div>
      </div> : <p className="rm-trial-hint">큰 버튼 중 하나를 눌러 보세요. 실제 기록은 바뀌지 않아요.</p>}
      <div className="rm-trial-actions">
        <button type="button" className="rm-secondary" onClick={restart}>다시 시험해 보기</button>
      </div>
    </div>}
  </section>
}
