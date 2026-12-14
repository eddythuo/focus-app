import { useEffect, useState } from 'react'
import './App.css'

const STORAGE_KEY = 'stillroom.timer.v1'
const DEFAULT_MINUTES = 25
const MIN_MINUTES = 5
const MAX_MINUTES = 90
const MINUTE_MS = 60_000

function readTimer() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (!saved) {
      return {
        timer: { durationMinutes: DEFAULT_MINUTES, elapsedMs: 0, startedAt: null },
        error: '',
      }
    }

    const timer = JSON.parse(saved)
    const valid =
      Number.isInteger(timer.durationMinutes) &&
      timer.durationMinutes >= MIN_MINUTES &&
      timer.durationMinutes <= MAX_MINUTES &&
      Number.isFinite(timer.elapsedMs) &&
      timer.elapsedMs >= 0 &&
      (timer.startedAt === null ||
        (Number.isFinite(timer.startedAt) && timer.startedAt > 0))

    if (valid) return { timer, error: '' }
  } catch {
    return {
      timer: { durationMinutes: DEFAULT_MINUTES, elapsedMs: 0, startedAt: null },
      error: 'Your saved timer could not be read. Starting a fresh timer.',
    }
  }

  return {
    timer: { durationMinutes: DEFAULT_MINUTES, elapsedMs: 0, startedAt: null },
    error: 'Your saved timer could not be read. Starting a fresh timer.',
  }
}

function formatTime(milliseconds) {
  const totalSeconds = Math.ceil(milliseconds / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function App() {
  const [initial] = useState(readTimer)
  const [timer, setTimer] = useState(initial.timer)
  const [storageError, setStorageError] = useState(initial.error)
  const [now, setNow] = useState(Date.now)

  const durationMs = timer.durationMinutes * MINUTE_MS
  const elapsedMs = Math.min(
    durationMs,
    timer.elapsedMs + (timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt)),
  )
  const remainingMs = durationMs - elapsedMs
  const isRunning = timer.startedAt !== null
  const isComplete = remainingMs === 0
  const progress = elapsedMs / durationMs

  function saveTimer(nextTimer) {
    setTimer(nextTimer)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextTimer))
      setStorageError('')
    } catch {
      setStorageError('Timer changes could not be saved on this device.')
    }
  }

  useEffect(() => {
    if (!isRunning) return undefined

    const updateTime = () => setNow(Date.now())
    const intervalId = window.setInterval(updateTime, 1000)
    document.addEventListener('visibilitychange', updateTime)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', updateTime)
    }
  }, [isRunning])

  useEffect(() => {
    if (!isRunning) return undefined

    const remaining = Math.max(
      0,
      timer.durationMinutes * MINUTE_MS -
        timer.elapsedMs -
        Math.max(0, Date.now() - timer.startedAt),
    )
    const timeoutId = window.setTimeout(() => {
      saveTimer({
        ...timer,
        elapsedMs: timer.durationMinutes * MINUTE_MS,
        startedAt: null,
      })
    }, remaining)

    return () => window.clearTimeout(timeoutId)
  }, [isRunning, timer])

  function startTimer() {
    saveTimer({
      ...timer,
      elapsedMs: isComplete ? 0 : timer.elapsedMs,
      startedAt: Date.now(),
    })
    setNow(Date.now())
  }

  function pauseTimer() {
    const elapsed = Math.min(
      durationMs,
      timer.elapsedMs + Math.max(0, Date.now() - timer.startedAt),
    )
    saveTimer({ ...timer, elapsedMs: elapsed, startedAt: null })
    setNow(Date.now())
  }

  function resetTimer() {
    saveTimer({ ...timer, elapsedMs: 0, startedAt: null })
    setNow(Date.now())
  }

  function changeDuration(delta) {
    saveTimer({
      ...timer,
      durationMinutes: Math.min(
        MAX_MINUTES,
        Math.max(MIN_MINUTES, timer.durationMinutes + delta),
      ),
      elapsedMs: 0,
    })
  }

  const status = isRunning
    ? 'Your time is yours'
    : isComplete
      ? 'Session complete'
      : timer.elapsedMs > 0
        ? 'Paused, right where you left it'
        : 'A little space to think'

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Stillroom home">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>
          <span>stillroom</span>
        </a>
        <span className="today-label">YOUR QUIET SPACE</span>
      </header>

      <section className="focus-screen" aria-labelledby="page-title">
        <div className="intro">
          <p className="eyebrow">ONE THING AT A TIME</p>
          <h1 id="page-title">Make room<br />for focus.</h1>
          <p className="intro-copy">
            Settle in, take a breath, and give this moment your attention.
          </p>
        </div>

        <div className="timer-card">
          <p className="timer-status" aria-live="polite">
            <span className={`status-dot${isRunning ? ' is-running' : ''}`} />
            {status}
          </p>

          <div
            className="timer-dial"
            role="timer"
            aria-label={`${formatTime(remainingMs)} remaining`}
          >
            <svg className="dial-svg" viewBox="0 0 240 240" aria-hidden="true">
              <circle className="dial-track" cx="120" cy="120" r="108" />
              <circle
                className="dial-progress"
                cx="120"
                cy="120"
                r="108"
                style={{
                  strokeDashoffset: `${2 * Math.PI * 108 * (1 - progress)}`,
                }}
              />
            </svg>
            <div className="dial-content">
              <span className="time-readout">{formatTime(remainingMs)}</span>
              <span className="time-caption">
                {isComplete ? 'WELL DONE' : 'MINUTES OF CALM'}
              </span>
            </div>
          </div>

          <div className="duration-control" aria-label="Session length">
            <button
              className="duration-button"
              type="button"
              aria-label="Shorten session by 5 minutes"
              disabled={isRunning || timer.durationMinutes <= MIN_MINUTES}
              onClick={() => changeDuration(-5)}
            >
              −
            </button>
            <span><strong>{timer.durationMinutes}</strong> min session</span>
            <button
              className="duration-button"
              type="button"
              aria-label="Lengthen session by 5 minutes"
              disabled={isRunning || timer.durationMinutes >= MAX_MINUTES}
              onClick={() => changeDuration(5)}
            >
              +
            </button>
          </div>

          <div className="timer-actions">
            {isRunning ? (
              <button className="primary-button" type="button" onClick={pauseTimer}>
                <span className="pause-icon" aria-hidden="true" />
                Pause session
              </button>
            ) : (
              <button className="primary-button" type="button" onClick={startTimer}>
                <span className="play-icon" aria-hidden="true" />
                {isComplete ? 'Begin again' : timer.elapsedMs > 0 ? 'Continue session' : 'Begin session'}
              </button>
            )}
            {(timer.elapsedMs > 0 || isComplete) && (
              <button className="reset-button" type="button" onClick={resetTimer}>
                Start over
              </button>
            )}
          </div>
        </div>

        <p className="gentle-note">
          Your timer keeps its place if you step away.
          <span> Stillroom can’t block other apps or promise alerts while closed.</span>
        </p>

        {storageError && <p className="storage-message" role="status">{storageError}</p>}
      </section>

      <footer className="bottom-note">
        <span className="footer-spark" aria-hidden="true">✳</span>
        <span>Small moments add up.</span>
      </footer>
    </main>
  )
}

export default App
