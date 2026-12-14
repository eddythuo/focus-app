import { memo, useCallback, useEffect, useState } from 'react'
import './App.css'

const STORAGE_KEY = 'stillroom.timer.v1'
const PROGRESS_STORAGE_KEY = 'stillroom.progress.v1'
const SCREEN_TIME_STORAGE_KEY = 'stillroom.screen-time.v1'
const DEFAULT_MINUTES = 25
const MIN_MINUTES = 5
const MAX_MINUTES = 90
const MAX_DAILY_MINUTES = 24 * 60
const MINUTE_MS = 60_000
const WEEKDAY_FORMAT = new Intl.DateTimeFormat('en', { weekday: 'short' })
const REMINDERS_STORAGE_KEY = 'stillroom.reminders.v1'
const TABS = [
  { id: 'home', label: 'Home' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'stats', label: 'Stats' },
  { id: 'settings', label: 'Settings' },
]
const DAYS_OF_WEEK = [
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
  { value: 0, label: 'Sunday', short: 'Sun' },
]

function isReminderValid(reminder) {
  return (
    reminder &&
    typeof reminder.id === 'string' &&
    reminder.id.length > 0 &&
    typeof reminder.title === 'string' &&
    reminder.title.trim().length > 0 &&
    reminder.title.length <= 60 &&
    Array.isArray(reminder.days) &&
    reminder.days.length > 0 &&
    new Set(reminder.days).size === reminder.days.length &&
    reminder.days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) &&
    typeof reminder.time === 'string' &&
    /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(reminder.time) &&
    (reminder.lastDismissedOn == null ||
      (typeof reminder.lastDismissedOn === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(reminder.lastDismissedOn)))
  )
}

function readReminders() {
  try {
    const saved = window.localStorage.getItem(REMINDERS_STORAGE_KEY)
    if (!saved) return { reminders: [], error: '' }

    const reminders = JSON.parse(saved)
    if (Array.isArray(reminders) && reminders.every(isReminderValid)) {
      return { reminders, error: '' }
    }
  } catch {
    return {
      reminders: [],
      error: 'Your saved reminders could not be read.',
    }
  }

  return { reminders: [], error: 'Your saved reminders could not be read.' }
}

function formatReminderTime(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatReminderDays(days) {
  if (days.length === DAYS_OF_WEEK.length) return 'Every day'
  return DAYS_OF_WEEK
    .filter((day) => days.includes(day.value))
    .map((day) => day.short)
    .join(', ')
}

function createReminderId() {
  return globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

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

function readScreenTime() {
  try {
    const saved = window.localStorage.getItem(SCREEN_TIME_STORAGE_KEY)
    if (!saved) return { data: { goalMinutes: null, days: {} }, error: '' }

    const data = JSON.parse(saved)
    const valid =
      data &&
      (data.goalMinutes === null ||
        (Number.isSafeInteger(data.goalMinutes) &&
          data.goalMinutes > 0 &&
          data.goalMinutes <= MAX_DAILY_MINUTES)) &&
      typeof data.days === 'object' &&
      data.days !== null &&
      !Array.isArray(data.days) &&
      Object.entries(data.days).every(
        ([date, minutes]) =>
          /^\d{4}-\d{2}-\d{2}$/.test(date) &&
          Number.isSafeInteger(minutes) &&
          minutes >= 0 &&
          minutes <= MAX_DAILY_MINUTES,
      )

    if (valid) return { data, error: '' }
  } catch {
    return {
      data: { goalMinutes: null, days: {} },
      error: 'Your saved screen-time data could not be read.',
    }
  }

  return {
    data: { goalMinutes: null, days: {} },
    error: 'Your saved screen-time data could not be read.',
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
  const [initialReminders] = useState(readReminders)
  const [initialScreenTime] = useState(readScreenTime)
  const [timer, setTimer] = useState(initial.timer)
  const [progressData, setProgressData] = useState(initialProgress.progress)
  const [reminders, setReminders] = useState(initialReminders.reminders)
  const [screenTimeData, setScreenTimeData] = useState(initialScreenTime.data)
  const [storageError, setStorageError] = useState(initial.error)
  const [progressError, setProgressError] = useState(initialProgress.error)
  const [reminderError, setReminderError] = useState(initialReminders.error)
  const [screenTimeError, setScreenTimeError] = useState(initialScreenTime.error)
  const [reminderFormError, setReminderFormError] = useState('')
  const [screenTimeFormError, setScreenTimeFormError] = useState('')
  const [now, setNow] = useState(Date.now)
  const [reminderNow, setReminderNow] = useState(Date.now)
  const today = new Date(reminderNow)
  const todayKey = localDateKey(today)
  const [activeTab, setActiveTab] = useState('home')
  const [editingReminderId, setEditingReminderId] = useState(null)
  const [reminderForm, setReminderForm] = useState({
    title: 'Focus time',
    time: '09:00',
    days: [],
  })
  const [goalInput, setGoalInput] = useState(
    initialScreenTime.data.goalMinutes?.toString() ?? '',
  )
  const [dailyScreenTimeForm, setDailyScreenTimeForm] = useState(() => ({
    dateKey: todayKey,
    value: initialScreenTime.data.days[todayKey]?.toString() ?? '',
  }))

  const durationMs = timer.durationMinutes * MINUTE_MS
  const elapsedMs = Math.min(
    durationMs,
    timer.elapsedMs + (timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt)),
  )
  const remainingMs = durationMs - elapsedMs
  const isRunning = timer.startedAt !== null
  const isComplete = remainingMs === 0
  const progress = elapsedMs / durationMs
  const dailyScreenTimeInput =
    dailyScreenTimeForm.dateKey === todayKey
      ? dailyScreenTimeForm.value
      : screenTimeData.days[todayKey]?.toString() ?? ''
  const loggedScreenTimeMinutes = screenTimeData.days[todayKey] ?? null
  const screenTimeStatus =
    screenTimeData.goalMinutes === null
      ? 'Set a daily goal to see whether you are under or over.'
      : loggedScreenTimeMinutes === null
        ? 'Log today’s screen time to see whether you are under or over.'
        : loggedScreenTimeMinutes < screenTimeData.goalMinutes
          ? `You’re under by ${screenTimeData.goalMinutes - loggedScreenTimeMinutes} min today.`
          : loggedScreenTimeMinutes > screenTimeData.goalMinutes
            ? `You’re over by ${loggedScreenTimeMinutes - screenTimeData.goalMinutes} min today.`
            : 'You’re right on your goal today.'
  const reminderDate = new Date(reminderNow)
  const reminderDateKey = localDateKey(reminderDate)
  const reminderTime = `${String(reminderDate.getHours()).padStart(2, '0')}:${String(reminderDate.getMinutes()).padStart(2, '0')}`
  const dueReminders = reminders.filter(
    (reminder) =>
      reminder.days.includes(reminderDate.getDay()) &&
      reminder.time <= reminderTime &&
      reminder.lastDismissedOn !== reminderDateKey,
  )

  function saveTimer(nextTimer) {
    setTimer(nextTimer)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextTimer))
      setStorageError('')
    } catch {
      setStorageError('Timer changes could not be saved on this device.')
    }
  }

  function saveReminders(nextReminders) {
    setReminders(nextReminders)
    try {
      window.localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(nextReminders))
      setReminderError('')
    } catch {
      setReminderError('Your reminder changes could not be saved on this device.')
    }
  }

  function saveScreenTime(nextData) {
    setScreenTimeData(nextData)
    try {
      window.localStorage.setItem(SCREEN_TIME_STORAGE_KEY, JSON.stringify(nextData))
      setScreenTimeError('')
    } catch {
      setScreenTimeError('Your screen-time changes could not be saved on this device.')
    }
  }

  function handleGoalSubmit(event) {
    event.preventDefault()
    const goalMinutes = Number(goalInput)

    if (
      goalInput.trim() === '' ||
      !Number.isSafeInteger(goalMinutes) ||
      goalMinutes < 1 ||
      goalMinutes > MAX_DAILY_MINUTES
    ) {
      setScreenTimeFormError('Enter a daily goal between 1 and 1440 minutes.')
      return
    }

    setScreenTimeFormError('')
    saveScreenTime({ ...screenTimeData, goalMinutes })
  }

  function handleDailyScreenTimeSubmit(event) {
    event.preventDefault()
    const minutes = Number(dailyScreenTimeInput)

    if (
      dailyScreenTimeInput.trim() === '' ||
      !Number.isSafeInteger(minutes) ||
      minutes < 0 ||
      minutes > MAX_DAILY_MINUTES
    ) {
      setScreenTimeFormError('Enter today’s screen time between 0 and 1440 minutes.')
      return
    }

    setScreenTimeFormError('')
    saveScreenTime({
      ...screenTimeData,
      days: { ...screenTimeData.days, [todayKey]: minutes },
    })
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
    const refreshReminderTime = () => setReminderNow(Date.now())
    const intervalId = window.setInterval(refreshReminderTime, 15_000)
    document.addEventListener('visibilitychange', refreshReminderTime)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', refreshReminderTime)
    }
  }, [])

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

  function resetReminderForm() {
    setEditingReminderId(null)
    setReminderForm({ title: 'Focus time', time: '09:00', days: [] })
    setReminderFormError('')
  }

  function toggleReminderDay(day) {
    setReminderForm((current) => ({
      ...current,
      days: current.days.includes(day)
        ? current.days.filter((selectedDay) => selectedDay !== day)
        : [...current.days, day],
    }))
    setReminderFormError('')
  }

  function handleReminderSubmit(event) {
    event.preventDefault()
    const title = reminderForm.title.trim()
    const days = [...new Set(reminderForm.days)]

    if (!days.length) {
      setReminderFormError('Choose at least one day for this reminder.')
      return
    }

    if (!title || title.length > 60 || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(reminderForm.time)) {
      setReminderFormError('Enter a reminder name and a valid time.')
      return
    }

    const existing = reminders.find((reminder) => reminder.id === editingReminderId)
    const nextReminder = {
      id: existing?.id ?? createReminderId(),
      title,
      days,
      time: reminderForm.time,
      lastDismissedOn: existing?.lastDismissedOn ?? null,
    }
    const nextReminders = existing
      ? reminders.map((reminder) => (reminder.id === existing.id ? nextReminder : reminder))
      : [...reminders, nextReminder]

    saveReminders(nextReminders.sort((first, second) => first.time.localeCompare(second.time)))
    resetReminderForm()
  }

  function editReminder(reminder) {
    setEditingReminderId(reminder.id)
    setReminderForm({
      title: reminder.title,
      time: reminder.time,
      days: [...reminder.days],
    })
    setReminderFormError('')
  }

  function deleteReminder(reminderId) {
    saveReminders(reminders.filter((reminder) => reminder.id !== reminderId))
    if (editingReminderId === reminderId) resetReminderForm()
  }

  function dismissDueReminder(reminderId) {
    const dateKey = localDateKey(new Date())
    saveReminders(
      reminders.map((reminder) =>
        reminder.id === reminderId
          ? { ...reminder, lastDismissedOn: dateKey }
          : reminder,
      ),
    )
    setReminderNow(Date.now())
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

      {dueReminders.length > 0 && (
        <section
          className="due-reminders"
          aria-label="Due focus reminders"
          aria-live="polite"
        >
          {dueReminders.map((reminder) => (
            <article className="due-reminder" key={reminder.id}>
              <div className="due-reminder-copy">
                <span className="due-reminder-label">A MOMENT FOR YOU</span>
                <h2>{reminder.title}</h2>
                <p>Scheduled for {formatReminderTime(reminder.time)}</p>
              </div>
              <div className="due-reminder-actions">
                <button
                  className="reminder-start-button"
                  type="button"
                  onClick={() => {
                    setActiveTab('home')
                    if (!isRunning) startTimer()
                  }}
                >
                  {isRunning ? 'Return to timer' : 'Start focus'}
                </button>
                <button
                  className="reminder-dismiss-button"
                  type="button"
                  aria-label={`Dismiss ${reminder.title} reminder for today`}
                  onClick={() => dismissDueReminder(reminder.id)}
                >
                  Dismiss
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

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
          <p className="schedule-note">
            Reminders appear here when Stillroom is open. They can’t alert you while the app is closed.
          </p>

          <form className="reminder-form" onSubmit={handleReminderSubmit}>
            <h2>{editingReminderId ? 'Edit reminder' : 'Add a reminder'}</h2>
            <label className="reminder-field">
              <span>Reminder name</span>
              <input
                type="text"
                value={reminderForm.title}
                maxLength={60}
                required
                onChange={(event) => {
                  setReminderForm((current) => ({ ...current, title: event.target.value }))
                  setReminderFormError('')
                }}
              />
            </label>
            <label className="reminder-field">
              <span>Time</span>
              <input
                type="time"
                value={reminderForm.time}
                required
                onChange={(event) => {
                  setReminderForm((current) => ({ ...current, time: event.target.value }))
                  setReminderFormError('')
                }}
              />
            </label>
            <fieldset className="day-picker">
              <legend>Repeat on</legend>
              <div className="day-options">
                {DAYS_OF_WEEK.map((day) => (
                  <label className="day-option" key={day.value} title={day.label}>
                    <input
                      type="checkbox"
                      checked={reminderForm.days.includes(day.value)}
                      onChange={() => toggleReminderDay(day.value)}
                    />
                    <span>{day.short}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {reminderFormError && (
              <p className="form-error" role="alert">{reminderFormError}</p>
            )}
            {reminderError && (
              <p className="form-error" role="status">{reminderError}</p>
            )}
            <div className="reminder-form-actions">
              <button className="primary-button" type="submit">
                {editingReminderId ? 'Save changes' : 'Add reminder'}
              </button>
              {editingReminderId && (
                <button
                  className="reset-button"
                  type="button"
                  onClick={resetReminderForm}
                >
                  Cancel edit
                </button>
              )}
            </div>
          </form>

          <section className="reminder-list" aria-label="Your scheduled reminders">
            <h2>Your reminders</h2>
            {reminders.length === 0 ? (
              <p className="empty-reminders">No reminders yet. Add one above.</p>
            ) : (
              [...reminders]
                .sort((first, second) => first.time.localeCompare(second.time))
                .map((reminder) => (
                  <article className="reminder-item" key={reminder.id}>
                    <div className="reminder-item-copy">
                      <h3>{reminder.title}</h3>
                      <p>
                        <time dateTime={reminder.time}>
                          {formatReminderTime(reminder.time)}
                        </time>
                        <span aria-hidden="true"> · </span>
                        {formatReminderDays(reminder.days)}
                      </p>
                    </div>
                    <div className="reminder-item-actions">
                      <button
                        type="button"
                        onClick={() => editReminder(reminder)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="delete-reminder-button"
                        aria-label={`Delete ${reminder.title} reminder`}
                        onClick={() => deleteReminder(reminder.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))
            )}
          </section>
        </section>
      )}

      {activeTab === 'stats' && (
        <section className="secondary-screen stats-screen" aria-labelledby="stats-title">
          <p className="eyebrow">SMALL MOMENTS ADD UP</p>
          <h1 id="stats-title">Your rhythm.</h1>
          <ProgressPanel days={progressData.days} todayKey={todayKey} />
          <section className="screen-time-panel" aria-labelledby="screen-time-title">
            <div className="progress-heading">
              <h2 id="screen-time-title">Daily screen time</h2>
              <span>Manual log</span>
            </div>
            <p className="screen-time-note">
              Stillroom does not track device usage. Enter your own daily total.
            </p>
            <p className="screen-time-status" role="status">{screenTimeStatus}</p>
            <form className="screen-time-form" onSubmit={handleGoalSubmit}>
              <label className="screen-time-field">
                <span>Daily goal (minutes)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max={MAX_DAILY_MINUTES}
                  step="1"
                  value={goalInput}
                  required
                  onChange={(event) => {
                    setGoalInput(event.target.value)
                    setScreenTimeFormError('')
                  }}
                />
              </label>
              <button className="primary-button screen-time-save-button" type="submit">
                Save goal
              </button>
            </form>
            <form className="screen-time-form" onSubmit={handleDailyScreenTimeSubmit}>
              <label className="screen-time-field">
                <span>Today’s total (minutes)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max={MAX_DAILY_MINUTES}
                  step="1"
                  value={dailyScreenTimeInput}
                  required
                  onChange={(event) => {
                    setDailyScreenTimeForm({ dateKey: todayKey, value: event.target.value })
                    setScreenTimeFormError('')
                  }}
                />
              </label>
              <button className="primary-button screen-time-save-button" type="submit">
                Save today’s time
              </button>
            </form>
            {screenTimeFormError && (
              <p className="form-error" role="alert">{screenTimeFormError}</p>
            )}
            {screenTimeError && (
              <p className="form-error" role="alert">{screenTimeError}</p>
            )}
          </section>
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
            <p>More ways to make it yours will be available here in future updates.</p>
          </div>
        </section>
      )}

      {(storageError ||
        progressError ||
        (reminderError && activeTab !== 'schedule') ||
        (screenTimeError && activeTab !== 'stats')) && (
        <div className="app-errors" role="status">
          {storageError && <p className="storage-message">{storageError}</p>}
          {progressError && <p className="storage-message">{progressError}</p>}
          {reminderError && activeTab !== 'schedule' && (
            <p className="storage-message">{reminderError}</p>
          )}
          {screenTimeError && activeTab !== 'stats' && (
            <p className="storage-message">{screenTimeError}</p>
          )}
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
