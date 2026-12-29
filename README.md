# Track Birthdays

> **A BOLD, NEOBRUTALIST BIRTHDAY TRACKING PLATFORM**
> _Flat ink shadows, high-contrast accents, and comprehensive platform integrations._

[![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)](#)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](#)
[![Capacitor](https://img.shields.io/badge/Capacitor-119EFF?style=flat-square&logo=capacitor&logoColor=white)](#)
[![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](#)
[![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)](#)
[![Groq AI](https://img.shields.io/badge/Groq%20AI-orange?style=flat-square)](#)

Track Birthdays remembers birthdays and anniversaries, reminds you before they arrive, and helps you with what to say and what to get. It runs as a Progressive Web App (PWA) and a native Android app, with a sharp, loud **Neobrutalist** design.

- **Web App:** [app.trackbirthdays.com](https://app.trackbirthdays.com)
- **Android APK:** [Download the latest version](https://apk.trackbirthdays.com/latest)
- **Landing Page:** [trackbirthdays.com](https://trackbirthdays.com)

---

## The Neobrutalist UI/UX

A solid, high-contrast look modeled after print design:

- **Ink-Shadow Aesthetics:** Every card, button, and popup features a flat `4px 4px 0` pitch-black ink shadow on a cream-colored paper background.
- **Thick Borders:** Components are bounded by thick ink borders to define a robust and modern outline.
- **Tactile Physics:** Clickable elements incorporate tactile `translate(2px, 2px)` plus shadow-collapse hover animations and instant `scale(0.95)` touch feedback.
- **Unified Accents:** Each functional section leverages a distinct accent color block:
  - **Orange:** Upcoming Birthdays Spotlight & Badge
  - **Lime:** Add Birthdays interface & success indicators
  - **Blue:** AI-driven Gift Ideas

---

## Features

### Birthdays & Anniversaries

- **Today's Spotlight:** Confetti on the big day, and swipe between everyone celebrating.
- **Upcoming First:** Upcoming dates come first, and ones that already passed this month sink below them.
- **Calendar:** A rolling 12-month view with photo bubbles on each date.
- **Groups:** Color-code people, filter the list, and open a group to see everyone in it.

### Send Wishes

- Write a message or let AI draft one, then share it through any app. The person is marked as wished.

### Gift Ideas

- AI suggestions based on interests, dislikes, relationship and budget, in your language.
- Save the ones you like to a person and find them on their page.

### Reminders

- Choose for each person: 30 days, 2 weeks, 1 week or 1 day before, or on the day.
- Arrive at the time you pick, in your local time, sent once per day and caught up within 30 minutes if a run is missed.
- Expire after 6 hours, so an offline phone never shows an old reminder late.
- Tapping a reminder opens that person.
- Web Push on the web app, native notifications on Android.
- Mute any entry without turning off the rest.

### Seasonal Theme

- New Year look by default, with a party hat logo, pennant bunting, confetti and fireworks. A Christmas look with a Santa hat, snow and lights is one tap away.
- Switch between New Year, Christmas and Off, or turn off just the falling snow and confetti, in your profile.

### Languages

- **8 languages:** English, Spanish, French, German, Danish, Japanese, Korean and Chinese, with matching date formats.

### Accessibility

- Cards, calendar days and settings rows work with a keyboard (Enter or Space) and show a clear focus outline.
- Pinch-to-zoom works, the page language follows your chosen language, icon names are hidden from screen readers and messages are announced.
- Animations calm down when the device is set to reduce motion.

### Your Data

- **Sign in** with email or Google.
- **Checked imports and uploads:** Photos must be real images under 5 MB, and backups and contact files are validated, including leap days and Apple placeholder years.
- **Private by default:** Row Level Security on every table, no anonymous access to profiles, and rate-limited login and AI requests.
- **ICS Export:** Download your calendar as a recurring `.ics` file.
- **JSON Backup:** Export and import your birthdays and groups.

---

## Technical Overview

- **Frontend:** TypeScript and Vite, with no UI framework.
- **Android:** Capacitor, for push notifications and native sharing.
- **Data:** Supabase (Postgres with Row Level Security, Auth, Storage).
- **Reminders:** A Cloudflare Worker (`worker/`) calls a Supabase Edge Function (`supabase/functions/send-birthday-notifications`) every minute. It sends Web Push and Android (FCM) notifications and records what it sent in `notification_log` so nothing goes out twice.
- **Server:** Vercel API routes (`api/`) handle username login, AI requests (Groq) and account deletion. A separate stats API returns real counts to the website.
- **Website:** A separate Vite project in `landing/`, translated into 8 languages, with the same seasonal theme system as the app.
- **Security:** Security headers on the app and website, and a report-only Content Security Policy on the app.

---

## Development

```bash
npm install
npm run dev        # web app
npm test           # unit tests (dates, leap days, vCard, calendar export)
npm run build      # type check and production build
npm run cap:build  # build and sync to Android
cd landing && npm install && npm run build   # website
```

The app expects `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_VAPID_PUBLIC_KEY`. The API routes use `SUPABASE_SERVICE_ROLE_KEY` and `GROQ_API_KEY`. The default seasonal theme is set in `landing/season.json`.

---

## Licensing

This project is licensed under the terms of the **PolyForm Strict License 1.0.0**.

Under this license, you are granted a copyright and patent license to use the software for any **permitted purpose**, which strictly includes:

- Any **noncommercial purpose** (use by charitable, educational, environmental, public research, or public safety/health organizations).
- Any **personal use** (such as personal study, private entertainment, hobby projects, testing, or amateur pursuits) without anticipated commercial application.

However, your license does **not** grant rights to:

- **Distribute** the software to others.
- **Make changes** or create derivative works based on the software (other than personal, noncommercial modifications for private use).

For details, please refer to the full [LICENSE](LICENSE) terms included in this repository.
