import Icon from '../components/Icon'
import {ReminderBell} from './ReminderBell'
import './reminderEntry.css'

type Props = {open:()=>void;preview?:boolean;busy?:boolean;compact?:boolean}
export function ReminderEntry({open,preview=false,busy=false,compact=false}:Props) {
  return <section className={'rem-entry'+(compact?' is-compact':'')} aria-label="하루 한 번 복약 확인 알림">
    <ReminderBell/>
    <div className="rem-entry-copy"><p><span className="rem-entry-line"/>매일의 돌봄 <span>앱 안 알림</span></p>
      <h2>{compact?'이 휴대폰의 복약 알림':'복약 확인, 하루 한 번'}</h2>
      <small>{compact?'약봉투 하나와 알림 받을 시각을 정해요.':'정한 시각에 앱을 열면, 아직 답하지 않은 약봉투만 알려드려요.'}</small>
    </div>
    <button type="button" disabled={busy} onClick={open}>{preview?'알림 체험하기':'알림 설정하기'}
      <Icon name="arrow" size={16}/></button>
  </section>
}
