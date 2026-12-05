# Aceschool Dashboard

A role-based school management dashboard built with **Next.js 14 (App Router)**, **TypeScript**, **MongoDB/Mongoose**, **Auth.js** and **Pusher**.

Admins, teachers, students and parents each log in to their own dashboard and only see the data their role allows.

> **Project status:** feature-complete for a first release. See [Known limitations](#known-limitations) for what's left.

<!-- TODO: add a screenshot or GIF of the admin dashboard here, e.g. ![Admin dashboard](docs/admin.png) -->
<!-- TODO: add the live demo link and demo logins for each role once deployed -->

---

## Features

### Working
- **Role-based login** for Admin, Teacher, Student and Parent (Auth.js credentials provider, bcrypt-hashed passwords, JWT sessions).
- **Server-side authorization on every API route.** Middleware rejects anonymous requests, and each handler checks the role and record ownership:
  - students only see their own records; parents only see their children's
  - school-wide lists (all students, all teachers, ...) are staff-only
  - passwords are never selected from the database (`select: false`)
- **Admin dashboard:** student/teacher/parent counts, gender split, weekly attendance chart, events calendar, announcements.
- **Teacher, student and parent dashboards** with weekly lesson schedules (react-big-calendar).
- **Paginated lists** for students, teachers, parents, classes, subjects, lessons, exams, assignments, results, attendance, events and announcements, plus per-student / per-teacher filtered views.
- **Real-time chat** (class group chats and direct messages) over Pusher private channels. Every subscription is authorized server-side (`/api/pusher/auth`), and messages are stored in MongoDB.

- **Create, edit and delete for all 12 tables** (teachers, students, parents, subjects, classes, lessons, exams, assignments, results, attendance, events, announcements):
  - one config-driven form (`EntityForm`) with Zod validation on both client and server
  - server actions check the role and, for teachers, that the lesson, class or student is theirs
  - two-way references stay in sync (e.g. adding an exam adds it to `lesson.exams`)
  - deletes that would leave orphans are refused with a clear message (e.g. a class that still has students)
- **Take attendance** (`/list/attendance/take`): a teacher picks one of their lessons and a date, marks the class present or absent, and saves in one go. Re-opening the same day edits the existing records.
- **Live notifications**: creating an announcement or event pushes it to the whole school or to that class's members.
- **Admin chat**: admins can join every class chat and message any teacher.
- **Search and sort** on every list, plus a navbar search that filters the list you're on.

### Who can change what

| | Admin | Teacher | Student / Parent |
| --- | :-: | :-: | :-: |
| Teachers, students, parents, subjects, classes, lessons | ✅ | – | – |
| Exams, assignments (own lessons) | ✅ | ✅ | – |
| Results, attendance (own classes and lessons) | ✅ | ✅ | – |
| Events, announcements (school-wide) | ✅ | – | – |
| Events, announcements (own classes) | ✅ | ✅ | – |

---

## Tech stack

| Layer | Tech |
| --- | --- |
| Framework | Next.js 14 (App Router, server components, server actions) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Database | MongoDB via Mongoose |
| Auth | Auth.js (next-auth v5), credentials + JWT |
| Realtime | Pusher Channels (private channels) |
| Forms | react-hook-form + Zod |
| Charts | Recharts, react-big-calendar |

---

## Architecture

```
src/
├── app/
│   ├── (dashboard)/        # role home pages (/admin, /teacher, ...) and /list/* pages
│   └── api/                # REST endpoints used by client components
├── auth/
│   ├── auth.config.ts      # edge-safe Auth.js config (used by middleware)
│   └── auth.ts             # full config with the MongoDB credentials check
├── lib/
│   ├── queries.ts          # server-only data layer (Mongoose queries)
│   ├── crud/               # permissions, schemas, form fields, create/update/delete actions
│   ├── authz.ts            # role and ownership checks, withAuth() route wrapper
│   ├── users.ts            # credential verification
│   ├── service-data.ts     # browser-side API client (relative URLs)
│   ├── pusher-server.ts    # Pusher server client (holds the secret)
│   └── pusher.ts           # Pusher browser client (public key only)
├── middleware.ts           # login required for dashboard pages and /api/*
└── models/                 # Mongoose schemas
```

**Data flow**
- **Server components and server actions** call `lib/queries.ts` directly. They don't make HTTP calls back to the app's own API.
- **Client components** call `/api/*` through `lib/service-data.ts`. The browser sends the session cookie automatically.
- **Every API route** is wrapped in `withAuth(roles, handler)`, which checks the session and role. Handlers then run ownership checks such as `assertCanViewStudent` before querying.

---

## Getting started

### Prerequisites
- Node.js 18.17+
- A MongoDB database (local, or a free MongoDB Atlas cluster)
- A Pusher Channels app (the free tier is fine)

### Setup

```bash
git clone https://github.com/AceOne4/next-dashboard-ui.git
cd next-dashboard-ui
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Open http://localhost:3000 and log in with a user from your database.

### Environment variables

See [`.env.example`](.env.example). In short:

| Variable | Where it's used |
| --- | --- |
| `AUTH_SECRET` | signs session tokens |
| `MONGODB_URL` | MongoDB connection string |
| `PUSHER_APP_ID`, `PUSHER_SECRET` | **server only** |
| `NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER` | browser + server |

### Scripts

```bash
npm run dev        # start in development
npm test           # unit tests (Vitest): permissions, channel access rules, validation
npm run typecheck  # TypeScript
npm run lint       # ESLint
npm run build      # production build
```

### Seeding
`src/lib/DbData.ts` contains a (commented-out) seed script. Set `SEED_ADMIN_PASSWORD_1/2` in `.env.local` before using it.

---

## Known limitations
- Profile photos are entered as an image URL; there is no file upload yet.
- Grades (year levels) are managed in the database, not in the UI.
- `FinanceChart` shows sample data (there is no finance model yet).
- No integration tests against a real database yet; the unit tests cover permissions, channel access and validation.
- Not deployed yet. The next step is Vercel + MongoDB Atlas with a demo account for each role.

## Credits
UI layout started from the open-source *Lama Dev* Next.js school dashboard tutorial. The MongoDB backend, Auth.js authentication, authorization layer and realtime chat were added on top.

## Author
Ahmed Yassin ([@AceOne4](https://github.com/AceOne4))
