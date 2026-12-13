import { useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { draft, today, type CareProps } from '../lib/care'
import { currentTime, metrics, Notice, observedDayError, PageHeading } from './common'
type FieldErrors = { value?: string; day?: string; time?: string; detail?: string }
const inputLimits = { '체중': 600, '수축기 혈압': 400, '수분 섭취량': 15000 }
export function MeasurePage({ save, navigate, notify, elder=false }: CareProps & { elder?:boolean }) {
  const [metricIndex, setMetricIndex] = useState(0)
  const [value, setValue] = useState('')
  const [day, setDay] = useState(today)
  const [time, setTime] = useState(currentTime)
  const [author, setAuthor] = useState(elder ? '어르신 직접 입력' : '보호자 대리 기록')
  const [detail, setDetail] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [failure, setFailure] = useState('')
  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)
  const metric = metrics[metricIndex]
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = event.currentTarget
    const number = value.trim().replace(',', '.')
    const errors: FieldErrors = {}
    if (!number) errors.value = `${metric.title} 값을 입력해 주세요.`
    else if (metric.title === '수축기 혈압' ? !/^\d+$/.test(number) : !/^\d+(?:\.\d{1,2})?$/.test(number)) {
      errors.value = metric.title === '수축기 혈압' ? '정수로 입력해 주세요. 예: 120' : '숫자로, 소수 둘째 자리까지만 입력해 주세요.'
    } else if (!Number.isFinite(Number(number)) || (Number(number) === 0 && metric.title !== '수분 섭취량')) {
      errors.value = metric.title === '수분 섭취량' ? '0 이상인 숫자를 입력해 주세요.' : '0보다 큰 숫자를 입력해 주세요.'
    } else if (Number(number) > inputLimits[metric.title]) {
      errors.value = `단위를 확인해 주세요. 입력 가능한 최댓값은 ${inputLimits[metric.title].toLocaleString('ko-KR')} ${metric.unit}예요.`
    }
    const dayError = observedDayError(day)
    if (dayError) errors.day = dayError
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) errors.time = '측정한 시각을 선택해 주세요.'
    else if (day === today() && time > currentTime()) errors.time = '아직 지나지 않은 시각은 기록할 수 없어요.'
    if (detail.trim().length > 300) errors.detail = '메모는 300자 이내로 적어 주세요.'
    setErrors(errors)
    setFailure('')
    setSuccess('')
    const firstError = Object.keys(errors)[0]
    if (firstError) { (form.elements.namedItem(firstError) as HTMLElement | null)?.focus(); return }
    setSaving(true)
    try {
      await save(draft('measurement', { title: metric.title, value: String(Number(number)), day, time,
        detail: detail.trim(), author, meta: { unit: metric.unit, source: 'actual' } }))
      const message = `${metric.title} ${Number(number)} ${metric.unit} 기록을 저장했어요.`
      setSuccess(message)
      notify(message)
      setValue('')
      setDetail('')
    } catch {
      setFailure('측정 기록을 저장하지 못했어요. 입력은 그대로 있으니 다시 시도해 주세요.')
    } finally { setSaving(false) }
  }
  return <section className="records-page records-measure">
    <PageHeading label="건강 관리" title="측정 기록" description="실제로 잰 값만 기록해 두면 진료 때 변화의 흐름을 설명하기 쉬워요."
      action={<button type="button" className="records-button" onClick={() => navigate(elder ? 'elder' : 'history')}><Icon name="clipboard" size={17} /> {elder ? '어르신 홈으로' : '건강 기록 보기'}</button>} />
    <form noValidate onSubmit={onSubmit} className="records-card records-form">
      <fieldset disabled={saving}>
        <legend>무엇을 측정했나요?</legend>
        <div className="records-metric-options">
          {metrics.map((item, index) => <label key={item.title} className={`records-option${index === metricIndex ? ' is-selected' : ''}`}>
            <input type="radio" name="metric" checked={index === metricIndex} onChange={() => {
              setMetricIndex(index); setValue(''); setErrors(previous => ({ ...previous, value: undefined })); setSuccess('')
            }} />
            <span className="records-icon is-violet"><Icon name={item.icon} size={20} /></span>
            <span><strong>{item.title}</strong><small>{item.unit}</small></span>
          </label>)}
        </div>
        <p className="records-form-hint">{metric.description}</p>
        <div className="records-fields">
          <label className="records-field">{metric.title} 값 <span className="records-required">필수</span>
            <span className="records-input-unit"><input name="value" inputMode={metric.title === '수축기 혈압' ? 'numeric' : 'decimal'} placeholder={metric.placeholder} value={value} maxLength={12} onChange={event => setValue(event.target.value)} required aria-invalid={Boolean(errors.value) || undefined} aria-describedby={errors.value ? 'records-value-error' : undefined} /><span aria-hidden="true">{metric.unit}</span></span>
            {errors.value && <span className="records-error" id="records-value-error">{errors.value}</span>}
          </label>
          <label className="records-field">기록한 사람<select value={author} onChange={event => setAuthor(event.target.value)}><option>보호자 대리 기록</option><option>어르신 직접 입력</option></select></label>
          <label className="records-field">측정 날짜 <span className="records-required">필수</span><input name="day" type="date" max={today()} value={day} onChange={event => { setDay(event.target.value); setTime(event.target.value === today() ? currentTime() : '') }} required aria-invalid={Boolean(errors.day) || undefined} aria-describedby={errors.day ? 'records-measure-day-error' : undefined} />
            {errors.day && <span className="records-error" id="records-measure-day-error">{errors.day}</span>}
          </label>
          <label className="records-field">측정 시간 <span className="records-required">필수</span><input name="time" type="time" value={time} onChange={event => setTime(event.target.value)} required aria-invalid={Boolean(errors.time) || undefined} aria-describedby={errors.time ? 'records-measure-time-error' : undefined} />
            {errors.time && <span className="records-error" id="records-measure-time-error">{errors.time}</span>}
          </label>
          <label className="records-field records-wide">메모 <span className="records-optional">선택</span><textarea name="detail" rows={3} maxLength={300} placeholder="예: 아침 식사 전에 재었어요." value={detail} onChange={event => setDetail(event.target.value)} aria-invalid={Boolean(errors.detail) || undefined} aria-describedby={errors.detail ? 'records-measure-detail-error' : undefined} />
            {errors.detail && <span className="records-error" id="records-measure-detail-error">{errors.detail}</span>}
          </label>
        </div>
      </fieldset>
      {failure && <p role="alert" className="records-error is-box">{failure}</p>}
      {success && <p role="status" className="records-success"><Icon name="check" size={16} /> {success}</p>}
      <div className="records-form-actions"><button disabled={saving} type="submit" className="records-button is-primary"><Icon name="save" size={17} /> {saving ? '저장 중…' : '측정 기록 저장'}</button></div>
    </form>
    <Notice>측정하지 않은 날에는 값을 채우지 않아도 돼요. 이 기록은 수치를 해석하거나 진단하지 않아요.</Notice>
  </section>
}
