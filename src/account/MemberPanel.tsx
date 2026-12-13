import { useEffect, useRef, useState, type FormEvent } from 'react'
import Icon from '../components/Icon'
import { accountRequest } from '../lib/account'
import type { AccountMode } from './AccountDialogs'
type Member = { id: number; name: string; login: string }
type Invite = { id: number; target: string; expires: number }
type Me = { role: 'elder' | 'guardian' | 'demo'; name: string; login: string; connected: boolean; members: Member[]; invites: Invite[] }
type Load = { state: 'loading' | 'error' | 'ready'; me?: Me; message?: string }
type Confirmation = { kind: 'invite' | 'member'; id: number; name: string }
type Created = { code: string; expires: number }
const usernamePattern = /^[A-Za-z0-9_]{4,32}$/
const targetIssue = (value: string) => {
  const login = value.trim()
  if (!login) return '초대할 보호자의 아이디를 입력해 주세요.'
  if (!usernamePattern.test(login)) return '아이디는 영문·숫자·밑줄(_)로 4~32자예요. 가입한 아이디를 그대로 적어 주세요.'
  return ''
}
const reason = (error: unknown) =>
  error instanceof Error && error.message.trim() ? error.message.trim() : '연결하지 못했어요. 잠시 후 다시 시도해 주세요.'
const text = (value: unknown) => typeof value === 'string' ? value : ''
const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' ? value as Record<string, unknown> : {}
export function expiryLabel(expires: number) {
  if (!Number.isFinite(expires) || expires <= 0) return '만료 시각 미확인'
  const at = expires > 1e12 ? expires : expires * 1000
  const when = new Date(at)
  if (Number.isNaN(when.getTime())) return '만료 시각 미확인'
  const stamp = `${when.getMonth() + 1}월 ${when.getDate()}일 ${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}`
  const left = at - Date.now()
  if (left <= 0) return `${stamp}에 만료됨`
  const hours = Math.floor(left / 3600000)
  return hours >= 1 ? `${stamp}까지 · ${hours}시간 남음` : `${stamp}까지 · ${Math.max(1, Math.floor(left / 60000))}분 남음`
}
function readMe(raw: unknown): Me {
  const data = record(raw)
  const members = Array.isArray(data.members) ? data.members : []
  const invites = Array.isArray(data.invites) ? data.invites : []
  return {
    role: data.role === 'elder' || data.role === 'guardian' ? data.role : 'demo',
    name: text(data.name),
    login: text(data.login),
    connected: data.connected === true,
    members: members.map(item => record(item)).map(item => ({ id: Number(item.id) || 0, name: text(item.name), login: text(item.login) }))
      .filter(item => item.id > 0),
    invites: invites.map(item => record(item)).map(item => ({ id: Number(item.id) || 0, target: text(item.target), expires: Number(item.expires) || 0 }))
      .filter(item => item.id > 0),
  }
}
export function MemberPanel({ onSwitch }: { onSwitch: (mode: AccountMode) => void }) {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [target, setTarget] = useState('')
  const [targetProblem, setTargetProblem] = useState('')
  const [created, setCreated] = useState<Created>()
  const [copied, setCopied] = useState(false)
  const [confirmation, setConfirmation] = useState<Confirmation>()
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const lock = useRef(false)
  useEffect(() => {
    let alive = true
    setLoad(previous => previous.state === 'ready' ? previous : { state: 'loading' })
    accountRequest('auth/me')
      .then(data => { if (alive) setLoad({ state: 'ready', me: readMe(data) }) })
      .catch(failure => {
        if (!alive) return
        setLoad(previous => previous.state === 'ready' ? previous : { state: 'error', message: reason(failure) })
      })
    return () => { alive = false }
  }, [reloadKey])
  async function run(key: string, action: () => Promise<void>) {
    if (lock.current) return
    lock.current = true; setBusy(key); setError('')
    try { await action() }
    catch (failure) { setError(reason(failure)) }
    finally { lock.current = false; setBusy('') }
  }
  async function createInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    const login = target.trim()
    const problem = targetIssue(login)
    if (problem) {
      setTargetProblem(problem)
      const control = event.currentTarget.elements.namedItem('target')
      if (control instanceof HTMLElement) control.focus()
      return
    }
    setTargetProblem(''); setCopied(false)
    await run('invite', async () => {
      const data = record(await accountRequest('auth/invites', 'POST', { target: login }))
      const code = text(data.code)
      if (!code) throw new Error('초대 코드를 만들지 못했어요. 다시 시도해 주세요.')
      setCreated({ code, expires: Number(data.expires) || 0 })
      setTarget('')
      setReloadKey(key => key + 1)
    })
  }
  async function remove(kind: 'invite' | 'member', id: number) {
    setConfirmation(undefined)
    await run(`${kind}:${id}`, async () => {
      await accountRequest(`auth/${kind === 'invite' ? 'invites' : 'members'}/${id}`, 'DELETE')
      setCreated(undefined)
      setReloadKey(key => key + 1)
    })
  }
  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      setError('복사하지 못했어요. 코드를 직접 선택해 전달해 주세요.')
    }
  }
  if (load.state === 'loading') return <div className="acct-loading" role="status">
    <span className="loading-orb"/><p>가족 정보를 불러오고 있어요…</p>
  </div>
  if (load.state === 'error' || !load.me) return <div className="acct-form">
    <p className="acct-error" role="alert"><Icon name="info" size={16}/><span>{load.message || '가족 정보를 불러오지 못했어요.'}</span></p>
    <div className="acct-submit"><button type="button" className="primary-btn" onClick={() => setReloadKey(key => key + 1)}>다시 불러오기</button></div>
  </div>
  const me = load.me
  const owner = me.role === 'elder'
  if (me.role === 'demo') return <div className="acct-form">
    <div className="acct-hero">
      <span className="acct-hero-icon"><Icon name="users" size={21}/></span>
      <p>지금은 가상 가족 체험 중이에요. 계정을 만들면 가족마다 기록이 따로 보관되고, 어르신이 공유한 범위만 보여요.</p>
    </div>
    <div className="acct-submit">
      <button type="button" className="primary-btn" onClick={() => onSwitch('register')}>계정 만들기</button>
      <button type="button" className="secondary-btn" onClick={() => onSwitch('login')}>로그인</button>
    </div>
  </div>
  return <div className="acct-form acct-members">
    <div className="acct-me">
      <span className={`acct-role-badge is-${me.role}`}>{me.role === 'elder' ? '어르신 계정' : '보호자 계정'}</span>
      <strong>{me.name || '이름 미등록'}</strong>
      <p>{me.login}</p>
      <small>{me.connected ? '내 가족 공간에 연결되어 있어요.' : '가족 초대 수락을 기다리고 있어요.'}</small>
    </div>
    {error && <p className="acct-error" role="alert"><Icon name="info" size={16}/><span>{error}</span></p>}
    {owner ? <section className="acct-card" aria-labelledby="acct-invite-title">
      <h3 id="acct-invite-title"><Icon name="plus" size={16}/>보호자 초대</h3>
      <p className="acct-card-desc">가입한 보호자의 아이디를 적으면 24시간 동안 한 번만 쓸 수 있는 코드를 만들어 드려요. 문자나 메일은 보내지 않아요.</p>
      <form className="acct-invite" onSubmit={createInvite} noValidate>
        <label>초대할 보호자 아이디
          <input name="target" value={target} maxLength={32} autoComplete="off" aria-invalid={Boolean(targetProblem) || undefined}
            aria-describedby={targetProblem ? 'acct-target-error' : undefined}
            onChange={event => { setTarget(event.target.value); setTargetProblem(''); setError('') }}/>
        </label>
        {targetProblem && <small className="acct-field-error" id="acct-target-error" role="alert">{targetProblem}</small>}
        <button type="submit" className="secondary-btn" disabled={busy === 'invite'}>{busy === 'invite' ? '만들고 있어요…' : '초대 코드 만들기'}</button>
      </form>
      {created && <div className="acct-code" role="status">
        <p>이 코드를 보호자에게 직접 알려 주세요.</p>
        <div>
          <input readOnly value={created.code} aria-label="만든 초대 코드" onFocus={event => event.currentTarget.select()}/>
          <button type="button" className="acct-quiet" onClick={() => void copy(created.code)}>{copied ? '복사했어요' : '복사'}</button>
        </div>
        <small>{expiryLabel(created.expires)} · 이 화면을 닫으면 다시 볼 수 없어요.</small>
      </div>}
    </section> : <p className="acct-hint">가족 구성원 초대와 내보내기는 어르신 계정에서 할 수 있어요.</p>}
    <section className="acct-card" aria-labelledby="acct-members-title">
      <h3 id="acct-members-title"><Icon name="users" size={16}/>함께 보는 가족</h3>
      {me.members.length ? <ul className="acct-list">
        {me.members.map(member => <li key={member.id}>
          <div><strong>{member.name || '이름 미등록'}</strong><p>{member.login}</p></div>
          {owner && (confirmation?.kind === 'member' && confirmation.id === member.id
            ? <div className="acct-confirm" role="group" aria-label={`${member.name || member.login} 내보내기 확인`}>
              <p>{member.name || member.login}님을 가족 공간에서 내보낼까요? 내보내면 이 가족의 기록을 더 볼 수 없어요.</p>
              <div>
                <button type="button" className="acct-quiet" onClick={() => setConfirmation(undefined)}>취소</button>
                <button type="button" className="acct-danger" disabled={busy === `member:${member.id}`}
                  onClick={() => void remove('member', member.id)}>{busy === `member:${member.id}` ? '내보내는 중…' : '내보내기'}</button>
              </div>
            </div>
            : member.login === me.login ? <span className="acct-note">내 계정</span>
            : <button type="button" className="acct-quiet" onClick={() => setConfirmation({ kind: 'member', id: member.id, name: member.name || member.login })}>내보내기</button>)}
        </li>)}
      </ul> : <p className="acct-empty">아직 함께 보는 가족이 없어요. 초대 코드를 만들어 전달해 주세요.</p>}
    </section>
    {owner && <section className="acct-card" aria-labelledby="acct-invites-title">
      <h3 id="acct-invites-title"><Icon name="clock" size={16}/>쓰지 않은 초대</h3>
      {me.invites.length ? <ul className="acct-list">
        {me.invites.map(invite => <li key={invite.id}>
          <div><strong>{invite.target}</strong><p>{expiryLabel(invite.expires)}</p></div>
          {confirmation?.kind === 'invite' && confirmation.id === invite.id
            ? <div className="acct-confirm" role="group" aria-label={`${invite.target} 초대 철회 확인`}>
              <p>{invite.target}님의 초대를 철회할까요? 이 코드로는 더 이상 참여할 수 없어요.</p>
              <div>
                <button type="button" className="acct-quiet" onClick={() => setConfirmation(undefined)}>취소</button>
                <button type="button" className="acct-danger" disabled={busy === `invite:${invite.id}`}
                  onClick={() => void remove('invite', invite.id)}>{busy === `invite:${invite.id}` ? '철회하는 중…' : '철회하기'}</button>
              </div>
            </div>
            : <button type="button" className="acct-quiet" onClick={() => setConfirmation({ kind: 'invite', id: invite.id, name: invite.target })}>철회하기</button>}
        </li>)}
      </ul> : <p className="acct-empty">쓰지 않은 초대가 없어요.</p>}
    </section>}
    <p className="acct-foot">공유 범위를 바꾸거나 접근을 철회하면 보호자의 다음 새로고침부터 적용돼요. 코드는 이 기기에 저장하지 않아요.</p>
  </div>
}
