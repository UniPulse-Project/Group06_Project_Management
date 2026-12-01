# UniPulse Deployment Guide

Architecture:

```
Browser ──▶ Vercel (React + Vite, front/)
Browser ──▶ Render (Express API, back/) ──▶ MySQL 8+ (Aiven / Render / any provider)
```

The frontend and backend are separate services. The frontend talks to the backend
over HTTPS using `VITE_API_URL`; the backend allows the frontend origin via `CLIENT_URL`.

---

## 0. Prerequisites

- A GitHub account with access to this repository.
- A [Vercel](https://vercel.com) account (free tier is fine).
- A [Render](https://render.com) account (free tier is fine).
- A MySQL 8+ server. Render's free tier does **not** include MySQL, so use an
  external provider. [Aiven MySQL](https://aiven.io/mysql) has a free tier and is
  what the code was written against (`back/src/config/database.js`).
- The `mysql` client (or any MySQL GUI such as TablePlus / DBeaver).

---

## 1. Create the MySQL database

### 1a. Get the Aiven connection details

The team already has an Aiven MySQL service.

1. Aiven console → **Services** → your MySQL service → **Overview**.
2. Copy **Host**, **Port**, **User**, and **Password** (the password is shown
   once, or can be reset under service settings).
3. Database name — Aiven creates a default database, usually `defaultdb`:
   - Preferred: create a dedicated `unipulse` database (Aiven console →
     **Query**, or via the `mysql` client) and keep `DB_NAME=unipulse`.
   - Or reuse `defaultdb` and set `DB_NAME=defaultdb`; in that case import the
     schema without the first two lines (`CREATE DATABASE ...` / `USE ...`).
4. SSL is required by Aiven — leave `DB_SSL=true`. The app connects with
   `rejectUnauthorized: false`, so no CA certificate file is needed.

### 1b. Import the schema

The repo ships `back/schema.sql` (core schema + admin RBAC + achievement seeds)
and incremental `back/migrations/*.sql`. For a **fresh** database run them in
this order:

```bash
# 1. Core schema (creates the `unipulse` database and base tables)
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p < back/schema.sql

# 2. Incremental migrations (002–006). Skip 001 and 006_interests_column:
#    001 is already folded into schema.sql, and interests already exists.
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p unipulse < back/migrations/002_admin_roles.sql
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p unipulse < back/migrations/003_otp_verification.sql
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p unipulse < back/migrations/004_attendance_status.sql
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p unipulse < back/migrations/005_checkin_code.sql
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p unipulse < back/migrations/006_composite_indexes.sql
```

Verify:

```bash
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p unipulse -e "SHOW TABLES;"
```

You should see `users`, `events`, `registrations`, `admin_roles`,
`user_admin_roles`, `admin_credentials`, `query_logs`, `backups`, etc.

> **Database name:** the app defaults to `unipulse` (`DB_NAME` in
> `back/src/config/env.js`). If your provider only gives you a fixed database
> name (e.g. Aiven's `defaultdb`), either create `unipulse` or set `DB_NAME` to
> that name and import the `.sql` files without the `CREATE DATABASE` / `USE`
> lines at the top of `schema.sql`.

> **SSL:** `DB_SSL` defaults to `true`. Keep it `true` for Aiven and Render MySQL.
> Set `DB_SSL=false` only if your server does not support SSL.

---

## 2. Deploy the backend to Render

### Option A — Blueprint (recommended)

The repo root contains `render.yaml`. In the Render dashboard:

1. **New + → Blueprint**.
2. Select this repository.
3. Render reads `render.yaml` and creates the `unipulse-backend` web service.
4. Fill in the empty values (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, `EMAIL_*`,
   `CLIENT_URL`). `JWT_SECRET` and `CRYPTO_KEY` are auto-generated.
5. Save — Render builds and deploys.

### Option B — Manual web service

1. **New + → Web Service** → select this repository.
2. Settings:
   - **Root directory:** `back`
   - **Runtime:** Node
   - **Build command:** `npm install`
   - **Start command:** `npm start`
   - **Health check path:** `/api/health`
3. Add the environment variables from the table below.
4. Deploy.

### Backend environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `NODE_ENV` | yes | `production` |
| `DB_HOST` | yes | MySQL host |
| `DB_PORT` | yes | Usually `3306` |
| `DB_USER` | yes | MySQL user |
| `DB_PASSWORD` | yes | MySQL password |
| `DB_NAME` | yes | `unipulse` |
| `DB_SSL` | no | `true` (default) |
| `JWT_SECRET` | yes | Long random string |
| `JWT_EXPIRES_IN` | no | `7d` |
| `BCRYPT_ROUNDS` | no | `10` |
| `CRYPTO_KEY` | yes | Long random string |
| `EMAIL_USER` | no\* | Gmail address for password-reset emails |
| `EMAIL_PASS` | no\* | Gmail app password (see note) |
| `CLIENT_URL` | yes | Your Vercel URL(s), comma-separated |

`PORT` is set automatically by Render — do not set it.

\* Email is optional for registration and login (the app uses
`/api/auth/register`, which does not send mail). It **is** required for the
password-reset flow (`/api/auth/otp/forgot-password` / `reset-password`).
The code uses Gmail SMTP, so create a Google **App Password** (requires
2-Step Verification) and put it in `EMAIL_PASS`.

### Backend notes / limits

- **Cold starts:** the free instance sleeps after inactivity; the first request
  can take ~30–60s.
- **Ephemeral filesystem:** files written to `back/uploads/` (user avatars,
  event images) and `back/backups/` (SQL backups) disappear on every redeploy
  and on instance restart. For a production deployment, serve uploads from
  object storage (Cloudinary, S3, etc.) or attach a Render persistent disk
  (paid) and move those directories onto it.
- **Scheduled jobs:** `node-cron` runs a daily backup and a 15-minute attendance
  cleanup. These only run while the instance is awake.

---

## 3. Deploy the frontend to Vercel

1. **New Project** → import this repository.
2. Vercel detects the monorepo; set:
   - **Root directory:** `front`
   - **Framework preset:** Vite
   - **Build command:** `npm run build`
   - **Output directory:** `dist`
3. Add the environment variable:

   | Variable | Value |
   | --- | --- |
   | `VITE_API_URL` | `https://<your-render-service>.onrender.com/api` |

4. Deploy.

`front/vercel.json` already contains the SPA rewrite so deep links such as
`/admin/dashboard` and `/events/123` work on refresh/direct load.

> If you add a custom domain later, add it to `CLIENT_URL` on Render (comma
> separated) and redeploy the backend.

---

## 4. Connect and verify

1. Set `CLIENT_URL` on Render to your Vercel URL, e.g.
   `https://unipulse.vercel.app`, then trigger a redeploy.
2. Check the API:
   ```bash
   curl https://<your-render-service>.onrender.com/api/health
   # {"success":true,"message":"UniPulse API is running"}
   ```
3. Open the Vercel URL. The app should load, and login/registration should work.
4. Test an image upload (avatar or event image) and confirm it renders — this
   exercises the `/uploads` static route.
5. Open the browser dev tools → Network. API calls should go to the Render URL
   and return `access-control-allow-origin` for your Vercel origin.

---

## 5. Troubleshooting

| Symptom | Fix |
| --- | --- |
| `Database connection failed` in Render logs | Check `DB_HOST/PORT/USER/PASSWORD/NAME` and that the DB allows remote connections. |
| `Access denied for user` | Wrong credentials, or the user lacks privileges on the database. |
| CORS error in the browser | Add the exact Vercel origin (no trailing slash) to `CLIENT_URL` and redeploy Render. |
| Password reset fails / OTP never arrives | Set `EMAIL_USER` + `EMAIL_PASS` (Gmail app password) and redeploy Render. |
| Images 404 after upload | Uploads are ephemeral on Render free tier; re-upload or move to object storage. |
| Deep link / refresh 404s on Vercel | Confirm `front/vercel.json` is present and the root directory is `front`. |
| First request is very slow | Render free-tier cold start; upgrade or use a keep-alive ping. |

---

## 6. Optional improvements

- **Custom domains:** add a domain in Vercel and/or Render, then update
  `CLIENT_URL`.
- **Persistent uploads:** switch `uploadMiddleware` to S3/Cloudinary, or mount a
  Render disk at `back/uploads`.
- **Managed MySQL:** Render MySQL (paid) or Aiven (free tier) both work; keep
  `DB_SSL=true`.
- **Blue/green deploys:** Render supports rolling deploys on paid plans.
