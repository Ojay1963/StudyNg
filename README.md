# StudyNg Production App

Full-stack StudyNg application with:

- React + Vite frontend
- Express backend API
- MongoDB database (production-ready persistence)
- JWT authentication (signup/login/me)
- Real API-backed news, institutions, quiz submission, and newsletter subscription
- Live institutions from Hipolabs Universities API (`http://universities.hipolabs.com`)
- Live news from GNews API when `GNEWS_API_KEY` is configured (or DB-backed news by default)

## Routes (Frontend)

- `/`
- `/news`
- `/classroom`
- `/institutions`
- `/jamb-tools`
- `/dashboard` (authenticated content management)
- `/login`
- `/signup`

## API Endpoints (Backend)

- `GET /api/health`
- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/news`
- `POST /api/news` (auth required)
- `PATCH /api/news/:id` (auth required)
- `DELETE /api/news/:id` (auth required)
- `GET /api/institutions`
- `POST /api/institutions` (auth required)
- `PATCH /api/institutions/:id` (auth required)
- `DELETE /api/institutions/:id` (auth required)
- `GET /api/dashboard/stats` (auth required)
- `GET /api/quiz/daily`
- `POST /api/quiz/submit`
- `POST /api/newsletter/subscribe`
- `GET /api/jamb/cbt/questions`
- `POST /api/jamb/cbt/submit`
- `POST /api/jamb/result-checker`
- `POST /api/jamb/admission-status`
- `GET /api/jamb/subject-combination`
- `GET /api/jamb/syllabus`
- `GET /api/jamb/analytics`

## Environment Variables

Create `.env` in project root:

```env
PORT=4000
JWT_SECRET=replace_with_a_strong_secret_min_32_chars
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB_NAME=studyng
VITE_API_BASE_URL=http://localhost:4000/api
GNEWS_API_KEY=your_gnews_api_key_here
```

## Run Locally

Install:

```bash
npm install
```

Run frontend + backend together:

```bash
npm run dev:full
```

Important: if you run only `npm run dev` (frontend only), API-backed sections like News/Institutions can appear empty because the backend is not running.

Or run separately:

```bash
npm run server
npm run dev
```

## Build Frontend

```bash
npm run build
npm run preview
```

## Deployment

This app has two deployable parts:

1. Frontend (Vite static output from `dist`)
2. Backend (Node/Express server from `server/index.js`)

Set `VITE_API_BASE_URL` in frontend build environment to your deployed backend URL, for example:

`https://your-api-domain.com/api`

Ensure backend has:

- `MONGODB_URI` set to your managed MongoDB connection string
- `MONGODB_DB_NAME` set (for example `studyng`)
- `JWT_SECRET` set to a strong random secret (32+ chars)
- `CLIENT_ORIGIN` set to your frontend domain (or comma-separated allowed domains)
- HTTPS enabled at your hosting layer

Recommended production checklist:

1. Deploy backend to Render/Railway/Fly with environment variables above.
2. Deploy frontend to Vercel/Netlify with `VITE_API_BASE_URL=https://your-backend-domain/api`.
3. Verify `GET /api/health` returns `{ ok: true, db: "connected" }`.
4. Create one admin user via `/signup`, then manage content in `/dashboard`.
