import { useState, useEffect, useRef, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig, motion } from 'framer-motion'
import {
  UserRound,
  ContactRound,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  LockKeyhole,
  X,
  CircleHelp,
  BusFront,
  Languages,
  CircleCheck,
  LoaderCircle,
  BadgeCheck,
  IdCard,
  LogOut,
} from 'lucide-react'
import {
  blank,
  examples,
  validate,
  type Details,
  type Session,
  type Field,
  type Issue,
  type Role,
} from './access.ts'
import { restore, login, logout, useApi } from './client.ts'
import { en, ta as tamil } from './copy'
import { Stage } from './bus/Stage'
import './style.css'

type Msg = keyof typeof en.errors
function message(e: unknown): Msg {
  const m = e instanceof Error ? e.message : ''
  return Object.hasOwn(en.errors, m) ? (m as Msg) : 'network'
}

function App() {
  const [ta, setTa] = useState(() => {
    try {
      return localStorage.getItem('kg.language') === 'ta'
    } catch {
      return false
    }
  })
  const t = ta ? tamil : en
  const [role, setRole] = useState<Role>('passenger')
  const passenger = role === 'passenger'
  const [fields, setFields] = useState<Details>(blank)
  const [show, setShow] = useState(false)
  const [issues, setIssues] = useState<Partial<Record<Field, Issue>>>({})
  const [error, setError] = useState<Msg>()
  const [account, setAccount] = useState<Session | null>()
  const [pending, setPending] = useState(false)
  const [register, setRegister] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [filled, setFilled] = useState(false)
  const help = useRef<HTMLDialogElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const loginRef = useRef<HTMLDivElement>(null)
  const labels: Record<Field, string> = {
    email: t.email,
    password: passenger ? t.password : t.pin,
    driver: t.driver,
    conductor: t.crew,
  }
  const hints: Record<Field, string> = {
    email: useApi ? t.emailHint : 'ride@example.com',
    password: register ? t.newPw : passenger ? t.pwHint : t.pinHint,
    driver: 'D095',
    conductor: 'C095',
  }
  const keys: Field[] = passenger ? ['email', 'password'] : ['driver', 'conductor', 'password']
  useEffect(() => {
    document.documentElement.lang = ta ? 'ta' : 'en'
    try {
      localStorage.setItem('kg.language', ta ? 'ta' : 'en')
    } catch {
      /* optional */
    }
  }, [ta])
  useEffect(() => {
    restore()
      .then((session) => {
        setAccount(session)
        if (session) setRole(session.role)
      })
      .catch(() => {
        setAccount(null)
        setError('network')
      })
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && !help.current?.open) setExpanded(false)
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])
  function select(next: Role, signup = false) {
    setRole(next)
    setRegister(signup)
    setShow(false)
    setFields(blank)
    setIssues({})
    setError(undefined)
    setFilled(false)
  }
  function demo() {
    help.current?.close()
    setExpanded(false)
    select(role)
    setFields({ ...examples[role] })
    setFilled(true)
    requestAnimationFrame(() => submitRef.current?.focus())
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pending) return
    const errs = validate(role, fields, register)
    setIssues(errs)
    setError(undefined)
    const first = Object.keys(errs)[0]
    if (first) {
      document.getElementById(first)?.focus()
      return
    }
    setPending(true)
    try {
      const data = await login(role, fields, register)
      setAccount(data)
      setFields(blank)
      setShow(false)
      setFilled(false)
      requestAnimationFrame(() => loginRef.current?.focus())
    } catch (e) {
      setError(message(e))
    } finally {
      setPending(false)
    }
  }
  async function leave() {
    setPending(true)
    setError(undefined)
    try {
      await logout()
      setAccount(null)
      select(role)
    } catch (e) {
      setError(message(e))
    } finally {
      setPending(false)
    }
  }
  function field(id: Field) {
    const Icon = { email: Mail, password: LockKeyhole, driver: BadgeCheck, conductor: IdCard }[id]
    const issue = issues[id],
      secret = id === 'password'
    return (
      <div key={id} className={'field field-' + id}>
        <label htmlFor={id}>{labels[id]}</label>
        <div className={'entry' + (issue ? ' invalid' : '')}>
          <Icon size={19} aria-hidden="true" />
          <input
            id={id}
            name={id}
            type={secret && !show ? 'password' : id === 'email' ? 'email' : 'text'}
            aria-invalid={!!issue}
            aria-describedby={issue ? id + '-error' : undefined}
            spellCheck={false}
            placeholder={hints[id]}
            value={fields[id]}
            required
            maxLength={secret ? 128 : id === 'email' ? 254 : 24}
            autoCapitalize={id === 'email' || secret ? 'none' : 'characters'}
            autoComplete={
              !useApi
                ? 'off'
                : secret
                  ? register
                    ? 'new-password'
                    : 'current-password'
                  : id === 'email'
                    ? 'username'
                    : 'off'
            }
            onChange={(e) => {
              setFields({ ...fields, [id]: e.target.value })
              setIssues({ ...issues, [id]: undefined })
              setError(undefined)
              setFilled(false)
            }}
          />
          {secret && (
            <button
              type="button"
              aria-pressed={show}
              className="eye"
              aria-label={show ? t.hide : t.show}
              onClick={() => setShow(!show)}
            >
              {show ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          )}
        </div>
        {issue && (
          <div role="alert" className="issue" id={id + '-error'}>
            {t.errors[issue]}
          </div>
        )}
      </div>
    )
  }
  return (
    <MotionConfig reducedMotion="user">
      <main className={'page' + (expanded ? ' expanded' : '') + (ta ? ' tamil' : '')}>
        <div className="backdrop" />
        <header>
          <div className="brand flex items-center" aria-label="KovaiGo">
            <img src="/mark.svg" alt="" />
            <span>
              Kovai<span>Go</span>
            </span>
          </div>
          <div className="line-preview flex items-center" aria-label={t.line} title={t.line}>
            <b>95</b>
            <span>{t.start}</span>
            <span aria-hidden="true" className="route">
              <BusFront size={16} />
            </span>
            <span>{t.end}</span>
          </div>
          <div className="nav-tools flex items-center">
            <button
              className="language flex items-center"
              aria-label={ta ? 'English' : 'தமிழ்'}
              onClick={() => setTa(!ta)}
            >
              <Languages size={18} />
              {ta ? 'English' : 'தமிழ்'}
            </button>
            <button
              className="round help"
              aria-label={t.help}
              title={t.help}
              onClick={() => help.current?.showModal()}
            >
              <CircleHelp />
            </button>
          </div>
        </header>
        <Stage ta={ta} expanded={expanded} toggle={() => setExpanded(!expanded)} />
        <motion.div
          initial={{ opacity: 0.3, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="dock"
          ref={loginRef}
          tabIndex={-1}
        >
          {account === undefined ? (
            <div className="busy">
              <LoaderCircle className="animate-spin" />
              {t.wait}
            </div>
          ) : account ? (
            <section className="signed" role="status">
              <div className="dock-top">
                <div className="status">
                  <CircleCheck size={22} />
                  {register ? t.verified : t.signed}
                </div>
                <button className="logout" onClick={leave} disabled={pending}>
                  <LogOut size={17} />
                  {t.out}
                </button>
              </div>
              <div className="profile">
                <div className="profile-main">
                  <span className="avatar">{passenger ? <UserRound /> : <ContactRound />}</span>
                  <div>
                    <h1>{passenger ? t.passName : t.crewName}</h1>
                    <p>
                      {passenger
                        ? account.email
                        : t.driver + ' ' + account.driver + ' · ' + t.crew + ' ' + account.conductor}
                    </p>
                  </div>
                </div>
                <p className="info">{account.demo ? t.successInfo : t.personalInfo}</p>
              </div>
            </section>
          ) : (
            <form onSubmit={submit} noValidate aria-label={t[role] + ' ' + t.submit}>
              <fieldset disabled={pending}>
                <div className="dock-top">
                  <div className="roles" role="group" aria-label={t.role}>
                    {(['passenger', 'conductor'] as const).map((value) => (
                      <button
                        type="button"
                        key={value}
                        aria-pressed={role === value}
                        onClick={() => {
                          if (role !== value) select(value)
                        }}
                      >
                        {value === role && (
                          <motion.span
                            layoutId="active-role"
                            transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                          />
                        )}
                        {value === 'passenger' ? <UserRound size={18} /> : <ContactRound size={18} />}
                        <span>{t[value]}</span>
                      </button>
                    ))}
                  </div>
                  {!register && (
                    <button type="button" className="sample" onClick={demo} title={t.fill}>
                      {filled ? <CircleCheck size={17} /> : <KeyRound size={17} />}
                      {filled ? t.filled : t.demo}
                    </button>
                  )}
                </div>
                <div className={'inputs ' + (passenger ? 'pass' : 'crew')}>
                  {keys.map(field)}
                  <button className="primary" type="submit" ref={submitRef}>
                    {pending && <LoaderCircle size={19} className="animate-spin" />}
                    {pending ? (register ? t.creating : t.loading) : register ? t.create : t.submit}
                  </button>
                </div>
              </fieldset>
              {useApi && passenger && (
                <div className="switch">
                  {register ? t.existing : t.signup}{' '}
                  <button
                    disabled={pending}
                    type="button"
                    onClick={() => select('passenger', !register)}
                  >
                    {register ? t.submit : t.create}
                  </button>
                </div>
              )}
            </form>
          )}
          {error && (
            <div className="error" role="alert">
              {t.errors[error]}
            </div>
          )}
        </motion.div>
        <dialog
          aria-labelledby="help-title"
          ref={help}
          onClick={(e) => {
            if (e.target === help.current) help.current?.close()
          }}
        >
          <section>
            <div className="flex items-center justify-between">
              <h2 id="help-title">{t.about}</h2>
              <button className="round" onClick={() => help.current?.close()} aria-label={t.close}>
                <X />
              </button>
            </div>
            <p>{useApi ? t.usage : t.note}</p>
            <h3>
              {t[role]} · {t.sample}
            </h3>
            <dl className="credentials">
              {keys.map((key) => (
                <div key={key}>
                  <dt>{labels[key]}</dt>
                  <dd>{examples[role][key]}</dd>
                </div>
              ))}
            </dl>
            {!account && (
              <button className="primary" onClick={demo} disabled={pending}>
                {t.fill}
              </button>
            )}
            <small>{t.noData}</small>
          </section>
        </dialog>
      </main>
    </MotionConfig>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
