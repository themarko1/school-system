# School Management System

A school management system for Excel School, a private high school (Grades 9–12), built by Yamad Technologies.

It covers admissions, **signed QR student ID cards**, gate scanning, attendance, continuous assessment, report cards, monthly fees with receipts, and a parent portal. Dates use the Ethiopian calendar and money is in birr.

**Stack:** Next.js 15 (App Router, Server Actions), TypeScript, PostgreSQL with Drizzle ORM, Tailwind CSS v4, and Docker.

---

## Modules

| Module | What it does |
|---|---|
| **Students & admission** | Three-part names in English and Amharic, Ethiopian-calendar date of birth, Fayda ID, photo upload or webcam capture (cropped to 3×4), guardian matched by phone so siblings share one record, transport, discounts, status (active / transferred / withdrawn / graduated), CSV export |
| **ID cards** | CR80 cards with a signed QR code (links to a public verification page), a Code 39 barcode for USB scanners, emergency contact, medical note and director signature. Prints on A4 sheets (8 per page, backs mirrored for double-sided printing) or one card per page for PVC card printers |
| **Gate scanner** | Phone or laptop camera, USB barcode gun, or typed number. Check-in, check-out and verify-only modes. Detects forged or expired cards. Arrivals after the late time are marked late automatically, and fee arrears are flagged |
| **Attendance** | Daily register per class (present / late / absent / permission), filled in automatically from gate scans; teachers can correct it |
| **Mark entry** | Continuous-assessment components set by the school (default: 4 tests, assignment, mid-term and final = 100), keyboard-friendly grid, validation, teachers limited to their own subjects |
| **Report cards** | Class mark list with totals, averages and ranks; conduct grades; bilingual report cards per semester or full year, with the promotion decision (pass mark and maximum failed subjects are configurable) |
| **Fees** | Fee structure per grade, monthly billing Meskerem–Sene, registration fee, bus fee, discounts, late penalty (can be waived by an admin), payment by cash, telebirr, CBE Birr or bank with a reference number, printed receipt with a verification QR, voiding with a reason, overdue list, CSV export |
| **Parent portal** | Parents sign in with their phone number and see today's arrival time, attendance, results, fees, receipts and a digital ID card. Works on phones |
| **Users & security** | Roles: Administrator, Registrar, Finance, Teacher, Gate, Parent. Passwords hashed with bcrypt, temporary passwords must be changed at first sign-in, lockout after 5 wrong attempts, server-side permission checks on every action, activity log |
| **Settings** | School profile and logo, brand colour, academic years and semesters, classes (with a quick setup for all grades), subjects per grade (with Natural / Social streams for grades 11–12), teaching assignments, fee structure |

---

## Deploy on Railway

The repository is ready for [Railway](https://railway.com): `railway.json` tells it to build the `Dockerfile` and to check `/api/health` before switching traffic.

1. In Railway, **New project → Deploy from GitHub repo** and pick this repository.
2. In the same project, **+ New → Database → PostgreSQL**.
3. Open the app service → **Variables** and add:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (reference to the database service) |
   | `APP_SECRET` | a long random string, at least 32 characters (`openssl rand -base64 48`) |
   | `ADMIN_EMAIL` | first administrator's username, e.g. `admin` |
   | `ADMIN_PASSWORD` | a temporary password — you must change it at first sign-in |
   | `SCHOOL_NAME` | `Excel School` |
   | `ID_PREFIX` | `EX` |
   | `APP_URL` | optional — your custom domain (e.g. `https://sms.excelschool.et`). Without it, the Railway domain is used. |

4. **Settings → Networking → Generate Domain** (or add your own domain).
5. Deploy. On every start the container applies migrations and runs first-time setup (Grades 9–12, subjects, the current academic year, the first admin). No sample data is loaded.

**Demo data on Railway (optional):** add the variable `LOAD_SAMPLE_DATA=yes` and redeploy. On start it fills an *empty* school with sample Grade 9–12 classes, about 30 students with illustrated photos, fees, payments, marks and attendance, plus staff logins `registrar`, `finance`, `gate`, `teacher1`…`teacher16` (password `Teacher123`). It does nothing if students already exist. Remove the variable afterwards, and deactivate or reset those staff passwords before real use — the site is on the public internet.

Set `APP_URL` / the domain **before printing ID cards** — the QR codes contain it. Student photos and the logo are stored in PostgreSQL, so no volume is needed; use Railway's database backups.

## Run it in production (Docker)

You need a Linux server or a Windows/Mac machine with Docker. A cloud VPS lets parents reach the portal from home; a PC inside the school also works on the school network.

```bash
cp .env.production.example .env
# edit .env: APP_URL, APP_SECRET, DB_PASSWORD, ADMIN_PASSWORD (generate secrets with: openssl rand -base64 48)
docker compose up -d --build
```

Open `APP_URL`, sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, and choose a new password. On every start the container applies database migrations, then runs first-time setup (grades, subjects, the current Ethiopian academic year and the first admin). Setup is safe to run again.

### First-day setup (about 15 minutes)
The dashboard shows a checklist for these steps.
1. **Settings → School:** name, Amharic name, logo, phone, address, director, ID prefix, late time, pass mark, fee due day and penalty.
2. **Settings → Classes → Create sections quickly:** the sections for every grade.
3. **Users → Add staff user:** teachers, registrar, finance and gate guard. Each person gets a temporary password.
4. **Settings → Classes / Teaching:** homeroom teachers and who teaches which subject.
5. **Settings → Fees:** monthly tuition and registration per grade, plus the bus fee.
6. **Admission:** register students, then go to **ID cards → Print**.
7. On a student's page, **Create parent login** gives the parent a username (their phone number) and a one-time password.

### HTTPS (recommended)
Put the app behind Caddy or Nginx with a domain name. Example `Caddyfile`:
```
sms.yourschool.et {
  reverse_proxy localhost:3000
}
```
Set `APP_URL=https://sms.yourschool.et` **before printing ID cards**, because the address is printed inside each QR code. When `APP_URL` starts with `https://`, cookies are sent only over HTTPS.

### Backups
The `backup` service writes a compressed `pg_dump` to `./backups` every day and keeps 30 days (change with `BACKUP_KEEP_DAYS`). Copy that folder off the server regularly, for example to Google Drive or an external disk.

To restore:
```bash
gunzip -c backups/school-YYYY-MM-DD_HHMM.sql.gz | docker compose exec -T db psql -U school school
```

### Emergency admin access
```bash
docker compose exec app node scripts/create-admin.js rescue 'A-strong-password-1'
```

### Sample data (demos only)
To show the system with a realistic school (27 classes, about 250 students, fees, marks and attendance), run this on a **separate demo installation**:
```bash
docker compose exec -e ALLOW_SAMPLE=yes app node scripts/seed-sample.js
```
Staff logins: `registrar`, `finance`, `gate`, `teacher1`…`teacher16`, password `Teacher123`. The script refuses to run if any students already exist.

---

## Local development

Requires Node 20 or newer and PostgreSQL 15 or newer.

```bash
npm install
cp .env.example .env            # point DATABASE_URL to your local Postgres
npm run db:migrate
npm run db:seed                 # grades, subjects, academic year, first admin
npm run db:seed-sample          # optional demo data
npm run dev                     # http://localhost:3000
```

After changing `src/db/schema.ts`, run `npm run db:generate` to create a migration in `./drizzle`, then `npm run db:migrate`.

Other scripts: `npm run typecheck`, `npm run build`, `npm run build:scripts` (bundles the migration and seed scripts for Docker).

## Project layout

```
src/app/(auth)/login        sign-in
src/app/(app)/…             dashboard, students, id-cards, scanner, attendance, marks, report-cards, fees, users, settings, portal
src/app/print/…             print-ready ID cards, receipts, report cards, mark lists
src/app/v/…                 public QR verification pages (ID cards and receipts)
src/app/api/…               photos, logo, health check
src/db/schema.ts            database schema (Drizzle)
src/lib/…                   auth, permissions, Ethiopian calendar, fees, results, attendance, QR signing
drizzle/                    SQL migrations
scripts/                    migrate, first-run setup, create-admin, sample data
```

## How the QR ID cards work

Each card's QR code holds a URL like `APP_URL/v/LA.0012.19~2019~<signature>`. The signature is an HMAC-SHA256 of the student number and academic year, made with `APP_SECRET`. If someone edits the student number or copies a card from another school, the signature no longer matches. Cards from a previous academic year show as expired.
- **Any phone camera** opens the public check page, which shows the photo, name, class and whether the card is valid. It shows no other personal data.
- **The gate scanner** reads the same QR code, verifies it on the server and records attendance.
- **USB barcode guns** read the Code 39 barcode on the back. It holds the plain student number, so the guard compares the photo shown on screen.

Keep `APP_SECRET` private and never change it after printing cards: changing it makes every printed card invalid.

## Notes and limits of version 1
- Payments by telebirr, CBE Birr and bank are recorded by staff with the transaction reference. Automatic reconciliation through the payment providers' APIs is not included.
- SMS and Telegram notifications to parents are not included yet.
- Promotion to the next year is done by creating the new academic year and classes, then moving students between classes (Edit info → Class). Marks stay stored with the class they were earned in.
- Islamic holidays and exam dates are not built in; the school calendar module is planned for a later version.
