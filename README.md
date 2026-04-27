# mail0meter

Self-hosted **contact list + email campaigns** for small outreach: import CSVs (or paste rows), segment by fields like primary type and outreach segment, compose messages in plain or HTML, schedule sends through **your Gmail account**, and review basic **open / click** tracking.

This repo is a **personal DIY tool**—built to avoid paying for a separate SaaS when a simple workflow on your own stack is enough. It is **not** affiliated with, endorsed by, or a drop-in replacement for any commercial product with a similar name.

## Disclaimer

- You are responsible for **compliance**: recipient consent, anti-spam laws (e.g. CAN-SPAM, CASL), privacy rules where they apply, and **[Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy)** / Gmail terms.
- OAuth tokens and message content live in **your** environment and database—secure your server, `.env`, and backups.
- This software is provided **as-is**, without warranty.

## Features

- CSV upload and paste import (including BBB-style columns: business, website, contact method, details, segmentation fields).
- Contacts list with filters; per-contact detail and send history.
- Campaigns with merge-style placeholders, optional HTML body, saved **signatures** (plain + HTML).
- Send **queue**, scheduling, manual send, Gmail delivery.
- **Analytics**: opens/clicks; per-link click breakdown where applicable.

## Architecture

```mermaid
flowchart LR
  subgraph client [Browser]
    UI[Next.js_UI]
  end
  subgraph server [Node_server]
    App[App_Router_API]
    DB[(SQLite)]
  end
  Gmail[Gmail_API]
  UI --> App
  App --> DB
  App --> Gmail
```

- **App**: Next.js 16 (App Router) under [`apps/web`](apps/web).
- **Data**: SQLite via `better-sqlite3` (default DB file at repo root: `mailometer.db`, gitignored).
- **Mail**: Google OAuth (refresh token) + `googleapis` Gmail.

## Repository layout

- Next.js App Router UI, API routes, and server code: [`apps/web/src`](apps/web/src).

## Prerequisites

- **Node.js** 20+ (see [`.nvmrc`](.nvmrc); use `nvm use` if you use nvm).
- A **Google Cloud** project with **OAuth consent** configured and **Gmail API** enabled.
- An OAuth **Web application** client ID/secret; authorized redirect URIs must include your app’s callback, e.g. `http://localhost:3000/api/auth/google/callback` (and production URL when you deploy).

## Quick start

1. Clone the repository.
2. `cd apps/web`
3. `npm install`
4. Copy [`.env.example`](.env.example) to **`.env` at the repository root** (same folder as this README), unless you prefer `apps/web/.env.local` with the same keys—see comments in `.env.example`.
5. Fill in at least:
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
   - `ENCRYPTION_KEY` (64-char hex or a passphrase; see `.env.example`)
   - `TRACKER_BASE_URL` (e.g. `http://localhost:3000` in dev)
   - `CLICK_SIGNING_SECRET` (long random string for signed tracking URLs)
6. `npm run dev` and open [http://localhost:3000](http://localhost:3000).
7. Connect Google from the app UI, then import contacts and create a campaign.

## Production hosting

`better-sqlite3` needs a **persistent writable filesystem** and a normal **Node** process (VPS, Docker on a VM, your machine). **Serverless-only** platforms that spin up ephemeral instances without a stable SQLite file are a poor fit unless you change storage (e.g. Postgres) and adapt the data layer.

## Environment variables

Documented in [`.env.example`](.env.example). Optional: `MAILOMETER_DB_PATH`, `GOOGLE_REDIRECT_URI`.

## Pushing to GitHub

```bash
git init   # if not already a repository
git status # confirm mailometer.db and .env are not listed
git add .
git commit -m "Initial commit: mail0meter web app"
git branch -M main
git remote add origin https://github.com/YOUR_USER/YOUR_REPO.git
git push -u origin main
```

## License

[MIT](LICENSE)
