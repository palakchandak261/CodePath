# CodePath — Complete Setup Guide

## Prerequisites

Install these first:

| Tool | Download |
|------|---------|
| Node.js 20+ | https://nodejs.org |
| Python 3.11+ | https://python.org |
| Docker Desktop | https://docker.com/products/docker-desktop |
| Git | https://git.scm.com |

---

## Step 1 — Clone & Configure Environment

```bash
# Navigate to project
cd CodePath

# Copy environment file
copy backend\.env.example backend\.env
```

Edit `backend/.env` and fill in:
- `JWT_SECRET` → any random 32-char string (e.g. use: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
- `GEMINI_API_KEY` → get free key at https://aistudio.google.com/app/apikey

---

## Step 2 — Start Databases (Docker)

```bash
# Start PostgreSQL, MongoDB, Redis in background
docker-compose up -d postgres mongo redis

# Verify they're running
docker-compose ps
```

Wait ~10 seconds for databases to initialize.

---

## Step 3 — Install Backend Dependencies

```bash
cd backend
npm install
```

---

## Step 4 — Seed the Concept Graph

This creates all topics, concepts, prerequisite edges, and diagnostic questions:

```bash
cd backend
npm run seed
```

Expected output:
```
✅ Topic: Arrays & Strings
✅ Topic: Linked Lists
...
✅ 50 concepts inserted
✅ 40+ prerequisite edges inserted
✅ 5 diagnostic questions inserted
🎉 Concept graph seeded successfully!
```

---

## Step 5 — Start the Backend

```bash
cd backend
npm run dev
```

Expected output:
```
✅ PostgreSQL connected
✅ MongoDB connected
✅ Redis connected
🚀 CodePath Server running on port 5000
🔌 WebSocket server initialized at /battle
```

---

## Step 6 — Install & Start Frontend

Open a NEW terminal:

```bash
cd frontend
npm install
npm run dev
```

Visit: **http://localhost:3000**

---

## Step 7 — (Optional) Python Engine

Open another terminal:

```bash
cd python-engine
pip install -r requirements.txt
python main.py
```

Runs at: http://localhost:8002

---

## Step 8 — (Optional) Code Runner Docker

```bash
docker-compose up -d code-runner
```

---

## Testing the Full Flow

1. Go to http://localhost:3000
2. Click **Create account** → fill in your details
3. You'll be redirected to the **Diagnostic** page automatically
4. Complete the 20-question adaptive diagnostic
5. Click **Generate My Roadmap**
6. Explore:
   - `/knowledge-map` — D3.js graph of your knowledge state
   - `/socratic` — Ask AI tutor about any concept
   - `/review` — Spaced repetition reviews
   - `/battle` — Create/join a battle room

---

## API Endpoints Quick Reference

```
POST /api/auth/register
POST /api/auth/login
GET  /api/auth/me

POST /api/diagnostic/start
GET  /api/diagnostic/:id/next-question
POST /api/diagnostic/:id/answer
POST /api/diagnostic/:id/complete

POST /api/roadmap/generate
GET  /api/roadmap/active
PATCH /api/roadmap/:id/progress

POST /api/socratic/start
POST /api/socratic/:id/respond
POST /api/socratic/teach-back

GET  /api/spaced-rep/due
POST /api/spaced-rep/review
POST /api/spaced-rep/schedule

POST /api/battle/create
POST /api/battle/join
GET  /api/battle/:roomCode
POST /api/battle/:roomCode/debrief

GET  /api/progress/dashboard
GET  /api/progress/knowledge-map
GET  /api/progress/leaderboard

GET  /api/concepts
GET  /api/concepts/graph/full

POST /api/code/run
POST /api/code/submit
```

---

## Troubleshooting

**Docker not starting?**
```bash
docker-compose down -v
docker-compose up -d
```

**Seed fails with "relation does not exist"?**
The init.sql runs automatically when postgres container starts.
Wait 15 seconds after `docker-compose up` then run seed again.

**MongoDB auth error?**
Make sure MONGO_URI in .env matches: `mongodb://codepath:codepath_secret@localhost:27017/codepath_users?authSource=admin`

**Gemini API not working?**
Get a free API key at https://aistudio.google.com — it's free with generous limits.
