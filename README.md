# 🎓 EduBot – An Intelligent Conversational AI Framework for Automated Educational Counseling, Course Recommendation and Student Guidance

| Layer | Tech |
|---|---|
| Frontend | React 18 + Vite |
| Backend | Python + FastAPI |
| Database | SQLite3 (auto-created: `backend/edubot.db`) |
| LLM | Google AI Studio – Gemini + open Gemma models, **auto-fallback** across a model list |

## Run it

**1. Backend** (terminal 1)
```bash
cd backend
python -m venv venv && source venv/bin/activate     # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

**2. Frontend** (terminal 2)
```bash
cd frontend
npm install
npm run dev          # open http://localhost:5173
```
(Optional single-server mode: `npm run build` in `frontend`, then open http://localhost:8000 – FastAPI serves the built app.)

## Logins
| Role | Credentials |
|---|---|
| **Admin** | `/admin/login` → username **Admin**, password **admin123** (fixed) |
| **User** | Sign up on `/signup`, then sign in on `/login` |

## Add the Gemini API key
1. Create a free key at https://aistudio.google.com/apikey
2. Admin → **API Integration** → paste key → **Save** → **Test all models**
   (or set env var `GEMINI_API_KEY` before starting the backend).

**Fallback:** models are tried top-to-bottom (default: `gemini-2.5-flash` → `gemini-2.5-flash-lite` → `gemini-2.0-flash` → `gemma-3-27b-it` → `gemma-3-12b-it`).
Reorder / add / remove them in the admin panel. If every model fails (or no key), a built-in rule-based course recommender still answers.

## Features
**Admin:** Dashboard · API Integration (key, model order, temperature, live test) · User Management (search, enable/disable, reset password, delete) · History Analysis (per-day chart, intent breakdown, model usage, top users, trending keywords, searchable full transcripts).

**User:** Sign up / Sign in · Chatbot with saved chat sessions, markdown answers, quick-prompt chips · Upload profile / transcript / goals (`.txt .csv .json .md .pdf`) which the AI uses to personalise advice · Course catalog (20 seeded courses) used for recommendations.

## Sample files (`sample_files/`, also downloadable inside the chat sidebar)
- `student_profile.txt` – profile, goals, constraints
- `transcript.csv` – semester grades
- `interests_and_goals.json` – a commerce student's interests/goals
- `course_catalog_reference.csv` – reference catalog

Try: upload `student_profile.txt` + `transcript.csv`, then ask *"Recommend courses based on my uploaded profile"*.

## Structure
```
edubot/
├─ backend/   main.py  requirements.txt
├─ frontend/  src/ (pages/user, pages/admin, App.jsx, api.js, styles.css)
└─ sample_files/
```
