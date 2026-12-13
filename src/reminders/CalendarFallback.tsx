import {useState} from 'react'
import Icon from '../components/Icon'
import {timeLabel} from '../lib/care'
import {calendarReminder} from './calendarReminder'

export function CalendarFallback({time}: {time: string}) {
  const [message, setMessage] = useState('')
  function download() {
    try {
      const content = calendarReminder(time)
      const file = URL.createObjectURL(new Blob([content], {type:'text/calendar;charset=utf-8'}))
      const a = document.createElement('a')
      a.href = file
      a.download = '곁안부-매일-기록확인.ics'
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.setTimeout(() => URL.revokeObjectURL(file), 60000)
      setMessage('일정 파일을 열어 개인 달력에 추가하고, 반복과 알림 시각을 확인해 주세요. 파일을 받는 것만으로는 알림이 켜지지 않아요.')
    } catch { setMessage('파일을 만들지 못했어요. 휴대폰 시계 앱에서 매일 반복 알람을 직접 설정할 수 있어요.') }
  }
  return <details className="rem-calendar"><summary><Icon name="calendar" size={19}/>
    앱을 닫아도 알림을 받고 싶다면</summary>
    <div><h3>휴대폰 달력에 따로 추가하기</h3>
      <p>이 앱은 잠금화면 푸시를 보내지 않아요. 대신 매일 {timeLabel(time)}에 ‘복약 기록을 확인해 주세요’라는 일정을 개인 달력에 넣을 수 있어요. 약명과 이름은 넣지 않아요.</p>
      <p><b>달력과 곁안부는 연결되지 않아요.</b> 이미 답해도 달력 알림은 울릴 수 있어요. 변경·해제는 달력에서도 따로 해 주세요.</p>
      <button type="button" className="secondary-btn" onClick={download}>
        <Icon name="calendar" size={17}/>반복 일정 파일 받기
      </button>
      <p className="rem-calendar-help">달력 앱이 일정 파일을 지원해야 해요. 소리와 잠금화면 표시는 휴대폰의 달력 알림 설정을 따라요.</p>
      {message && <p role="status">{message}</p>}
    </div>
  </details>
}
