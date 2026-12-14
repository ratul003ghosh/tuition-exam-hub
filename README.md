# Tuition Exam Hub

A private, role-isolated online examination portal built for an SSC/HSC teacher (Mathematics & English) and their students.

**Live Portal:** https://exam-platform.scholaris.workers.dev

## What It Does
- **Teacher Dashboard:** Manage student accounts and SSC/HSC groups, maintain a reusable Question Bank, publish PDF-based or Form-based exams, and grade CQ papers.
- **Student Portal:** Personal dashboard with live/upcoming/completed exams, server-synced countdown timers, debounced answer autosave, instant objective grading, and personal performance analytics.
- **Security & Privacy:** `PBKDF2-SHA256` password hashing, `HttpOnly; SameSite=Lax` sessions, Origin CSRF checks, D1-backed login rate limiting, `Cache-Control: private, no-store` on student endpoints, and dynamic student watermarks.

## Tech Stack
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide React
- **Backend:** Cloudflare Workers, Hono
- **Database:** Cloudflare D1 (SQLite)

## Local Development
```bash
npm install
npx wrangler d1 migrations apply exam-platform-db --local
node scripts/seed-teacher.mjs --username teacher --name "Teacher Admin" --password "YourStrongPassword"
npm test
npm run build
npx wrangler dev
```
