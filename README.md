# Oromia Grade 5-8 Study Portal

A web platform for Grade 5-8 students **and their teachers** in Oromia to
access reading materials, references, practice exams, and past Ministry
exams — with manual payment-proof verification, an admin dashboard,
progress tracking, SMS notifications, and an AI study/teaching assistant.

**Stack:** React (Vite) frontend · Express (Node.js) backend · PostgreSQL database

---

## 1. How the system works (as agreed, including latest updates)

### Students & Teachers
- Anyone can register a free account: **students** pick a grade (5, 6, 7,
  or 8); **teachers** pick the subject they teach and a grade group
  (5-6 or 7-8), and upload their school ID for verification.
- Teacher accounts start as `pending` and cannot access resources or submit
  content until an **admin approves the application** (Admin → Teacher
  Applications). The admin can view the uploaded ID before deciding.
- **Free tier, no payment required:** every account — student or teacher —
  can always access reading materials/textbooks for free, plus whichever
  individual reference or past-exam items the admin has flagged as "free
  for all" (these should include at least one full sample per subject,
  with complete answers/explanations).
- **Paid tier:** one flat payment (per semester or per year — not per
  subject) unlocks *everything*: all practice questions, and every
  reference and past exam with full answers, across all subjects for that
  student's grade (or all subjects in the teacher's area).
- Subscriptions are tied to the **admin-managed academic calendar**
  (Admin → Academic Calendar), not a rolling "+6 months from today." The
  admin sets real Semester 1 / Semester 2 / Year dates; when a payment is
  approved, the student's or teacher's access runs exactly to that term's
  end date.
- Teachers can also **submit their own resources** — practice questions,
  final exams, supporting materials from their school — for admin review.
  Nothing a teacher uploads is visible to anyone until approved. On
  approval, the admin chooses exactly where it's filed (subject, grade,
  audience, free/paid, and which academic term it belongs to — e.g.
  "English Grade 7 Final Exam, Semester 1").
- Teachers get extra AI-powered tools (Teaching Tools page): generate a
  quiz, practice questions with answers, a lesson plan, or teaching-method
  suggestions for any topic in their subject.

### SMS notifications
- When a student or teacher submits a payment for review, the admin phone
  number (set in Admin → Settings → `admin_alert_phone`) gets a text
  asking them to review it.
- When the admin approves a payment, the applicant gets a text confirming
  access and the exact date it runs until (semester or year, per the
  academic calendar).
- The same pattern applies to teacher applications and teacher resource
  submissions (both directions — admin gets notified of new submissions,
  teachers get notified of the admin's decision).
- SMS uses a pluggable HTTP gateway (see `backend/src/utils/sms.js`) — if
  no provider is configured, the system logs what it *would* have sent
  instead of failing, so nothing breaks while you're setting things up.

### UI feedback on submit (registration, uploads, payments)
Every form that submits or uploads (registration, teacher registration,
login, payment proof upload, admin/teacher resource uploads) now:
1. Disables the submit button and shows a centered "please wait" spinner
   overlay the moment it's clicked — this also prevents double-submission
   from a second click.
2. Shows a green success toast ("Registration successful!", "Resource
   uploaded successfully!", etc.) if the request succeeds.
3. Shows a red error toast ("Please try again.") if it fails, with the
   specific reason inline in the form as well.

This is intentionally simple and does not require a merchant account to
launch. If you later want instant automatic payment verification, see
"Adding a real payment gateway" below.

---

## 2. Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+ (and pgAdmin, if you want a GUI for the database)
- A machine/server with internet access (this project was written in a
  sandboxed environment with no internet access, so none of the following
  commands have been run yet — you'll do the first install and test run)

---

## 3. Set up the database

**Fresh install** (nothing set up yet):
```bash
createdb oromia_edu_portal
psql -d oromia_edu_portal -f database/schema.sql
psql -d oromia_edu_portal -f database/seed.sql
```
(Or open `schema.sql` then `seed.sql` in pgAdmin's Query Tool, in that order.)

**Already had an earlier version running?** Don't re-run `schema.sql` —
apply the migrations instead, in order:
```bash
psql -d oromia_edu_portal -f database/migrations/001_grades_terms_free_sms.sql
psql -d oromia_edu_portal -f database/migrations/002_teacher_portal.sql
```

**Before students/teachers start paying:** go to Admin → Academic Calendar
and set the real Semester 1, Semester 2, and Year dates for your school
calendar — the seed data only inserts rough placeholders.

---

## 4. Set up the backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env`:
- Fill in `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`.
- Generate a random `JWT_SECRET`:
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- Leave `ANTHROPIC_API_KEY` blank for now if you don't have one — the AI
  features show a friendly "not configured" message instead of erroring.
- Leave `SMS_API_URL` / `SMS_API_KEY` blank for now if you don't have an
  SMS provider yet — SMS sends are logged instead of failing.

Create the first admin account (hashes the password correctly for you —
don't hand-write one):
```bash
npm run create-admin
```

Start the API:
```bash
npm run dev
```
Runs on `http://localhost:4000` by default.

---

## 5. Set up the frontend

```bash
cd frontend
npm install
npm run dev
```
Runs on `http://localhost:5173`, proxying `/api` to the backend.

Try all three flows:
- **Student**: `/register` → dashboard → free reading materials work
  immediately → `/payment` to unlock everything.
- **Teacher**: `/register-teacher` → pick subject + grade group, upload
  an ID → account is `pending` until the admin approves it in
  Admin → Teacher Applications.
- **Admin**: log in with the account from step 4 → `/admin`.

---

## 6. Setting up SMS

Add to `backend/.env`:
```
SMS_API_URL=https://your-provider.example.com/send
SMS_API_KEY=your-provider-api-key
SMS_SENDER_ID=OromiaEdu
```
`backend/src/utils/sms.js` sends a simple `{ from, to, message }` JSON
POST with a Bearer token — adjust the request shape there to match
whichever gateway you choose (AfroMessage, GeezSMS, etc. all work
similarly; check their docs for exact field names).

Then set the admin's phone number in **Admin → Settings →
`admin_alert_phone`** (include the country code, e.g. `+2519XXXXXXXX`).

Every SMS attempt — sent, failed, or skipped because nothing's configured
— is logged in the `sms_log` table, so you can debug delivery issues from
the database directly if messages aren't arriving.

---

## 7. Enabling the AI features

Add your Anthropic API key to `backend/.env`:
```
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-sonnet-4-6
```
Restart the backend. Subscribed students get the AI Study Assistant chat;
approved + subscribed teachers get the Teaching Tools generator (quiz,
practice questions, lesson plan, teaching methods). Everything is logged
to `ai_chat_logs` for your own review.

---

## 8. Adding a real payment gateway later (optional)

Popular options for Ethiopian Birr payments: Chapa, SantimPay, TeleBirr's
own API, or a bank's own API if available to you. To add one:
1. Add a webhook route (e.g. a new `payments-gateway.js`) that the
   provider calls after a successful payment.
2. On a verified webhook, insert a row into `subscriptions` with
   `status='approved'` and the right `term_id` directly — everything else
   (access unlocking, SMS confirmation, expiry, admin visibility) already
   works off that table and needs no changes.
3. Keep the manual proof-upload flow as a fallback for bank transfers.

---

## 9. Security notes for going to production

- Change the default `JWT_SECRET` and never commit `.env` to version control.
- Serve over HTTPS (Nginx + Let's Encrypt, or a platform like
  Render/Railway/Fly.io that provides it automatically).
- The rate limiter is in-memory; back it with Redis for multiple instances.
- Set up automated PostgreSQL backups.
- Watch `MAX_UPLOAD_MB` and disk space for `uploads/` as usage grows;
  consider S3-compatible storage at scale.
- Students here are minors — keep data collection minimal, store guardian
  contact for account recovery, and never expose student/teacher personal
  data outside the admin dashboard. Teacher ID documents and payment
  proofs are only ever served to authenticated admins.

---

## 10. Project structure

```
database/
  schema.sql                          Fresh-install PostgreSQL schema
  seed.sql                            Default subjects, settings, starter terms
  migrations/
    001_grades_terms_free_sms.sql     Upgrade: grades 5-6, terms, free flag, SMS log
    002_teacher_portal.sql            Upgrade: teacher accounts + submissions
backend/
  server.js                           Express app entry point
  src/
    db.js                             PostgreSQL connection pool
    middleware/                       auth (JWT, role guards), upload (multer)
    routes/
      auth.js                         student + teacher registration, login
      materials.js                    browse/download, free-tier + teacher scoping
      subscriptions.js                payment submission, pricing, term info
      admin.js                        payments, teachers, submissions, terms,
                                       content, students, settings
      teacher.js                      teacher's own submissions
      ai.js                           student chat + teacher generation tools
      public.js                       subject list (pre-login, for registration)
    utils/
      subscriptionStatus.js
      sms.js                          pluggable SMS sender + delivery log
  scripts/
    create-admin.js                   safely creates/promotes an admin account
frontend/
  src/
    pages/                            Home, Login, Register, RegisterTeacher,
                                       StudentDashboard, Materials, Payment,
                                       AIAssistant, TeacherDashboard,
                                       TeacherResources, TeacherUpload,
                                       TeacherTools, AdminDashboard (+ admin/* tabs:
                                       Overview, Payments, Teachers, Submissions,
                                       Content, Terms, Students, Settings)
    components/                       Navbar, LanguageSwitcher, ProtectedRoute,
                                       LoadingOverlay
    context/                          AuthContext, ToastContext
    i18n/                             en.json, om.json, am.json + I18nContext
    styles/main.css
```

---

## 11. What's next

- A mobile app (React Native or Flutter) can reuse this same Express API
  as-is — it was built API-first for exactly that reason.
- Consider adding: auto-graded quizzes, a parent/guardian view, renewal
  reminder SMS a few days before a subscription expires, and richer AI
  features (personalized "what to study next" based on progress data
  already tracked).
