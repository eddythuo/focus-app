import { memo, useCallback, useEffect, useState } from 'react'
import './App.css'

const STORAGE_KEY = 'stillroom.timer.v1'
const PROGRESS_STORAGE_KEY = 'stillroom.progress.v1'
const DEFAULT_MINUTES = 25
const MIN_MINUTES = 5
const MAX_MINUTES = 90
const MINUTE_MS = 60_000
const WEEKDAY_FORMAT = new Intl.DateTimeFormat('en', { weekday: 'short' })
const TABS = [
  { id: 'home', label: 'Home' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'stats', label: 'Stats' },
  { id: 'settings', label: 'Settings' },
]

function localDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function readProgress() {
  try {
    const saved = window.localStorage.getItem(PROGRESS_STORAGE_KEY)
    if (!saved) return { progress: { days: {} }, error: '' }

    const progress = JSON.parse(saved)
    const valid =
      progress &&
      typeof progress.days === 'object' &&
      progress.days !== null &&
      !Array.isArray(progress.days) &&
      Object.entries(progress.days).every(
        ([date, minutes]) =>
          /^\d{4}-\d{2}-\d{2}$/.test(date) &&
          Number.isSafeInteger(minutes) &&
          minutes >= 0,
      )

    if (valid) return { progress, error: '' }
  } catch {
    return {
      progress: { days: {} },
      error: 'Your saved progress could not be read. New progress will start fresh.',
    }
  }

  return {
    progress: { days: {} },
    error: 'Your saved progress could not be read. New progress will start fresh.',
  }
}

function getCurrentStreak(days, today) {
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (!days[localDateKey(cursor)]) cursor.setDate(cursor.getDate() - 1)

  let streak = 0
  while (days[localDateKey(cursor)]) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

function getWeek(days, today) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)
    const key = localDateKey(date)
    return {
      key,
      label: WEEKDAY_FORMAT.format(date),
      minutes: days[key] ?? 0,
      isToday: key === localDateKey(today),
    }
  })
}

const ProgressPanel = memo(function ProgressPanel({ days, todayKey }) {
  const [year, month, dayOfMonth] = todayKey.split('-').map(Number)
  const today = new Date(year, month - 1, dayOfMonth)
  const weeklyDays = getWeek(days, today)
  const weeklyMinutes = weeklyDays.reduce((total, day) => total + day.minutes, 0)
  const bestWeekDay = Math.max(0, ...weeklyDays.map((day) => day.minutes))
  const totalXp = Object.values(days).reduce((total, minutes) => total + minutes, 0)
  const currentStreak = getCurrentStreak(days, today)

  return (
    <section className="progress-panel" aria-label="Your focus progress">
      <div className="progress-heading">
        <h2>Your progress</h2>
        <span>This week</span>
      </div>
      <div className="progress-summary">
        <article className="progress-stat">
          <span className="stat-number">{currentStreak}</span>
          <span className="stat-label">Day streak</span>
        </article>
        <article className="progress-stat">
          <span className="stat-number">{totalXp.toLocaleString()} <small>XP</small></span>
          <span className="stat-label">Total earned</span>
        </article>
      </div>
      <div className="weekly-heading">
        <span><strong>{weeklyMinutes}</strong> focus min</span>
        <span>1 XP per completed minute</span>
      </div>
      <div
        className="week-chart"
        role="img"
        aria-label={`This week: ${weeklyMinutes} focus minutes. ${weeklyDays.map((weekDay) => `${weekDay.label}: ${weekDay.minutes} minutes`).join(', ')}`}
      >
        {weeklyDays.map((weekDay) => (
          <div className="week-day" key={weekDay.key}>
            <div className="week-bar-track">
              <span
                className={`week-bar${weekDay.isToday ? ' is-today' : ''}`}
                style={{
                  height: bestWeekDay
                    ? `${Math.max(8, (weekDay.minutes / bestWeekDay) * 100)}%`
                    : '4%',
                }}
              />
            </div>
            <span className={`week-label${weekDay.isToday ? ' is-today' : ''}`}>
              {weekDay.label}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
})

function TabIcon({ name }) {
  const paths = {
    home: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />,
    schedule: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    stats: <><path d="M4 20V11M10 20V5M16 20v-7M22 20H2" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7-.2.1a8 8 0 0 1-1.5.9l-.2.1-.3 1.8h-2.8l-.3-1.8-.2-.1a8 8 0 0 1-1.5-.9l-.2-.1-1.7.7-1.4-2.4 1.4-1.1.1-.2a8 8 0 0 1 0-1.8l-.1-.2-1.4-1.1 1.4-2.4 1.7.7.2-.1a8 8 0 0 1 1.5-.9l.2-.1.3-1.8h2.8l.3 1.8.2.1a8 8 0 0 1 1.5.9l.2.1 1.7-.7 1.4 2.4-1.4 1.1-.1.2a8 8 0 0 1 0 1.8z" /></>,
  }

  return (
    <svg
      className="tab-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

function SparkIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true">
      <path
        fill="currentColor"
        d="m8 1 1.7 5.3L15 8l-5.3 1.7L8 15 6.3 9.7 1 8l5.3-1.7L8 1Z"
      />
    </svg>
  )
}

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
  const [initialProgress] = useState(readProgress)
  const [timer, setTimer] = useState(initial.timer)
  const [progressData, setProgressData] = useState(initialProgress.progress)
  const [storageError, setStorageError] = useState(initial.error)
  const [progressError, setProgressError] = useState(initialProgress.error)
  const [now, setNow] = useState(Date.now)
  const [activeTab, setActiveTab] = useState('home')

  const durationMs = timer.durationMinutes * MINUTE_MS
  const elapsedMs = Math.min(
    durationMs,
    timer.elapsedMs + (timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt)),
  )
  const remainingMs = durationMs - elapsedMs
  const isRunning = timer.startedAt !== null
  const isComplete = remainingMs === 0
  const progress = elapsedMs / durationMs
  const today = new Date(now)
  const todayKey = localDateKey(today)

  function saveTimer(nextTimer) {
    setTimer(nextTimer)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextTimer))
      setStorageError('')
    } catch {
      setStorageError('Timer changes could not be saved on this device.')
    }
  }

  const recordCompletedSession = useCallback((minutes) => {
    const dateKey = localDateKey(new Date())
    const days = {
      ...progressData.days,
      [dateKey]: (progressData.days[dateKey] ?? 0) + minutes,
    }
    const nextProgress = { days }
    setProgressData(nextProgress)
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(nextProgress))
      setProgressError('')
    } catch {
      setProgressError('Your completed session could not be saved to progress.')
    }
  }, [progressData])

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
      recordCompletedSession(timer.durationMinutes)
      saveTimer({
        ...timer,
        elapsedMs: timer.durationMinutes * MINUTE_MS,
        startedAt: null,
      })
    }, remaining)

    return () => window.clearTimeout(timeoutId)
  }, [isRunning, recordCompletedSession, timer])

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
        <a className="brand" href={import.meta.env.BASE_URL} aria-label="Stillroom home">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>
          <span>stillroom</span>
        </a>
        <span className="today-label">YOUR QUIET SPACE</span>
      </header>

      {activeTab === 'home' && (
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
        </section>
      )}

      {activeTab === 'schedule' && (
        <section className="secondary-screen" aria-labelledby="schedule-title">
          <p className="eyebrow">GENTLE NUDGES</p>
          <h1 id="schedule-title">Schedule</h1>
          <div className="placeholder-card">
            <span className="placeholder-mark" aria-hidden="true">◷</span>
            <h2>Reminders are next</h2>
            <p>Scheduled focus reminders will be added here in the next step.</p>
          </div>
        </section>
      )}

      {activeTab === 'stats' && (
        <section className="secondary-screen stats-screen" aria-labelledby="stats-title">
          <p className="eyebrow">SMALL MOMENTS ADD UP</p>
          <h1 id="stats-title">Your rhythm.</h1>
          <ProgressPanel days={progressData.days} todayKey={todayKey} />
        </section>
      )}

      {activeTab === 'settings' && (
        <section className="secondary-screen" aria-labelledby="settings-title">
          <p className="eyebrow">MAKE IT YOURS</p>
          <h1 id="settings-title">Settings</h1>
          <div className="placeholder-card">
            <span className="placeholder-mark">
              <SparkIcon className="placeholder-spark" />
            </span>
            <h2>More ways to make it yours</h2>
            <p>The manual daily screen-time goal and other settings are still to come.</p>
          </div>
        </section>
      )}

      {(storageError || progressError) && (
        <div className="app-errors" role="status">
          {storageError && <p className="storage-message">{storageError}</p>}
          {progressError && <p className="storage-message">{progressError}</p>}
        </div>
      )}

      <footer className="bottom-note">
        <SparkIcon className="footer-spark" />
        <span>Small moments add up.</span>
      </footer>

      <nav className="bottom-tabs" aria-label="Main navigation">
        {TABS.map((tab) => (
          <button
            className={`bottom-tab${activeTab === tab.id ? ' is-active' : ''}`}
            type="button"
            key={tab.id}
            aria-current={activeTab === tab.id ? 'page' : undefined}
            onClick={() => setActiveTab(tab.id)}
          >
            <TabIcon name={tab.id} />
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>
    </main>
  )
}

export default App
