import { useSyncExternalStore } from 'react'
import { ambient, SOUNDS } from '../audio/ambient'
import { Icon } from '../components/Icon'
import { dispatch, useData } from '../state/store'
import { tr } from '../features/i18n'

let version = 0
ambient.subscribe(() => (version += 1))
const subscribe = (cb: () => void): (() => void) => ambient.subscribe(cb)

/** Ambient sound mixer: layer any number of sounds, each with its own volume. */
export function SoundsView() {
  useSyncExternalStore(subscribe, () => version)
  const settings = useData().settings

  return (
    <div className="sounds-view">
      <header className="view-head">
        <div className="view-title">
          <h1>{tr("Sounds")}</h1>
          <span className="view-sub">{tr("Mix ambient sounds to block out distractions. Everything is generated live — no downloads.")}</span>
        </div>
        <button className="btn" onClick={() => ambient.stopAll()} disabled={!ambient.playing}>
          <Icon name="stop" size={14} />{' '}{tr("Stop all")}
        </button>
      </header>

      <div className="sound-master">
        <Icon name="sound" />
        <label>
          {tr("Master volume")}
          <input type="range" min={0} max={1} step={0.01} value={ambient.masterVolume} onChange={(e) => ambient.setMaster(Number(e.target.value))} />
        </label>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={settings.ambientOnlyDuringFocus}
            onChange={(e) => void dispatch({ type: 'settings/update', patch: { ambientOnlyDuringFocus: e.target.checked } })}
          />
          {tr("Only play while a focus interval is running")}
        </label>
      </div>

      <div className="sound-grid">
        {SOUNDS.map((s) => {
          const v = ambient.volumes[s.id] ?? 0
          return (
            <div key={s.id} className={v > 0 ? 'sound-card on' : 'sound-card'}>
              <button className="sound-toggle" aria-pressed={v > 0} onClick={() => ambient.setVolume(s.id, v > 0 ? 0 : 0.5)}>
                <SoundGlyph id={s.id} />
                <span>{tr(s.label)}</span>
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={v}
                aria-label={`${tr(s.label)} – ${tr('volume')}`}
                onChange={(e) => ambient.setVolume(s.id, Number(e.target.value))}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}

const GLYPHS: Record<string, string> = {
  rain: 'M8 13v3M12 15v3M16 13v3M7 10a5 5 0 0 1 9.6-2A3.5 3.5 0 1 1 17 15H7a3 3 0 0 1 0-5z',
  storm: 'M7 15a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.5 3.5 0 0 1 17 15M12 13l-2 4h4l-2 4',
  wind: 'M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8',
  waves: 'M2 10c3 0 3-2 5-2s2 2 5 2 3-2 5-2 2 2 5 2M2 15c3 0 3-2 5-2s2 2 5 2 3-2 5-2 2 2 5 2',
  stream: 'M4 6c4 0 4 4 8 4s4-4 8-4M4 12c4 0 4 4 8 4s4-4 8-4M4 18h16',
  fire: 'M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-3-2 2-3 4-3 7a6 6 0 0 0 6 6z',
  birds: 'M3 9c2-2 4-2 6 0 2-2 4-2 6 0M10 15c2-2 4-2 6 0 2-2 4-2 6 0',
  white: 'M3 12h2l1-4 2 8 2-10 2 12 2-8 2 6 2-4 1 0h2',
  pink: 'M3 12h3l2-5 3 10 3-8 2 5 1-2h4',
  brown: 'M3 13c2 0 3-3 5-3s3 4 5 4 3-3 5-3 2 1 3 2'
}

function SoundGlyph({ id }: { id: string }) {
  return (
    <svg width={36} height={36} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={GLYPHS[id] ?? GLYPHS.white} />
    </svg>
  )
}
