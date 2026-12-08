import { createRoot } from 'react-dom/client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, CircleHelp, FlaskConical, Layers3, LayoutGrid } from 'lucide-react'
import { Field, W, H } from './graphics/field'
import { pigments, sample, type Portion } from './color'
import { MixAnalysis } from './MixAnalysis'
import { PigmentControls } from './PigmentControls'
import { Surface, type Tool, type Engine, type DropCue } from './Surface'
import { Dialogs } from './Dialogs'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './style.css'
function Logo() {
  return (
    <span className="logo" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  )
}
function App() {
  const [field] = useState(() => {
      const f = new Field()
      f.seed()
      return f
    }),
    draw = useRef(() => {}),
    cue = useRef<DropCue>(() => {})
  const [parts, setParts] = useState<Portion[]>(sample.map((p) => ({ ...p })))
  const [hex, setHex] = useState<string | null>(pigments[0][0])
  const [tool, setTool] = useState<Tool>('mix'),
    [engine, setEngine] = useState<Engine>('webgl'),
    [hasGL, setHasGL] = useState(true)
  const [dialog, setDialog] = useState<'lab' | 'guide' | null>(null),
    [notice, setNotice] = useState('')
  const index = useRef(0)
  const fallback = useCallback(() => {
    setEngine('canvas')
    setHasGL(false)
    setNotice('WebGL unavailable · Canvas 2D active')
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
      if (e.key === '2') setTool('pour')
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
  const deposit = (x: number, y: number, g: number) => {
    if (!hex) {
      setNotice('Enter a valid HEX code to pour')
      return
    }
    field.deposit(x, y, hex, g)
    cue.current(x, y, hex)
    setParts((old) => {
      const p = old.find((v) => v.hex === hex)
      return p
        ? old.map((v) => (v === p ? { hex, grams: Math.round((v.grams + g) * 10) / 10 } : v))
        : [...old, { hex, grams: g }]
    })
    draw.current()
  }
  const reset = () => {
    field.clear()
    index.current = 0
    setParts([])
    draw.current()
    setNotice('Palette cleared')
  }
  const restore = () => {
    field.seed()
    setParts(sample.map((p) => ({ ...p })))
    index.current = 0
    draw.current()
  }
  const dispense = (grams: number) => {
    const n = index.current++,
      a = n * 2.4
    deposit(W * (0.5 + 0.15 * Math.cos(a)), H * (0.48 + 0.13 * Math.sin(a)), grams)
  }
  return (
    <>
      <header className="top">
        <div className="top-inner">
          <div className="brand">
            <Logo />
            Pigment<span>Lab</span>
          </div>
          <span className="nav-separator" />
          <nav>
            <button className="nav-active" onClick={() => setDialog(null)}>
              <LayoutGrid />
              Workspace
            </button>
            <button onClick={() => setDialog('lab')}>
              <FlaskConical />
              Render lab
            </button>
          </nav>
          <button aria-label="Studio guide" className="help" onClick={() => setDialog('guide')}>
            <CircleHelp />
            <span>Studio guide</span>
          </button>
        </div>
      </header>
      <main>
        <div className="intro">
          <div>
            <div className="eyebrow">
              <i /> DIGITAL PIGMENT STUDIO
            </div>
            <h1>
              Paint Mixer<span>.</span>
            </h1>
            <p>안료를 고르고 스파출라로 섞어 나만의 색을 만들어 보세요.</p>
          </div>
          <div className="engine-control">
            <span className="mini-label">
              <Activity />
              RENDER ENGINE
            </span>
            <div className="seg">
              {(['webgl', 'canvas'] as const).map((e) => (
                <button
                  key={e}
                  aria-pressed={engine === e}
                  disabled={e === 'webgl' && !hasGL}
                  onClick={() => setEngine(e)}
                  className={engine === e ? 'active' : ''}
                >
                  {engine === e && <i />}
                  {e === 'webgl' ? 'WebGL' : 'Canvas 2D'}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="bench">
          <Surface
            cue={cue}
            field={field}
            engine={engine}
            draw={draw}
            onFallback={fallback}
            tool={tool}
            setTool={setTool}
            total={total}
            onDrop={deposit}
            reset={reset}
          />
          <PigmentControls onPick={setHex} onDispense={dispense} setNotice={setNotice} />
        </div>
        <MixAnalysis parts={parts} total={total} setNotice={setNotice} />{' '}
        <footer>
          <span>
            <Layers3 />
            Digital pigment approximation
          </span>
          <span>Kubelka–Munk model</span>
        </footer>
      </main>
      {notice && (
        <div role="status" className="toast">
          {notice}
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
createRoot(document.querySelector('#root')!).render(<App />)
