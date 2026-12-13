import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Modal } from '../components/Modal'
import Icon from '../components/Icon'
import { accountRequest } from '../lib/account'
import { MemberPanel } from './MemberPanel'
import './accountDialogs.css'
export type AccountMode = 'login' | 'register' | 'join' | 'members'
export type AccountRole = 'elder' | 'guardian'
type Issue = { name: string; text: string }
const usernamePattern = /^[A-Za-z0-9_]{4,32}$/
const titles: Record<AccountMode, string> = {
  login: '로그인',
  register: '계정 만들기',
  join: '초대 코드로 참여',
  members: '가족 구성원 관리',
}
export const usernameIssue = (value: string) => {
  const login = value.trim()
  if (!login) return '아이디를 입력해 주세요.'
  if (!usernamePattern.test(login)) return '아이디는 영문·숫자·밑줄(_)로 4~32자까지 쓸 수 있어요.'
  return ''
}
export const passwordIssue = (value: string) => {
  if (!value) return '비밀번호를 입력해 주세요.'
  if (value.length < 10) return '비밀번호는 10자 이상으로 정해 주세요.'
  if (value.length > 128) return '비밀번호는 128자까지 입력할 수 있어요.'
  return ''
}
export const loginPasswordIssue = (value: string) => {
  if (!value) return '비밀번호를 입력해 주세요.'
  if (value.length > 128) return '비밀번호를 다시 확인해 주세요.'
  return ''
}
export const nameIssue = (value: string) => {
  const name = value.trim()
  if (!name) return '이름을 입력해 주세요.'
  if (name.length > 30) return '이름은 30자까지 입력할 수 있어요.'
  return ''
}
export const codeIssue = (value: string) => {
  const code = value.trim()
  if (!code) return '초대 코드를 입력해 주세요.'
  if (code.length > 64) return '초대 코드를 다시 확인해 주세요.'
  return ''
}
const reason = (error: unknown) =>
  error instanceof Error && error.message.trim() ? error.message.trim() : '연결하지 못했어요. 잠시 후 다시 시도해 주세요.'
const fieldProps = (issue: Issue | undefined, name: string, errId: string) => ({
  name,
  'aria-invalid': issue?.name === name || undefined,
  'aria-describedby': issue?.name === name ? errId : undefined,
})
function FieldError({ issue, name, errId }: { issue?: Issue; name: string; errId: string }) {
  if (issue?.name !== name) return null
  return <small className="acct-field-error" id={errId} role="alert">{issue.text}</small>
}
function FormError({ text }: { text: string }) {
  if (!text) return null
  return <p className="acct-error" role="alert"><Icon name="info" size={16}/><span>{text}</span></p>
}
function SubmitRow({ busy, text, busyText, hint }: { busy: boolean; text: string; busyText: string; hint?: string }) {
  return <div className="acct-submit">
    <button type="submit" className="primary-btn" disabled={busy}>{busy ? busyText : text}</button>
    {hint && <p className="acct-hint">{hint}</p>}
  </div>
}
function LoginForm({ changed, onRegister }: { changed: () => void; onRegister: () => void }) {
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [issue, setIssue] = useState<Issue>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const errId = useId()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    const id = login.trim()
    const loginProblem = usernameIssue(id)
    const passwordProblem = loginPasswordIssue(password)
    if (loginProblem || passwordProblem) {
      const next = loginProblem ? { name: 'login', text: loginProblem } : { name: 'password', text: passwordProblem }
      setIssue(next); setError('')
      const control = event.currentTarget.elements.namedItem(next.name)
      if (control instanceof HTMLElement) control.focus()
      return
    }
    lock.current = true; setBusy(true); setIssue(undefined); setError('')
    try {
      await accountRequest('auth/login', 'POST', { login: id, password })
      changed()
    } catch (failure) {
      setError(reason(failure))
    } finally {
      lock.current = false; setBusy(false)
    }
  }
  return <form className="acct-form" onSubmit={submit} noValidate>
    <label>아이디
      <input {...fieldProps(issue, 'login', errId)} autoFocus autoComplete="username" value={login} maxLength={32}
        placeholder="영문·숫자·밑줄 4~32자" onChange={event => { setLogin(event.target.value); setError('') }}/>
    </label>
    <FieldError issue={issue} name="login" errId={errId}/>
    <label>비밀번호
      <input {...fieldProps(issue, 'password', errId)} type="password" autoComplete="current-password" value={password} maxLength={128}
        onChange={event => { setPassword(event.target.value); setError('') }}/>
    </label>
    <FieldError issue={issue} name="password" errId={errId}/>
    <FormError text={error}/>
    <SubmitRow busy={busy} text="로그인" busyText="확인하고 있어요…" hint="로그인하면 이 브라우저에 안전한 쿠키로 기억해요."/>
    <p className="acct-switch-line">아직 계정이 없나요?
      <button type="button" onClick={onRegister}>계정 만들기</button></p>
  </form>
}
function RegisterForm({ changed, onLogin }: { changed: () => void; onLogin: () => void }) {
  const [name, setName] = useState('')
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<AccountRole>('elder')
  const [needsCode, setNeedsCode] = useState(false)
  const [code, setCode] = useState('')
  useEffect(() => { accountRequest('auth/me').then(me => setNeedsCode(Boolean(me.needsSignupCode))).catch(() => {}) }, [])
  const [issue, setIssue] = useState<Issue>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const errId = useId()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    const id = login.trim()
    const problem = nameIssue(name) || usernameIssue(id) || passwordIssue(password)
    if (problem) {
      const next = nameIssue(name) ? { name: 'name', text: nameIssue(name) }
        : usernameIssue(id) ? { name: 'login', text: usernameIssue(id) }
        : { name: 'password', text: passwordIssue(password) }
      setIssue(next); setError('')
      const control = event.currentTarget.elements.namedItem(next.name)
      if (control instanceof HTMLElement) control.focus()
      return
    }
    lock.current = true; setBusy(true); setIssue(undefined); setError('')
    try {
      await accountRequest('auth/register', 'POST', { login: id, password, name: name.trim(), role, code: code.trim() })
      changed()
    } catch (failure) {
      setError(reason(failure))
    } finally {
      lock.current = false; setBusy(false)
    }
  }
  return <form className="acct-form" onSubmit={submit} noValidate>
    <label>이름
      <input {...fieldProps(issue, 'name', errId)} autoFocus autoComplete="name" value={name} maxLength={30}
        placeholder="가족이 알아볼 이름" onChange={event => { setName(event.target.value); setError('') }}/>
    </label>
    <FieldError issue={issue} name="name" errId={errId}/>
    <label>아이디
      <input {...fieldProps(issue, 'login', errId)} autoComplete="username" value={login} maxLength={32}
        placeholder="영문·숫자·밑줄 4~32자" onChange={event => { setLogin(event.target.value); setError('') }}/>
    </label>
    <FieldError issue={issue} name="login" errId={errId}/>
    <label>비밀번호
      <input {...fieldProps(issue, 'password', errId)} type="password" autoComplete="new-password" value={password} maxLength={128}
        placeholder="10자 이상" onChange={event => { setPassword(event.target.value); setError('') }}/>
    </label>
    <FieldError issue={issue} name="password" errId={errId}/>
    {needsCode && <label>가입코드
      <input name="signupCode" autoComplete="off" value={code} maxLength={64} placeholder="가족 대표에게 받은 코드"
        onChange={event => { setCode(event.target.value); setError('') }}/>
    </label>}
    <fieldset className="acct-roles">
      <legend>이 계정은 누구인가요?</legend>
      <div>
        <label className={role === 'elder' ? 'acct-role is-chosen' : 'acct-role'}>
          <input type="radio" name="role" value="elder" checked={role === 'elder'} onChange={() => setRole('elder')}/>
          <span><Icon name="heart" size={17}/><strong>어르신</strong><small>내 기록을 직접 남기고, 가족을 초대해요.</small></span>
        </label>
        <label className={role === 'guardian' ? 'acct-role is-chosen' : 'acct-role'}>
          <input type="radio" name="role" value="guardian" checked={role === 'guardian'} onChange={() => setRole('guardian')}/>
          <span><Icon name="users" size={17}/><strong>보호자</strong><small>초대받은 코드로 들어와 함께 살펴봐요.</small></span>
        </label>
      </div>
    </fieldset>
    <p className="acct-hint">어르신 계정에서 초대 코드를 만들면 보호자가 우리 가족 기록에 들어올 수 있어요.</p>
    <FormError text={error}/>
    <SubmitRow busy={busy} text="계정 만들기" busyText="만들고 있어요…"/>
    <p className="acct-switch-line">이미 계정이 있나요?
      <button type="button" onClick={onLogin}>로그인</button></p>
  </form>
}
function JoinForm({ changed, onLogin }: { changed: () => void; onLogin: () => void }) {
  const [code, setCode] = useState('')
  const [issue, setIssue] = useState<Issue>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const errId = useId()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    const value = code.trim()
    const problem = codeIssue(value)
    if (problem) {
      setIssue({ name: 'code', text: problem }); setError('')
      const control = event.currentTarget.elements.namedItem('code')
      if (control instanceof HTMLElement) control.focus()
      return
    }
    lock.current = true; setBusy(true); setIssue(undefined); setError('')
    try {
      await accountRequest('auth/join', 'POST', { code: value })
      changed()
    } catch (failure) {
      setError(reason(failure))
    } finally {
      lock.current = false; setBusy(false)
    }
  }
  return <form className="acct-form" onSubmit={submit} noValidate>
    <label>초대 코드
      <input {...fieldProps(issue, 'code', errId)} autoFocus autoComplete="one-time-code" value={code} maxLength={64}
        placeholder="어르신에게 받은 코드" onChange={event => { setCode(event.target.value); setError('') }}/>
    </label>
    <FieldError issue={issue} name="code" errId={errId}/>
    <p className="acct-hint">초대 코드는 한 번만 쓸 수 있고 24시간이 지나면 만료돼요. 초대받은 아이디로 로그인한 보호자만 참여할 수 있어요.</p>
    <FormError text={error}/>
    <SubmitRow busy={busy} text="우리 가족에 참여" busyText="참여하고 있어요…"/>
    <p className="acct-switch-line">계정이 없다면 먼저 보호자 계정을 만들고 초대 코드를 받아 주세요.
      <button type="button" onClick={onLogin}>로그인</button></p>
  </form>
}
export function AccountDialogs({ mode, close, changed }: { mode: AccountMode; close: () => void; changed: () => void }) {
  const [view, setView] = useState<AccountMode>(mode)
  const go = (next: AccountMode) => setView(next)
  return <Modal title={titles[view]} close={close}>
    <div className="acct-body">
      {view === 'members' ? <MemberPanel onSwitch={go}/> : <>
        <div className="acct-hero">
          <span className="acct-hero-icon"><Icon name={view === 'register' ? 'users' : view === 'join' ? 'spark' : 'shield'} size={21}/></span>
          <p>{view === 'login' ? '우리 가족 기록은 계정마다 따로 보관돼요.'
            : view === 'register' ? '가족이 알아볼 이름과 아이디, 비밀번호를 정해 주세요. 휴대폰 번호는 받지 않아요.'
            : '어르신 계정에서 만든 초대 코드로 우리 가족 공간에 들어와요.'}</p>
        </div>
        {(view === 'login' || view === 'register') && <div className="acct-switch" role="group" aria-label="로그인 또는 계정 만들기">
          <button type="button" aria-pressed={view === 'login'} onClick={() => go('login')}>로그인</button>
          <button type="button" aria-pressed={view === 'register'} onClick={() => go('register')}>계정 만들기</button>
        </div>}
        {view === 'login' ? <LoginForm changed={changed} onRegister={() => go('register')}/>
          : view === 'register' ? <RegisterForm changed={changed} onLogin={() => go('login')}/>
          : <JoinForm changed={changed} onLogin={() => go('login')}/>}
        <p className="acct-foot">기존 체험 기록은 새 계정으로 옮겨지지 않아요. 생년월일이나 연락처는 아이디에 넣지 마세요.</p>
      </>}
    </div>
  </Modal>
}
