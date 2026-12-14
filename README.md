# Stillroom

Stillroom is a mobile-first focus app, designed for Safari on iPhone.

## Current feature

The focus timer supports 5 to 90 minute sessions, pause/resume, and reset. Its
session length and timestamps are saved in localStorage. Remaining time is
calculated from the saved start time, so it catches up after Safari suspends
the page while the screen is locked.

Safari cannot use this timer to block other apps, and a web page cannot
guarantee an alert while it is closed. The timer currently runs without
background notifications.

The production app includes a web manifest and a small service worker. It
caches the app shell for offline reloads and caches fingerprinted JavaScript
and CSS assets for repeat visits. The timer only refreshes its clock while a
session is running, once per second; elapsed time still comes from timestamps.

## Run locally

```sh
npm install
npm run dev
```

The timer is the first increment. Streaks and progress, in-app reminders, and
manual screen-time goals will be added in separate steps.
