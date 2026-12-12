import { useMessages, Locale, usePreferences } from './preferences'
import { languages, type Language, type Message } from './messages'
import { createRoot } from 'react-dom/client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { CircleHelp, FlaskConical, Palette, Pipette, Sun, Moon, Languages } from 'lucide-react'
import { Field } from './graphics/field'
import { ColorNamesProvider, SimilarColors, useColorNames } from './CatalogProvider'
import { sample, rgb, type Portion } from './color'
import { MixAnalysis } from './MixAnalysis'
import { PigmentControls, Dispenser } from './PigmentControls'
import { Surface, type Tool, type Engine, type DropCue } from './Surface'
import { Dialogs } from './Dialogs'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './style.css'
import { selection, loadSwatches } from './selection'
import { ColorReadout } from './ColorReadout'
function Logo() {
  return (
    <span className="logo" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  )
}
function Studio() {
  const preferences = usePreferences()
  return (
    <Locale.Provider value={preferences.lang}>
      <ColorNamesProvider>
        <App {...preferences} />
      </ColorNamesProvider>
    </Locale.Provider>
  )
}
function App({ lang, dark, chooseLanguage, toggleTheme }: ReturnType<typeof usePreferences>) {
  const { t, labelFor } = useMessages()
  const [field] = useState(() => {
      const f = new Field()
      f.seed()
      return f
    }),
    draw = useRef(() => {}),
    cue = useRef<DropCue>(() => {})
  const [parts, setParts] = useState<Portion[]>(sample.map((p) => ({ ...p })))
  const [chosen, change] = useState(() => selection(sample[0].hex)),
    hex = chosen.valid ? chosen.hex : null
  const [recent, setRecent] = useState(() => loadSwatches('paint-mixer:recent').slice(0, 8))
  const [picked, setPicked] = useState<string | null>(null),
    [mass, setMass] = useState('5.0')
  const find = useColorNames()
  const pickedName = picked ? find(picked) : null
  const amount = Number(mass)
  const validMass =
    Number.isFinite(amount) &&
    amount >= 0.1 &&
    amount <= 100 &&
    Math.abs(amount * 10 - Math.round(amount * 10)) < 1e-8
  useEffect(() => {
    try {
      localStorage.setItem('paint-mixer:recent', JSON.stringify(recent))
    } catch {
      /* Session state remains usable. */
    }
  }, [recent])
  const [tool, setTool] = useState<Tool>('mix'),
    [engine, setEngine] = useState<Engine>('webgl'),
    [hasGL, setHasGL] = useState(true)
  const [dialog, setDialog] = useState<'lab' | 'guide' | null>(null),
    [notice, setNotice] = useState<Message | ''>('')

  const fallback = useCallback(() => {
    setEngine('canvas')
    setHasGL(false)
    setNotice('fallback')
  }, [])
  const total = parts.reduce((sum, p) => sum + p.grams, 0)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        dialog ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)
      )
        return
      if (e.key === '1') setTool('mix')
      if (e.key === '2') setTool('dropper')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [dialog])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => {
      setNotice('')
    }, 2500)
    return () => clearTimeout(t)
  }, [notice])
  const recordDose = (hex: string, g: number) => {
    setRecent((old) => (old[0] === hex ? old : [hex, ...old.filter((c) => c !== hex)].slice(0, 8)))
    setParts((old) => {
      const p = old.find((v) => v.hex === hex)
      return p
        ? old.map((v) => (v === p ? { hex, grams: Math.round((v.grams + g) * 10) / 10 } : v))
        : [...old, { hex, grams: g }]
    })
  }
  const reset = () => {
    field.clear()
    setPicked(null)
    setParts([])
    draw.current()
    setNotice('cleared')
  }
  const restore = () => {
    field.seed()
    setParts(sample.map((p) => ({ ...p })))
    setPicked(null)
    draw.current()
  }
  return (
    <>
      <header className="top">
        <div className="top-inner">
          <div className="brand">
            <Logo />
            Pigment Lab
          </div>
          <nav>
            <button title={t('lab')} aria-label={t('lab')} onClick={() => setDialog('lab')}>
              <FlaskConical />
              <span>{t('lab')}</span>
            </button>
            <button title={t('guide')} aria-label={t('guide')} onClick={() => setDialog('guide')}>
              <CircleHelp />
              <span>{t('guide')}</span>
            </button>
            <label className="language">
              <Languages />
              <select
                value={lang}
                aria-label={t('language')}
                onChange={(e) => chooseLanguage(e.target.value as Language)}
              >
                {Object.entries(languages).map(([code, name]) => (
                  <option key={code} value={code} lang={code}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="theme"
              title={t(dark ? 'light' : 'dark')}
              aria-label={t(dark ? 'light' : 'dark')}
              onClick={toggleTheme}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          </nav>
        </div>
      </header>
      <main>
        <div className="intro">
          <h1>
            Paint Mixer<span>.</span>
          </h1>
          <p>{t('intro')}</p>
        </div>
        <div className="bench">
          <div className="workbench">
            <Surface
              cue={cue}
              field={field}
              engine={engine}
              draw={draw}
              onFallback={fallback}
              tool={tool}
              setTool={setTool}
              total={total}
              onDose={recordDose}
              reset={reset}
              grams={validMass ? amount : null}
              color={hex}
              onPick={(color) => {
                setPicked(color)
                setNotice(color ? '' : 'noPaint')
              }}
            />
            {tool === 'paint' && <Dispenser mass={mass} setMass={setMass} valid={validMass} />}
            {tool === 'pick' ? (
              <section className="panel sampled">
                <h2>
                  <Pipette />
                  {t('sampled')}
                </h2>
                {picked && pickedName ? (
                  <>
                    <span className="sample-chip" style={{ background: picked }} />
                    <div>
                      <strong>{labelFor(pickedName.primary).full}</strong>
                      <small>
                        {picked} · rgb({rgb(picked).join(', ')})
                      </small>
                    </div>
                    <ColorReadout label="sampled" hex={picked} notify={setNotice} />
                    <button
                      className="quiet"
                      onClick={() => {
                        change(selection(picked))
                        setNotice('used')
                      }}
                    >
                      {t('use')}
                    </button>
                    <SimilarColors match={pickedName} />
                  </>
                ) : (
                  <small>{t('sampleHint')}</small>
                )}
              </section>
            ) : null}
            <MixAnalysis parts={parts} total={total} setNotice={setNotice} />
          </div>
          <PigmentControls chosen={chosen} change={change} recent={recent} notify={setNotice} />
        </div>
        <footer>
          <Palette />
          {t('foot')}
        </footer>
      </main>
      {notice && (
        <div role="status" className="toast">
          {t(notice)}
        </div>
      )}
      {dialog && (
        <Dialogs
          mode={dialog}
          close={() => setDialog(null)}
          parts={parts}
          engine={engine}
          setEngine={setEngine}
          hasGL={hasGL}
          restore={restore}
        />
      )}
    </>
  )
}
createRoot(document.querySelector('#root')!).render(<Studio />)
