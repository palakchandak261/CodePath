# CodePath — Adaptive Learning OS for CS Students

> Diagnoses exactly what you don't understand, then fixes it.

## Architecture Overview

```
codepath/
├── backend/          # Node.js + Express API server
├── python-engine/    # IRT diagnostic + SM-2 spaced repetition + concept graph
├── frontend/         # React.js dashboard + D3.js knowledge graph
├── mobile/           # Flutter app (daily reviews + streaks)
├── docker/           # Sandboxed code execution
└── docs/             # Architecture diagrams + API docs
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React.js, D3.js, Monaco Editor, TailwindCSS |
| Backend API | Node.js, Express, WebSocket |
| AI Engine | Google Gemini AI |
| Python Engine | IRT model, SM-2 algorithm, graph traversal |
| Databases | PostgreSQL (concept graph), MongoDB (user progress), Redis (SR queue) |
| Mobile | Flutter |
| DevOps | Docker, Docker Compose |

## Modules (Build Order)

1. **Module 1** — Concept Graph Database + Schema
2. **Module 2** — Knowledge DNA Diagnostic (IRT)
3. **Module 3** — Dynamic Roadmap Generator
4. **Module 4** — Socratic AI Engine (Gemini)
5. **Module 5** — Code Execution Sandbox (Docker)
6. **Module 6** — Spaced Repetition Engine (SM-2)
7. **Module 7** — Battle Rooms (WebSocket + Monaco)
8. **Module 8** — Flutter Mobile App
9. **Module 9** — Gamification Layer
10. **Module 10** — Polish + Deploy

## Quick Start

```bash
# 1. Install dependencies
cd backend && npm install
cd ../python-engine && pip install -r requirements.txt
cd ../frontend && npm install

# 2. Start databases
docker-compose up -d postgres mongo redis

# 3. Seed concept graph
cd python-engine && python seed_concept_graph.py

# 4. Start backend
cd backend && npm run dev

# 5. Start frontend
cd frontend && npm run dev
```
