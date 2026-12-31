import { useRef } from 'react'
import { Check, ChevronDown, Languages, X } from 'lucide-react'
import { languageNames, translations, type Locale } from './i18n.ts'

const choices = Object.keys(languageNames) as Locale[]

export function LanguagePicker({
  current,
  onSelect,
}: {
  current: Locale
  onSelect: (code: Locale) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const copy = translations[current]
  function show() {
    const element = dialog.current!
    element.showModal()
    element.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
  }
  return (
    <>
      <button
        className="language"
        type="button"
        aria-haspopup="dialog"
        aria-label={copy.language + ' · ' + languageNames[current]}
        onClick={show}
      >
        <Languages size={18} aria-hidden="true" />
        {languageNames[current]}
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      <dialog
        className="language-picker"
        ref={dialog}
        aria-labelledby="language-title"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close()
        }}
      >
        <section>
          <div className="flex items-center justify-between gap-2">
            <h2 id="language-title">{copy.language}</h2>
            <button
              type="button"
              className="round"
              aria-label={copy.close}
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <div className="locales">
            {choices.map((code) => (
              <button
                key={code}
                lang={code}
                type="button"
                aria-pressed={current === code}
                onClick={() => {
                  onSelect(code)
                  dialog.current?.close()
                }}
              >
                {languageNames[code]}
                {current === code && <Check size={18} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </section>
      </dialog>
    </>
  )
}
