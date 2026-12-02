/**
 * A soft synthesized bell played when an interval ends. Two different
 * motifs: rising for "break time", falling for "back to focus".
 */
let ctx: AudioContext | null = null

export function playChime(kind: 'toBreak' | 'toFocus', volume = 0.6): void {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  const notes = kind === 'toBreak' ? [659.25, 783.99, 1046.5] : [1046.5, 783.99, 659.25]
  const t0 = ctx.currentTime + 0.02
  notes.forEach((freq, i) => {
    const start = t0 + i * 0.22
    for (const [mult, amp] of [[1, 1], [2.01, 0.3], [3.98, 0.12]] as const) {
      const osc = ctx!.createOscillator()
      const g = ctx!.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq * mult
      g.gain.setValueAtTime(0.0001, start)
      g.gain.exponentialRampToValueAtTime(0.25 * volume * amp, start + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, start + 1.4)
      osc.connect(g).connect(ctx!.destination)
      osc.start(start)
      osc.stop(start + 1.5)
    }
  })
}
