import { useMessages } from './preferences'
import { useEffect, useRef } from 'react'
import { X, Layers3, Droplets, Hand, Scale } from 'lucide-react'
import { mix, type Portion } from './color'
import type { Engine } from './Surface'
type Props = {
  mode: 'lab' | 'guide'
  close: () => void
  engine: Engine
  setEngine: (e: Engine) => void
  hasGL: boolean
  parts: Portion[]
  restore: () => void
}
export function Dialogs({ mode, close, engine, setEngine, hasGL, parts, restore }: Props) {
  const { t } = useMessages()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-head">
        <span className="eyebrow">
          <i />
          {t(mode === 'lab' ? 'experiment' : 'workspace')}
        </span>
        <button onClick={close} className="icon-button" aria-label={t('close')}>
          <X />
        </button>
      </div>
      <h2>{t(mode)}</h2>
      {mode === 'lab' ? (
        <>
          <p>{t('compare')}</p>
          {(['canvas', 'webgl'] as const).map((e) => (
            <button
              key={e}
              className={'lab-option ' + (engine === e ? 'selected' : '')}
              aria-label={e === 'canvas' ? 'Canvas 2D' : 'WebGL'}
              aria-pressed={engine === e}
              disabled={e === 'webgl' && !hasGL}
              onClick={() => setEngine(e)}
            >
              <Layers3 />
              <span>
                <b>{e === 'canvas' ? 'Canvas 2D' : 'WebGL 2'}</b>
                <small>{t(e === 'canvas' ? 'cpu' : 'gpu')}</small>
              </span>
              <i>
                {t(engine === e ? 'active' : e === 'webgl' && !hasGL ? 'unavailable' : 'select')}
              </i>
            </button>
          ))}
          <h3>{t('models')}</h3>
          <div className="models">
            {(['km', 'geometric'] as const).map((m) => {
              const h = mix(parts, m)
              return (
                <div key={m}>
                  <i style={{ background: h ?? 'transparent' }} />
                  <span>
                    {m === 'km' ? 'Kubelka–Munk' : t('mean')}
                    <b>{h ?? '—'}</b>
                  </span>
                </div>
              )
            })}
          </div>
          <p className="note">{t('note')}</p>
        </>
      ) : (
        <>
          {(
            [
              [Droplets, 'choose', 'chooseHelp'],
              [Scale, 'add', 'addHelp'],
              [Hand, 'blend', 'blendHelp'],
            ] as const
          ).map(([Icon, title, help]) => (
            <div key={title} className="guide-row">
              <Icon />
              <span>
                <b>{t(title)}</b>
                <small>{t(help)}</small>
              </span>
            </div>
          ))}
          <button
            className="primary"
            onClick={() => {
              restore()
              close()
            }}
          >
            {t('load')}
          </button>
        </>
      )}
    </dialog>
  )
}
