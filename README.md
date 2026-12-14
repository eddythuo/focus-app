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

## Focus progress

Completed focus sessions add their duration in minutes to local progress and
earn one XP per completed minute. The streak counts consecutive local calendar
days with completed focus, continuing from yesterday if no session has been
completed today. The weekly chart shows focused minutes from Monday through
Sunday in the device's local time zone. Paused, reset, or incomplete sessions
do not earn XP or count toward a streak.

## Focus reminders

Create, edit, and delete recurring reminders by weekday and local time.
Reminders become due in the app when their scheduled time passes and remain
visible until dismissed for that day. They are in-app only; there are no
operating-system notifications, and nothing alerts while the app is closed.

## Run locally

```sh
npm install
npm run dev
```

## Deploy to GitHub Pages

The GitHub Actions workflow builds and deploys this project when changes are
pushed to `master`. The Vite base path is `/focus-app/`, matching the
`eddythuo/focus-app` project site:

`https://eddythuo.github.io/focus-app/`

In the repository, open **Settings → Pages** and set **Build and deployment
→ Source** to **GitHub Actions**. The workflow needs `pages: write` and
`id-token: write` permissions to publish the build.

Bottom navigation is available for Home, Schedule, Stats, and Settings. Stats
shows focus progress and lets you set a daily screen-time goal and manually
log your daily total. Stillroom does not track device screen time
automatically. Settings lets you choose the default session length and reset
focus and manually logged screen-time history after confirmation.
