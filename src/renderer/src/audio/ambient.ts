/**
 * Procedural ambient-sound mixer ("white noise" in the original app).
 *
 * Every sound is synthesised with the Web Audio API – no audio files, no
 * licensing, tiny bundle. Each sound is a small node graph feeding its own
 * gain; all gains feed a master gain that can be ducked (e.g. outside focus
 * intervals).
 *
 * To add a sound: write a `build(ctx, out)` function and append it to SOUNDS.
 */

export interface SoundDef {
  id: string
  label: string
  /** Wire nodes into `out`. Return a cleanup function for timers. */
  build: (ctx: AudioContext, out: GainNode, noise: NoiseBank) => () => void
}

interface NoiseBank {
  white: AudioBuffer
  pink: AudioBuffer
  brown: AudioBuffer
}

function makeNoise(ctx: AudioContext, kind: keyof NoiseBank): AudioBuffer {
  const len = ctx.sampleRate * 4
  const buf = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1
      if (kind === 'white') d[i] = w * 0.5
      else if (kind === 'pink') {
        // Paul Kellet's refined pink-noise filter
        b0 = 0.99886 * b0 + w * 0.0555179
        b1 = 0.99332 * b1 + w * 0.0750759
        b2 = 0.969 * b2 + w * 0.153852
        b3 = 0.8665 * b3 + w * 0.3104856
        b4 = 0.55 * b4 + w * 0.5329522
        b5 = -0.7616 * b5 - w * 0.016898
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
        b6 = w * 0.115926
      } else {
        last = (last + 0.02 * w) / 1.02
        d[i] = last * 3.5
      }
    }
  }
  return buf
}

function loop(ctx: AudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.loop = true
  // Random offset so two layers of the same noise don't phase.
  src.start(0, Math.random() * buffer.duration)
  return src
}

function filter(ctx: AudioContext, type: BiquadFilterType, frequency: number, Q = 0.7): BiquadFilterNode {
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = frequency
  f.Q.value = Q
  return f
}

/** Slow sine LFO added onto an AudioParam. */
function lfo(ctx: AudioContext, target: AudioParam, rate: number, depth: number): OscillatorNode {
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.frequency.value = rate
  g.gain.value = depth
  osc.connect(g).connect(target)
  osc.start()
  return osc
}

/** Schedule a callback at random intervals until cleaned up. */
function every(minMs: number, maxMs: number, fn: () => void): () => void {
  let id: ReturnType<typeof setTimeout>
  const next = (): void => {
    id = setTimeout(() => {
      fn()
      next()
    }, minMs + Math.random() * (maxMs - minMs))
  }
  next()
  return () => clearTimeout(id)
}

const chain = (...nodes: AudioNode[]): void => {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1])
}

export const SOUNDS: SoundDef[] = [
  {
    id: 'rain',
    label: 'Rain',
    build: (ctx, out, n) => {
      chain(loop(ctx, n.pink), filter(ctx, 'highpass', 500), filter(ctx, 'lowpass', 7000), out)
      const g = ctx.createGain()
      g.gain.value = 0.25
      chain(loop(ctx, n.white), filter(ctx, 'bandpass', 3500, 0.5), g, out)
      return () => {}
    }
  },
  {
    id: 'storm',
    label: 'Thunderstorm',
    build: (ctx, out, n) => {
      chain(loop(ctx, n.pink), filter(ctx, 'highpass', 400), filter(ctx, 'lowpass', 6000), out)
      const rumble = ctx.createGain()
      rumble.gain.value = 0
      chain(loop(ctx, n.brown), filter(ctx, 'lowpass', 160), rumble, out)
      return every(8000, 22000, () => {
        const t = ctx.currentTime
        rumble.gain.cancelScheduledValues(t)
        rumble.gain.setValueAtTime(0, t)
        rumble.gain.linearRampToValueAtTime(2.2, t + 0.4 + Math.random())
        rumble.gain.exponentialRampToValueAtTime(0.001, t + 5 + Math.random() * 4)
      })
    }
  },
  {
    id: 'wind',
    label: 'Wind',
    build: (ctx, out, n) => {
      const bp = filter(ctx, 'bandpass', 500, 1.2)
      const g = ctx.createGain()
      g.gain.value = 0.7
      chain(loop(ctx, n.brown), bp, g, out)
      lfo(ctx, bp.frequency, 0.07, 250)
      lfo(ctx, g.gain, 0.11, 0.35)
      return () => {}
    }
  },
  {
    id: 'waves',
    label: 'Ocean waves',
    build: (ctx, out, n) => {
      const g = ctx.createGain()
      g.gain.value = 0.55
      const lp = filter(ctx, 'lowpass', 900)
      chain(loop(ctx, n.brown), lp, g, out)
      lfo(ctx, g.gain, 0.09, 0.5)
      lfo(ctx, lp.frequency, 0.09, 500)
      return () => {}
    }
  },
  {
    id: 'stream',
    label: 'Stream',
    build: (ctx, out, n) => {
      const bp = filter(ctx, 'bandpass', 1800, 0.6)
      const g = ctx.createGain()
      g.gain.value = 0.8
      chain(loop(ctx, n.pink), bp, g, out)
      lfo(ctx, bp.frequency, 2.3, 400)
      lfo(ctx, g.gain, 3.1, 0.15)
      return () => {}
    }
  },
  {
    id: 'fire',
    label: 'Fireplace',
    build: (ctx, out, n) => {
      const base = ctx.createGain()
      base.gain.value = 0.6
      chain(loop(ctx, n.brown), filter(ctx, 'lowpass', 400), base, out)
      return every(40, 400, () => {
        const t = ctx.currentTime
        const src = ctx.createBufferSource()
        src.buffer = n.white
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.4 + Math.random() * 0.8, t)
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.02 + Math.random() * 0.05)
        chain(src, filter(ctx, 'highpass', 1500 + Math.random() * 3000), g, out)
        src.start(t, Math.random() * 3, 0.1)
      })
    }
  },
  {
    id: 'birds',
    label: 'Forest birds',
    build: (ctx, out, n) => {
      const leaves = ctx.createGain()
      leaves.gain.value = 0.15
      chain(loop(ctx, n.pink), filter(ctx, 'highpass', 2000), leaves, out)
      return every(700, 3500, () => {
        const t = ctx.currentTime
        const chirps = 1 + Math.floor(Math.random() * 4)
        const f0 = 2500 + Math.random() * 2500
        for (let i = 0; i < chirps; i++) {
          const start = t + i * (0.09 + Math.random() * 0.05)
          const osc = ctx.createOscillator()
          const g = ctx.createGain()
          osc.type = 'sine'
          osc.frequency.setValueAtTime(f0, start)
          osc.frequency.exponentialRampToValueAtTime(f0 * (1.2 + Math.random() * 0.5), start + 0.06)
          g.gain.setValueAtTime(0.0001, start)
          g.gain.exponentialRampToValueAtTime(0.12, start + 0.01)
          g.gain.exponentialRampToValueAtTime(0.0001, start + 0.08)
          chain(osc, g, out)
          osc.start(start)
          osc.stop(start + 0.1)
        }
      })
    }
  },
  { id: 'white', label: 'White noise', build: (ctx, out, n) => (chain(loop(ctx, n.white), out), () => {}) },
  { id: 'pink', label: 'Pink noise', build: (ctx, out, n) => (chain(loop(ctx, n.pink), out), () => {}) },
  { id: 'brown', label: 'Brown noise', build: (ctx, out, n) => (chain(loop(ctx, n.brown), out), () => {}) }
]

const STORAGE_KEY = 'focusforge.ambient'

interface Channel {
  gain: GainNode
  cleanup: () => void
}

/** Singleton mixer – lives for the lifetime of the window, across routes. */
class AmbientMixer {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noise: NoiseBank | null = null
  private channels = new Map<string, Channel>()
  private listeners = new Set<() => void>()
  volumes: Record<string, number>
  masterVolume: number
  private ducked = false

  constructor() {
    const saved = safeParse(localStorage.getItem(STORAGE_KEY))
    this.volumes = saved?.volumes ?? {}
    this.masterVolume = saved?.master ?? 0.8
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  get playing(): boolean {
    return Object.values(this.volumes).some((v) => v > 0)
  }

  private ensure(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.effectiveMaster()
      this.master.connect(this.ctx.destination)
      this.noise = { white: makeNoise(this.ctx, 'white'), pink: makeNoise(this.ctx, 'pink'), brown: makeNoise(this.ctx, 'brown') }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    return this.ctx
  }

  setVolume(id: string, volume: number): void {
    this.volumes = { ...this.volumes, [id]: volume }
    const ctx = this.ensure()
    let ch = this.channels.get(id)
    if (volume > 0 && !ch) {
      const def = SOUNDS.find((s) => s.id === id)
      if (!def) return
      const gain = ctx.createGain()
      gain.gain.value = 0
      gain.connect(this.master!)
      ch = { gain, cleanup: def.build(ctx, gain, this.noise!) }
      this.channels.set(id, ch)
    }
    if (ch) {
      ch.gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.15)
      if (volume === 0) {
        const doomed = ch
        this.channels.delete(id)
        setTimeout(() => {
          doomed.cleanup()
          doomed.gain.disconnect()
        }, 800)
      }
    }
    this.persist()
  }

  setMaster(volume: number): void {
    this.masterVolume = volume
    this.applyMaster()
    this.persist()
  }

  /** Mute everything (e.g. during breaks) without forgetting the mix. */
  setDucked(ducked: boolean): void {
    if (this.ducked === ducked) return
    this.ducked = ducked
    this.applyMaster()
  }

  stopAll(): void {
    for (const id of Object.keys(this.volumes)) if (this.volumes[id] > 0) this.setVolume(id, 0)
  }

  /** Re-create channels saved from a previous session (needs a user gesture). */
  restore(): void {
    for (const [id, v] of Object.entries(this.volumes)) if (v > 0 && !this.channels.has(id)) this.setVolume(id, v)
  }

  private effectiveMaster(): number {
    return this.ducked ? 0 : this.masterVolume
  }

  private applyMaster(): void {
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.effectiveMaster(), this.ctx.currentTime, 0.3)
    this.listeners.forEach((l) => l())
  }

  private persist(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ volumes: this.volumes, master: this.masterVolume }))
    this.listeners.forEach((l) => l())
  }
}

function safeParse(s: string | null): { volumes?: Record<string, number>; master?: number } | null {
  try {
    return s ? JSON.parse(s) : null
  } catch {
    return null
  }
}

export const ambient = new AmbientMixer()
