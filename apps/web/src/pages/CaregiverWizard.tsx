import { useMemo, useState, type FormEvent } from 'react'
import './caregiver-wizard.css'

type ShelfOption = 'cable' | 'stick' | 'tv'
type PriceBand = '49' | '99' | '149' | '199' | 'custom'
type LeadKind = 'price' | 'preorder'

const WATCH_OPTIONS = [
  { id: 'news', label: 'The news', hint: 'Morning and evening shows' },
  { id: 'game', label: 'Game shows', hint: 'Familiar favorites' },
  { id: 'one-show', label: 'One favorite show', hint: 'Same show, every time' },
  { id: 'movies', label: 'Old movies', hint: 'Classics they already love' },
] as const

const SHELF_OPTIONS: {
  id: ShelfOption
  label: string
  description: string
  icon: 'cable' | 'stick' | 'tv'
}[] = [
  {
    id: 'cable',
    label: 'Cable box',
    description: 'A separate box under or near the TV',
    icon: 'cable',
  },
  {
    id: 'stick',
    label: 'Streaming stick',
    description: 'A small stick or puck plugged into the TV',
    icon: 'stick',
  },
  {
    id: 'tv',
    label: 'Just the TV',
    description: 'Nothing else — the TV by itself',
    icon: 'tv',
  },
]

const PRICE_BANDS: { id: PriceBand; label: string }[] = [
  { id: '49', label: '$49' },
  { id: '99', label: '$99' },
  { id: '149', label: '$149' },
  { id: '199', label: '$199+' },
  { id: 'custom', label: 'Other' },
]

const STORAGE_KEY = 'dtech-caregiver-wizard-leads'
const NETLIFY_FORM_NAME = 'caregiver-lead'

/**
 * Hosted form capture — results must leave the caregiver's browser.
 * Override with VITE_LEAD_FORM_ENDPOINT (Formspree / Formspark / etc.).
 * Default: FormSubmit → George inbox (activate via first email if needed).
 */
const LEAD_FORM_ENDPOINT =
  (import.meta.env.VITE_LEAD_FORM_ENDPOINT as string | undefined)?.trim() ||
  'https://formsubmit.co/ajax/george@thegeorgeorg.org'

type Lead = {
  at: string
  kind: LeadKind
  personName: string
  watch: string
  shelf: ShelfOption | null
  volume: number
  expectedPrice: string
  email: string
}

function named(raw: string): string | null {
  const trimmed = raw.trim()
  return trimmed || null
}

function possessiveOf(raw: string): string {
  const n = named(raw)
  if (!n) return 'their'
  return n.endsWith('s') ? `${n}'` : `${n}'s`
}

function ShelfIcon({ kind }: { kind: 'cable' | 'stick' | 'tv' }) {
  if (kind === 'cable') {
    return (
      <svg className="cw-pic" viewBox="0 0 96 72" aria-hidden="true">
        <rect x="12" y="28" width="72" height="28" rx="4" fill="currentColor" opacity="0.9" />
        <rect x="20" y="36" width="18" height="6" rx="1" fill="#0b1214" opacity="0.35" />
        <circle cx="68" cy="42" r="4" fill="#0b1214" opacity="0.4" />
        <rect x="40" y="56" width="16" height="4" rx="1" fill="currentColor" opacity="0.5" />
      </svg>
    )
  }
  if (kind === 'stick') {
    return (
      <svg className="cw-pic" viewBox="0 0 96 72" aria-hidden="true">
        <rect x="18" y="30" width="48" height="14" rx="7" fill="currentColor" opacity="0.9" />
        <rect x="66" y="33" width="14" height="8" rx="2" fill="currentColor" opacity="0.55" />
        <circle cx="28" cy="37" r="2.5" fill="#0b1214" opacity="0.35" />
      </svg>
    )
  }
  return (
    <svg className="cw-pic" viewBox="0 0 96 72" aria-hidden="true">
      <rect x="10" y="12" width="76" height="42" rx="4" fill="currentColor" opacity="0.9" />
      <rect x="16" y="18" width="64" height="30" rx="2" fill="#0b1214" opacity="0.45" />
      <rect x="38" y="56" width="20" height="4" rx="1" fill="currentColor" opacity="0.55" />
      <rect x="28" y="60" width="40" height="4" rx="1" fill="currentColor" opacity="0.35" />
    </svg>
  )
}

function RemoteMock() {
  return (
    <div className="cw-remote" aria-hidden="true">
      <div className="cw-remote-body">
        <button type="button" className="cw-remote-btn power" tabIndex={-1}>
          Power
        </button>
        <button type="button" className="cw-remote-btn volume" tabIndex={-1}>
          Vol
        </button>
        <button type="button" className="cw-remote-btn favorite" tabIndex={-1}>
          Favorite
        </button>
      </div>
      <p className="cw-remote-caption">3 buttons. That&apos;s it.</p>
    </div>
  )
}

function saveLeadLocal(lead: Lead) {
  try {
    const prev = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as Lead[]
    prev.push(lead)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prev))
  } catch {
    // Demo fallback only — remote capture is the real path.
  }
  console.info('[caregiver-wizard] lead captured', lead)
}

/** Netlify Forms: works when this SPA is hosted on Netlify. */
async function postNetlifyForm(lead: Lead): Promise<boolean> {
  try {
    const body = new URLSearchParams({
      'form-name': NETLIFY_FORM_NAME,
      kind: lead.kind,
      personName: lead.personName,
      watch: lead.watch,
      shelf: lead.shelf ?? '',
      volume: String(lead.volume),
      expectedPrice: lead.expectedPrice,
      email: lead.email || '(none)',
      at: lead.at,
      _subject:
        lead.kind === 'preorder'
          ? `d-Tech preorder interest · ${lead.expectedPrice}`
          : `d-Tech price signal · ${lead.expectedPrice}`,
    })
    const res = await fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    })
    return res.ok
  } catch {
    return false
  }
}

/** Formspree / FormSubmit / any JSON form endpoint. */
async function postHostedForm(lead: Lead): Promise<boolean> {
  if (!LEAD_FORM_ENDPOINT) return false
  try {
    const res = await fetch(LEAD_FORM_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        ...lead,
        _subject:
          lead.kind === 'preorder'
            ? `d-Tech preorder interest · ${lead.expectedPrice}`
            : `d-Tech price signal · ${lead.expectedPrice}`,
        _template: 'table',
      }),
    })
    return res.ok
  } catch {
    return false
  }
}

async function captureLead(lead: Lead): Promise<void> {
  saveLeadLocal(lead)
  // Fire both; either path alone is enough. Failures stay silent in UI.
  await Promise.allSettled([postNetlifyForm(lead), postHostedForm(lead)])
}

export function CaregiverWizard() {
  const [step, setStep] = useState(0)
  const [personName, setPersonName] = useState('')
  const [watch, setWatch] = useState<string | null>(null)
  const [shelf, setShelf] = useState<ShelfOption | null>(null)
  const [volume, setVolume] = useState(40)
  const [priceBand, setPriceBand] = useState<PriceBand | null>(null)
  const [customPrice, setCustomPrice] = useState('')
  const [priceConfirmed, setPriceConfirmed] = useState(false)
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const person = useMemo(() => named(personName), [personName])
  const namePos = useMemo(() => possessiveOf(personName), [personName])
  const totalSteps = 4
  const progress = Math.min(step + 1, totalSteps)

  const expectedPriceLabel = useMemo(() => {
    if (priceBand === 'custom') return customPrice.trim() || 'custom'
    if (priceBand === '49') return '$49'
    if (priceBand === '99') return '$99'
    if (priceBand === '149') return '$149'
    if (priceBand === '199') return '$199+'
    return ''
  }, [priceBand, customPrice])

  const watchTitle = person ? `What does ${person} watch?` : 'What do they watch?'
  const volumeTitle = person
    ? `${person} can't make it louder than this`
    : "They can't make it louder than this"
  const volumeBody = person
    ? `${person} can turn it down — never above this line.`
    : 'They can turn it down — never above this line.'
  const remoteBody = person
    ? `${namePos} remote has three buttons.`
    : 'Their remote has three buttons.'

  function goNext() {
    setStep((s) => Math.min(s + 1, totalSteps - 1))
  }

  function goBack() {
    if (step === 3 && priceConfirmed) {
      setPriceConfirmed(false)
      return
    }
    setStep((s) => Math.max(s - 1, 0))
  }

  function buildLead(kind: LeadKind, emailValue: string): Lead {
    return {
      at: new Date().toISOString(),
      kind,
      personName: person ?? 'them',
      watch: watch || '',
      shelf,
      volume,
      expectedPrice: expectedPriceLabel,
      email: emailValue,
    }
  }

  async function confirmPrice() {
    if (!priceBand) return
    if (priceBand === 'custom' && !customPrice.trim()) return
    // Capture WTP even if they bounce before email — the under-ask signal matters.
    void captureLead(buildLead('price', ''))
    setPriceConfirmed(true)
  }

  async function submitPreorder(e: FormEvent) {
    e.preventDefault()
    const trimmed = email.trim()
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError('Enter an email so we can reach you.')
      return
    }
    setEmailError(null)
    setSubmitting(true)
    try {
      await captureLead(buildLead('preorder', trimmed))
      setSubmitted(true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="cw">
      <header className="cw-header">
        <div className="cw-brand">
          <span className="cw-mark">D</span>
          <span>
            <b>d-Tech</b>
            <span className="cw-product"> · TV companion setup</span>
          </span>
        </div>
        <div className="cw-progress" aria-label={`Step ${progress} of ${totalSteps}`}>
          {Array.from({ length: totalSteps }, (_, i) => (
            <span key={i} className={`cw-dot${i < progress ? ' on' : ''}`} />
          ))}
        </div>
      </header>

      <main className="cw-main">
        {step === 0 && (
          <section className="cw-screen" aria-labelledby="cw-s1-title">
            <label className="cw-name-field">
              <span className="cw-name-label">Setting up for…</span>
              <input
                type="text"
                className="cw-input"
                placeholder="Mom, Dad, Grandma…"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                autoComplete="off"
                enterKeyHint="done"
              />
            </label>

            <h1 id="cw-s1-title">{watchTitle}</h1>
            <p className="cw-lede">Pick one thing. Not a list of forty.</p>

            <div className="cw-choices" role="listbox" aria-label="What they watch">
              {WATCH_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={watch === opt.id}
                  className={`cw-choice${watch === opt.id ? ' selected' : ''}`}
                  onClick={() => setWatch(opt.id)}
                >
                  <span className="cw-choice-label">{opt.label}</span>
                  <span className="cw-choice-hint">{opt.hint}</span>
                </button>
              ))}
            </div>

            <div className="cw-actions">
              <button
                type="button"
                className="cw-btn primary"
                disabled={!watch}
                onClick={goNext}
              >
                Continue
              </button>
            </div>
          </section>
        )}

        {step === 1 && (
          <section className="cw-screen" aria-labelledby="cw-s2-title">
            <h1 id="cw-s2-title">What&apos;s on {namePos} TV shelf?</h1>
            <p className="cw-lede">Tap the picture that looks most like home.</p>

            <div className="cw-shelf-grid">
              {SHELF_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`cw-shelf-card${shelf === opt.id ? ' selected' : ''}`}
                  onClick={() => setShelf(opt.id)}
                  aria-pressed={shelf === opt.id}
                >
                  <ShelfIcon kind={opt.icon} />
                  <span className="cw-shelf-label">{opt.label}</span>
                  <span className="cw-shelf-desc">{opt.description}</span>
                </button>
              ))}
            </div>

            <div className="cw-actions">
              <button type="button" className="cw-btn ghost" onClick={goBack}>
                Back
              </button>
              <button
                type="button"
                className="cw-btn primary"
                disabled={!shelf}
                onClick={goNext}
              >
                Continue
              </button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="cw-screen" aria-labelledby="cw-s3-title">
            <h1 id="cw-s3-title">{volumeTitle}</h1>
            <p className="cw-lede">Drag the ceiling. {volumeBody}</p>

            <div className="cw-volume">
              <div className="cw-volume-readout" aria-live="polite">
                <span className="cw-volume-num">{volume}</span>
                <span className="cw-volume-unit">max volume</span>
              </div>
              <input
                type="range"
                className="cw-slider"
                min={10}
                max={100}
                step={1}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Volume ceiling"
              />
              <div className="cw-volume-ends">
                <span>Quiet</span>
                <span>Loud</span>
              </div>
            </div>

            <div className="cw-actions">
              <button type="button" className="cw-btn ghost" onClick={goBack}>
                Back
              </button>
              <button type="button" className="cw-btn primary" onClick={goNext}>
                Finish setup
              </button>
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="cw-screen cw-done" aria-labelledby="cw-s4-title">
            <h1 id="cw-s4-title">You&apos;re set</h1>
            <p className="cw-lede">
              {remoteBody} PIN <strong>1234</strong> to change anything.
            </p>

            <RemoteMock />

            {!priceConfirmed && !submitted && (
              <div className="cw-price-block">
                <h2 className="cw-subhead">What would you expect something like this to cost?</h2>
                <div className="cw-bands" role="group" aria-label="Expected price">
                  {PRICE_BANDS.map((band) => (
                    <button
                      key={band.id}
                      type="button"
                      className={`cw-band${priceBand === band.id ? ' selected' : ''}`}
                      onClick={() => setPriceBand(band.id)}
                      aria-pressed={priceBand === band.id}
                    >
                      {band.label}
                    </button>
                  ))}
                </div>
                {priceBand === 'custom' && (
                  <input
                    type="text"
                    className="cw-input"
                    placeholder="Your number"
                    value={customPrice}
                    onChange={(e) => setCustomPrice(e.target.value)}
                    inputMode="decimal"
                    autoComplete="off"
                  />
                )}
                <div className="cw-actions">
                  <button type="button" className="cw-btn ghost" onClick={goBack}>
                    Back
                  </button>
                  <button
                    type="button"
                    className="cw-btn primary"
                    disabled={
                      !priceBand || (priceBand === 'custom' && !customPrice.trim())
                    }
                    onClick={() => void confirmPrice()}
                  >
                    Continue
                  </button>
                </div>
              </div>
            )}

            {priceConfirmed && !submitted && (
              <div className="cw-preorder-block">
                <p className="cw-preorder-intro">
                  Interested at <strong>$129</strong>? Leave your email — no payment, no commitment.
                  We&apos;ll only use it to gauge interest.
                </p>
                <form className="cw-email-form" onSubmit={(e) => void submitPreorder(e)} noValidate>
                  <label className="cw-name-field">
                    <span className="cw-name-label">Email</span>
                    <input
                      type="email"
                      className="cw-input"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        setEmailError(null)
                      }}
                      autoComplete="email"
                      enterKeyHint="send"
                    />
                  </label>
                  {emailError && <p className="cw-error">{emailError}</p>}
                  <div className="cw-actions">
                    <button type="button" className="cw-btn ghost" onClick={goBack}>
                      Back
                    </button>
                    <button
                      type="submit"
                      className="cw-btn primary cw-preorder-btn"
                      disabled={submitting}
                    >
                      {submitting ? 'Sending…' : "I'm interested · $129"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {submitted && (
              <div className="cw-thanks" role="status">
                <h2 className="cw-subhead">Thanks — we got it</h2>
                <p className="cw-lede">
                  You said you&apos;d expect about <strong>{expectedPriceLabel}</strong>. We noted
                  interest at $129{person ? ` for ${person}` : ''}.
                </p>
                <p className="cw-fine">
                  Demo only — nothing was charged, and no account was created.
                </p>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
