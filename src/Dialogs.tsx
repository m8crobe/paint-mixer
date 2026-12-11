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
          {mode === 'lab' ? 'GRAPHICS EXPERIMENT' : 'WORKSPACE GUIDE'}
        </span>
        <button onClick={close} className="icon-button" aria-label="Close dialog">
          <X />
        </button>
      </div>
      <h2>{mode === 'lab' ? 'Render lab' : 'Studio guide'}</h2>
      {mode === 'lab' ? (
        <>
          <p>동일한 물감 표면에서 엔진을 전환하고 같은 경로를 드래그해 보세요.</p>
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
                <small>
                  {e === 'canvas' ? 'CPU 높이 조명 · 직선 밀기' : '셰이더 광택 · 전단 변형'}
                </small>
              </span>
              <i>{engine === e ? 'Active' : e === 'webgl' && !hasGL ? 'Unavailable' : 'Select'}</i>
            </button>
          ))}
          <h3>Mixing models</h3>
          <div className="models">
            {(['km', 'geometric'] as const).map((m) => {
              const h = mix(parts, m)
              return (
                <div key={m}>
                  <i style={{ background: h ?? 'transparent' }} />
                  <span>
                    {m === 'km' ? 'Kubelka–Munk' : 'Geometric mean'}
                    <b>{h ?? '—'}</b>
                  </span>
                </div>
              )
            })}
          </div>
          <p className="note">두 값은 현재 배합을 완전히 섞었을 때의 디지털 근사치입니다.</p>
        </>
      ) : (
        <>
          <div className="guide-row">
            <Droplets />
            <span>
              <b>Select a pigment</b>
              <small>
                색상환 또는 HEX·RGB로 색을 선택하세요. Save 버튼으로 사용자 팔레트에 저장합니다.
              </small>
            </span>
          </div>
          <div className="guide-row">
            <Scale />
            <span>
              <b>Dispense paint</b>
              <small>
                중량을 입력하고 Dispense paint를 누른 뒤 원하는 위치를 클릭하세요. Dropper는 한
                방울에 0.1 g입니다.
              </small>
            </span>
          </div>
          <div className="guide-row">
            <Hand />
            <span>
              <b>Mix with the spatula</b>
              <small>
                Spatula를 선택해 색 경계를 가로질러 드래그하세요. 아래에서 전체 배합의 예상 색과
                비율을 확인할 수 있습니다.
              </small>
            </span>
          </div>
          <button
            className="primary"
            onClick={() => {
              restore()
              close()
            }}
          >
            Load sample palette
          </button>
        </>
      )}
    </dialog>
  )
}
