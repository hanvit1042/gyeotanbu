import type { ReactNode } from 'react'
import { CareArt } from '../components/CareArt'
import Icon from '../components/Icon'
import type { CareProps } from '../lib/care'
export type TreatmentProps = CareProps & { elder?: boolean;owner?:boolean }
export function TreatmentIntro({ kind, label, title, description, action }: { kind: 'meds' | 'appointment'; label: string; title: string; description: string; action?: ReactNode }) {
  return <header className={`tr-intro tr-intro--${kind}`}>
    <div className="tr-intro-copy"><p className="tr-eyebrow"><Icon name={kind === 'meds' ? 'pill' : 'calendar'} size={15}/>{label}</p>
      <h1>{title}</h1><p className="tr-description">{description}</p></div>
    <div className="tr-intro-art" aria-hidden="true"><CareArt kind={kind}/></div>
    {action && <div className="tr-intro-action">{action}</div>}
  </header>
}
export function TreatmentEmpty({ icon, title, detail }: { icon: string; title: string; detail: string }) {
  return <div className="tr-empty"><span className="tr-icon"><Icon name={icon} size={22}/></span><strong>{title}</strong><p>{detail}</p></div>
}
export function DialogButtons({ busy, cancel, saveText = '저장하기', danger = false }: { busy: boolean; cancel: () => void; saveText?: string; danger?: boolean }) {
  return <div className="dialog-actions tr-dialog-actions"><button type="button" className="secondary-btn" disabled={busy} onClick={cancel}>취소</button>
    <button type="submit" className={danger ? 'tr-danger' : 'primary-btn'} disabled={busy}>{busy ? '처리 중…' : saveText}</button></div>
}
export function sampleMeta(sample: boolean) { return { source: sample ? 'sample' : 'actual' } }
export const validTime = (time: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)
