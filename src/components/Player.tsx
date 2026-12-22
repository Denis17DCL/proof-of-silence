import { useEffect, useRef, useState } from 'react'
import { names } from '../lib/collection'
import { address, minutesKey } from '../lib/contract'
let context: AudioContext | undefined
let buffer: AudioBuffer | undefined
function silence() {
  return (buffer ??= new AudioBuffer({
    numberOfChannels: 1,
    length: 30 * 44100,
    sampleRate: 44100,
  }))
}
export function Verify() {
  const [text, set] = useState('')
  function check() {
    try {
      const samples = silence().getChannelData(0)
      let count = 0
      for (const sample of samples) if (sample !== 0) count++
      set(
        '1,323,000 samples checked · ' +
          count +
          ' non-zero' +
          (count === 0 ? ' · ✓ Mathematically verified silence.' : ''),
      )
    } catch {
      set('Audio verification unavailable.')
    }
  }
  return (
    <>
      <button className="link" onClick={check}>
        Verify silence
      </button>
      <output>{text}</output>
    </>
  )
}
export function Rings({ time = 0, k = 0 }: { time?: number; k?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const elapsed = time
    ctx.clearRect(0, 0, 800, 800)
    let t = elapsed * 0.55
    for (let j = 0; j < 62; j++) {
      ctx.beginPath()
      for (let k = 0; k <= 360; k++) {
        let a = (k * Math.PI) / 180,
          r =
            224 +
            j * 1.55 +
            41 * Math.sin(3 * a + j * 0.064 + t) +
            23 * Math.cos(2 * a - j * 0.05 - t) +
            9 * Math.sin(5 * a + t)
        ctx.lineTo(400 + r * Math.cos(a), 400 + r * Math.sin(a))
      }
      ctx.strokeStyle = 'rgba(165,248,220,' + (0.18 + 0.42 * Math.sin(j * 0.05) ** 2) + ')'
      ctx.stroke()
    }
    ctx.fillStyle = '#abf6db'
    ctx.beginPath()
    ctx.arc(400, 400, 6, 0, 7)
    ctx.fill()
  }, [time])
  return (
    <canvas
      ref={ref}
      width="800"
      height="800"
      aria-hidden
      style={{ filter: 'hue-rotate(' + [-40, 235, 0, 160, 90, 245, 265, 0, 212, 36][k] + 'deg)' }}
    />
  )
}
function usePlayback(id?: number) {
  const [time, set] = useState<number | null>(null)
  const stop = useRef(() => {})
  useEffect(() => {
    const end = () => stop.current()
    window.addEventListener('stopSilence', end)
    window.addEventListener('pagehide', end)
    return () => {
      end()
      window.removeEventListener('stopSilence', end)
      window.removeEventListener('pagehide', end)
    }
  }, [id])
  function toggle() {
    if (time !== null) return stop.current()
    window.dispatchEvent(new Event('stopSilence'))
    context ??= new AudioContext()
    void context.resume()
    const source = context.createBufferSource()
    source.buffer = silence()
    source.connect(context.destination)
    const start = performance.now()
    set(0)
    source.start()
    const timer = setInterval(() => set(Math.min(30, (performance.now() - start) / 1000)), 80)
    if (id) {
      const key = 'plays:' + address + ':' + id
      localStorage.setItem(key, String(Number(localStorage.getItem(key)) + 1))
    }
    source.onended = stop.current = () => {
      stop.current = () => {}
      source.onended = null
      source.stop()
      source.disconnect()
      clearInterval(timer)
      set(null)
      const ms = Math.min(30000, Math.round(performance.now() - start))
      if (id) {
        const key = 'silence.ms.' + address + id
        localStorage.setItem(key, String(Number(localStorage.getItem(key)) + ms))
      }
      if (ms)
        fetch('/api/minutes', {
          method: 'POST',
          headers: { 'X-POS-Collection': minutesKey },
          body: String(ms),
          keepalive: true,
        })
          .then(() => window.dispatchEvent(new Event('listened')))
          .catch(() => {})
    }
  }
  return {
    time,
    toggle,
    clock: '00:' + String(Math.floor(time ?? 0)).padStart(2, '0'),
    stop: () => stop.current(),
  }
}
const previews = [
  {
    k: 1,
    title: '4′33″',
    line: 'If we cut 4′33″ down to thirty seconds, could you tell which part we kept?',
    reference: 'John Cage · 4′33″ · 1952',
  },
  { k: 8, line: 'The sound of one hand clapping.' },
  { k: 6, line: 'God’s silence after yet another prayer.' },
  { k: 2, line: 'The silence in a crypto project’s group chat after the token drops 99%.' },
]
function Icon({ action }: { action: 'play' | 'stop' | 'next' | 'previous' }) {
  const path = {
    play: 'M6 3L21 12L6 21Z',
    stop: 'M5 5H19V19H5Z',
    previous: 'M4 5H6V19H4ZM19 5V19L7 12Z',
    next: 'M18 5H20V19H18ZM5 5L17 12L5 19Z',
  }
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d={path[action]} />
    </svg>
  )
}
export function Preview({ history = false }: { history?: boolean }) {
  const tracks = history ? previews.slice(1) : previews
  const Heading = history ? 'h3' : 'h1'
  const [i, set] = useState(0)
  const { time, toggle, clock, stop } = usePlayback()
  const { k, line, title, reference } = tracks[i]
  function move(step: number) {
    stop()
    set((i + step + tracks.length) % tracks.length)
  }
  useEffect(() => {
    if (history) return
    function press(e: KeyboardEvent) {
      if (e.target instanceof HTMLElement && e.target.closest('button,a,summary,input,select'))
        return
      if (e.key === 'Escape') stop()
      if (e.key === 'ArrowLeft') move(-1)
      if (e.key === 'ArrowRight') move(1)
      if (e.code === 'Space') {
        e.preventDefault()
        if (!e.repeat) toggle()
      }
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  })
  return (
    <div className="deck">
      <Rings time={time ?? 0} k={k} />
      <small>
        PREVIEW · 0{i + 1} / 0{tracks.length}
      </small>
      <section aria-live="polite">
        <div>
          <Heading>{time === null ? title || names[k] + ' Silence' : line}</Heading>
          {time === null && <small>30 SEC</small>}
          {time !== null && reference && <small>Reference · {reference}</small>}
        </div>
      </section>
      <aside>
        {clock}
        <i>
          <em style={{ width: ((time ?? 0) / 30) * 100 + '%' }} />
        </i>
        00:30
      </aside>
      <nav>
        <button aria-label="Previous preview" onClick={() => move(-1)}>
          <Icon action="previous" />
        </button>
        <button id="play" aria-label={time === null ? 'Play' : 'Stop'} onClick={toggle}>
          <Icon action={time === null ? 'play' : 'stop'} />
        </button>
        <button aria-label="Next preview" onClick={() => move(1)}>
          <Icon action="next" />
        </button>
      </nav>
      <div className="playerQuote">
        The silence is identical.
        <br />
        <span>The experience is not.</span>
      </div>
    </div>
  )
}
export function Player({
  line,
  id,
  k,
  title,
}: {
  title?: string
  line: string
  id: number
  k: number
}) {
  const { time, toggle, clock } = usePlayback(id)
  return (
    <>
      {k !== 7 && <Rings k={k} />}
      <h3 aria-live="polite">
        {time === null ? title || names[k] + ' Silence' : line || 'Listening to …'}
      </h3>
      <button className="quick" aria-label={time === null ? 'Play' : 'Stop'} onClick={toggle}>
        <Icon action={time === null ? 'play' : 'stop'} />
      </button>
      <small>{clock} / 00:30</small>
    </>
  )
}
