import { useMemo, useState, useRef } from 'react'
import {
  UserRound,
  ContactRound,
  LogOut,
  ChevronDown,
  Clock3,
  RotateCcw,
  FlaskConical,
  X,
  RefreshCw,
} from 'lucide-react'
import { translations, type Locale } from '../i18n.ts'
import { useApi } from '../client.ts'
import type { Session } from '../access.ts'
import { LanguagePicker } from '../LanguagePicker'
import { labels } from './labels.ts'
import { useService } from './useService.ts'
import { clock } from './engine.ts'
import { Passenger } from './Passenger'
import { Crew } from './Crew'
import './transit.css'

export function Tracker({
  locale,
  setLocale,
  account,
  leave,
  expired,
  busy,
  error,
}: {
  locale: Locale
  setLocale: (l: Locale) => void
  account: Session
  leave: () => void
  expired: () => void
  busy: boolean
  error?: string
}) {
  const t = useMemo(() => labels(locale), [locale]),
    old = translations[locale]
  const [preview, setPreview] = useState(false)
  const profile = useRef<HTMLDialogElement>(null)
  const crew = account.role === 'conductor'
  const service = useService(expired)
  const v = { t, locale, now: service.now }
  function change() {
    setPreview((x) => !x)
    window.scrollTo(0, 0)
  }
  return (
    <main className="kg">
      <div className="kg-nav">
        <div className="brand flex items-center">
          <img src="/mark.svg" alt="" />
          <span>
            Kovai<span>Go</span>
          </span>
        </div>
        <div className="kg-demo" title={t.data}>
          <FlaskConical size={16} />
          {t.sim}
        </div>
        <div className="kg-nav-actions">
          <span className="kg-clock">
            <Clock3 size={16} />
            {clock(v.now)} IST
          </span>
          <LanguagePicker current={locale} onSelect={setLocale} />
          <button
            className="kg-user"
            aria-label={old[account.role]}
            onClick={() => profile.current?.showModal()}
          >
            {crew ? <ContactRound size={19} /> : <UserRound size={19} />}
            <span>{old[account.role]}</span>
            <ChevronDown size={15} />
          </button>
          <button
            className="kg-logout"
            aria-label={old.out}
            title={old.out}
            onClick={leave}
            disabled={busy}
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
      {service.local && (
        <div className="kg-msg" role="status">
          {t.local}
          <button onClick={() => window.location.reload()}>
            <RefreshCw />
            {old.retry}
          </button>
        </div>
      )}
      {preview && (
        <div className="kg-msg">
          {t.preview}
          <button onClick={change}>
            <RotateCcw />
            {t.duty}
          </button>
        </div>
      )}
      {(error || service.failed || service.conflict) && (
        <div className="kg-msg issue" role="alert">
          {error || (service.failed ? t.connection : t.conflict)}
          <button
            onClick={() => {
              service.clear()
              void service.sync()
            }}
          >
            <RefreshCw />
            {old.retry}
          </button>
        </div>
      )}
      {crew && !preview ? (
        <Crew v={v} service={service} peek={change} />
      ) : (
        <Passenger v={v} service={service} preview={preview && useApi} />
      )}
      <dialog
        ref={profile}
        onClick={(e) => {
          if (e.target === profile.current) profile.current?.close()
        }}
      >
        <section>
          <div className="flex items-center justify-between gap-2">
            <h2>{crew ? old.crewName : old.passName}</h2>
            <button className="round" aria-label={old.close} onClick={() => profile.current?.close()}>
              <X />
            </button>
          </div>
          <p>{crew ? old.driver + ' · ' + account.driver : account.email}</p>
          {crew && <p>{old.crew + ' · ' + account.conductor}</p>}
          <p>
            {t.data}. {old.noData}
          </p>
          <button
            className="kg-button muted fill"
            onClick={() => {
              profile.current?.close()
              leave()
            }}
          >
            <LogOut />
            {old.out}
          </button>
        </section>
      </dialog>
    </main>
  )
}
