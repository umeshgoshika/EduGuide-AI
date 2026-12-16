"""EduBot - Intelligent Conversational AI Framework for Educational Counseling,
Course Recommendation and Student Guidance.  FastAPI + SQLite3 backend."""
import base64
import csv
import hashlib
import hmac
import io
import json
import os
import re
import secrets
import sqlite3
import time
from collections import Counter
from contextlib import contextmanager
from datetime import datetime, timedelta
from typing import Optional

import requests
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "edubot.db")
SAMPLES_DIR = os.path.join(os.path.dirname(BASE_DIR), "sample_files")
DIST_DIR = os.path.join(os.path.dirname(BASE_DIR), "frontend", "dist")

ADMIN_USER = "Admin"
ADMIN_PASS = "admin123"

DEFAULT_MODELS = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
    "gemma-3-27b-it",
    "gemma-3-12b-it",
]

SYSTEM_PROMPT = """You are EduBot, a friendly and professional AI educational counselor.
You help students with: course recommendation, career guidance, admissions, scholarships,
study planning, skill gap analysis and academic problems.
Rules:
- Prefer recommending courses from the COURSE CATALOG below (mention the course code).
- Use the STUDENT DOCUMENTS (profile, transcript, interests) when present to personalise advice.
- Explain WHY each course fits (skills, interests, grades, career goals).
- Be concise, structured (short headings / bullet points), encouraging and practical.
- If information is missing, ask one or two short follow-up questions.
- Never invent fees or deadlines; say they should be verified with the institution."""

# ---------------------------------------------------------------- database
@contextmanager
def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


COURSES = [
    ("CS101", "Introduction to Programming with Python", "Computer Science", "Beginner", "8 weeks", "python,programming,logic,problem solving", "Software Developer,Data Analyst", "Learn programming fundamentals, data structures basics and scripting with Python."),
    ("CS201", "Data Structures & Algorithms", "Computer Science", "Intermediate", "12 weeks", "algorithms,data structures,coding,problem solving", "Software Engineer,Backend Developer", "Core DSA concepts: arrays, trees, graphs, sorting, dynamic programming."),
    ("CS301", "Full-Stack Web Development", "Computer Science", "Intermediate", "14 weeks", "html,css,javascript,react,fastapi,web", "Web Developer,Full-Stack Engineer", "Build modern web apps with React, REST APIs and databases."),
    ("CS305", "Database Management Systems", "Computer Science", "Intermediate", "10 weeks", "sql,database,sqlite,normalization,queries", "Database Administrator,Backend Developer", "Relational modelling, SQL, indexing and transactions."),
    ("AI201", "Machine Learning Foundations", "Artificial Intelligence", "Intermediate", "12 weeks", "machine learning,statistics,python,scikit-learn,math", "ML Engineer,Data Scientist", "Supervised and unsupervised learning, model evaluation and feature engineering."),
    ("AI301", "Deep Learning & Neural Networks", "Artificial Intelligence", "Advanced", "14 weeks", "deep learning,neural networks,pytorch,tensorflow,vision", "AI Engineer,Research Scientist", "CNNs, RNNs, transformers and practical deep learning projects."),
    ("AI305", "Natural Language Processing & Chatbots", "Artificial Intelligence", "Advanced", "10 weeks", "nlp,chatbot,llm,transformers,text,language", "NLP Engineer,Conversational AI Developer", "Text processing, embeddings, LLM prompting and conversational AI design."),
    ("DS210", "Data Analysis & Visualization", "Data Science", "Beginner", "8 weeks", "excel,pandas,visualization,statistics,dashboards,data", "Data Analyst,BI Analyst", "Clean, analyse and visualise data using Python, Excel and BI tools."),
    ("DS310", "Big Data & Cloud Analytics", "Data Science", "Advanced", "12 weeks", "spark,cloud,aws,big data,etl,data engineering", "Data Engineer,Cloud Analyst", "Distributed processing, data pipelines and cloud data warehouses."),
    ("CY220", "Cybersecurity Essentials", "Security", "Beginner", "8 weeks", "security,networking,ethical hacking,cryptography", "Security Analyst,SOC Analyst", "Threats, cryptography, network defence and secure coding basics."),
    ("EE240", "Embedded Systems & IoT", "Electronics", "Intermediate", "12 weeks", "arduino,iot,sensors,electronics,c,hardware", "Embedded Engineer,IoT Developer", "Microcontrollers, sensors and connected devices."),
    ("ME210", "CAD & Product Design", "Mechanical", "Beginner", "8 weeks", "cad,design,3d,drawing,manufacturing,creativity", "Design Engineer,Product Designer", "Parametric CAD modelling and design for manufacturing."),
    ("BA101", "Principles of Management", "Business", "Beginner", "6 weeks", "management,leadership,communication,teamwork", "Business Analyst,Manager", "Planning, organising, leading and controlling in modern organisations."),
    ("BA220", "Digital Marketing & Analytics", "Business", "Intermediate", "8 weeks", "marketing,seo,social media,analytics,branding,creativity", "Digital Marketer,Growth Analyst", "SEO, content, paid media and marketing analytics."),
    ("BA310", "Entrepreneurship & Startups", "Business", "Intermediate", "10 weeks", "startup,innovation,business model,finance,pitching", "Founder,Product Manager", "Idea validation, lean startup, funding and go-to-market."),
    ("FN210", "Financial Accounting & Analysis", "Finance", "Intermediate", "10 weeks", "accounting,finance,excel,investing,economics,math", "Financial Analyst,Accountant", "Financial statements, ratio analysis and budgeting."),
    ("DG150", "UI/UX Design Fundamentals", "Design", "Beginner", "8 weeks", "ui,ux,figma,design,creativity,prototyping", "UX Designer,Product Designer", "User research, wireframing, prototyping and usability testing."),
    ("BI201", "Bioinformatics & Computational Biology", "Life Sciences", "Intermediate", "12 weeks", "biology,genomics,python,statistics,research", "Bioinformatician,Research Associate", "Analyse biological data with computational and statistical tools."),
    ("HS120", "Psychology & Student Counselling Basics", "Humanities", "Beginner", "8 weeks", "psychology,empathy,communication,counselling,people", "Counsellor,HR Specialist", "Foundations of human behaviour, active listening and guidance."),
    ("LG110", "Academic Writing & Communication", "Languages", "Beginner", "6 weeks", "writing,english,communication,presentation,research", "Content Writer,Researcher", "Structured writing, referencing, presentations and critical reading."),
]

DEFAULT_ADMIN_ID = 0


def init_db():
    with db() as c:
        c.executescript(
            """
        CREATE TABLE IF NOT EXISTS users(
            id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL, salt TEXT NOT NULL, active INTEGER DEFAULT 1,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS chat_sessions(
            id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT DEFAULT 'New chat',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS messages(
            id INTEGER PRIMARY KEY AUTOINCREMENT, session_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
            role TEXT NOT NULL, content TEXT NOT NULL, model TEXT, intent TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS documents(
            id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, filename TEXT NOT NULL,
            content TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
        CREATE TABLE IF NOT EXISTS courses(
            code TEXT PRIMARY KEY, title TEXT, category TEXT, level TEXT, duration TEXT,
            skills TEXT, careers TEXT, description TEXT);
        """
        )
        if not c.execute("SELECT 1 FROM settings WHERE key='secret'").fetchone():
            c.execute("INSERT INTO settings VALUES('secret',?)", (secrets.token_hex(32),))
        if not c.execute("SELECT 1 FROM settings WHERE key='models'").fetchone():
            c.execute("INSERT INTO settings VALUES('models',?)", (json.dumps(DEFAULT_MODELS),))
        if not c.execute("SELECT 1 FROM settings WHERE key='temperature'").fetchone():
            c.execute("INSERT INTO settings VALUES('temperature','0.7')")
        if not c.execute("SELECT COUNT(*) FROM courses").fetchone()[0]:
            c.executemany("INSERT INTO courses VALUES(?,?,?,?,?,?,?,?)", COURSES)


def get_setting(key, default=None):
    with db() as c:
        r = c.execute("SELECT value FROM settings WHERE key=?", (key,)).fetchone()
    return r["value"] if r else default


def set_setting(key, value):
    with db() as c:
        c.execute("INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (key, value))


def get_api_key():
    return get_setting("api_key") or os.environ.get("GEMINI_API_KEY", "")


# ---------------------------------------------------------------- auth
def hash_pw(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 100_000).hex()


def make_token(payload, hours=24):
    payload = dict(payload, exp=int(time.time()) + hours * 3600)
    body = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode()
    sig = hmac.new(get_setting("secret").encode(), body.encode(), hashlib.sha256).hexdigest()
    return f"{body}.{sig}"


def read_token(token):
    try:
        body, sig = token.split(".")
        good = hmac.new(get_setting("secret").encode(), body.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, good):
            return None
        data = json.loads(base64.urlsafe_b64decode(body.encode()))
        return data if data["exp"] > time.time() else None
    except Exception:
        return None


def current_auth(authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Not authenticated")
    data = read_token(authorization[7:])
    if not data:
        raise HTTPException(401, "Session expired, please log in again")
    return data


def current_user(auth=Depends(current_auth)):
    if auth["role"] != "user":
        raise HTTPException(403, "User access only")
    with db() as c:
        u = c.execute("SELECT * FROM users WHERE id=?", (auth["uid"],)).fetchone()
    if not u or not u["active"]:
        raise HTTPException(403, "Account disabled or not found")
    return dict(u)


def admin_only(auth=Depends(current_auth)):
    if auth["role"] != "admin":
        raise HTTPException(403, "Admin access only")
    return auth


# ---------------------------------------------------------------- schemas
class SignupIn(BaseModel):
    name: str
    email: str
    password: str


class LoginIn(BaseModel):
    email: str
    password: str


class AdminLoginIn(BaseModel):
    username: str
    password: str


class MsgIn(BaseModel):
    content: str


class SettingsIn(BaseModel):
    api_key: Optional[str] = None
    models: Optional[list[str]] = None
    temperature: Optional[float] = None


class UserPatch(BaseModel):
    active: Optional[bool] = None
    password: Optional[str] = None
    name: Optional[str] = None


# ---------------------------------------------------------------- NLP helpers
INTENTS = {
    "Course Recommendation": ["course", "recommend", "subject", "learn", "study", "program", "syllabus", "elective", "module"],
    "Career Guidance": ["career", "job", "salary", "role", "profession", "internship", "placement", "future", "work"],
    "Admissions": ["admission", "apply", "application", "eligibility", "entrance", "college", "university", "deadline", "cutoff"],
    "Scholarships & Fees": ["scholarship", "fee", "fees", "loan", "funding", "financial aid", "tuition", "stipend"],
    "Study Skills & Exams": ["exam", "study plan", "revision", "marks", "grade", "gpa", "time management", "focus", "backlog"],
    "Skill Gap Analysis": ["skill", "gap", "improve", "roadmap", "weak", "strength", "certification"],
}
STOP = set("""a an the and or to of in on for with is are was be i me my we you your it this that what how can do does about
 from as at by should would could will please tell give want need like get which any some more also have has had not
 but so if then than their there them they our us s t""".split())


def classify_intent(text):
    t = text.lower()
    best, score = "General Query", 0
    for name, kws in INTENTS.items():
        s = sum(1 for k in kws if k in t)
        if s > score:
            best, score = name, s
    return best


def tokens(text):
    return [w for w in re.findall(r"[a-zA-Z+#]{3,}", text.lower()) if w not in STOP]


def offline_reply(message, docs_text):
    """Rule-based recommender used when every LLM model fails / no API key."""
    with db() as c:
        courses = [dict(r) for r in c.execute("SELECT * FROM courses")]
    q = set(tokens(message + " " + docs_text))
    scored = []
    for co in courses:
        hay = set(tokens(" ".join([co["title"], co["category"], co["skills"], co["careers"], co["description"]])))
        s = len(q & hay)
        if s:
            scored.append((s, co))
    scored.sort(key=lambda x: -x[0])
    greet = re.match(r"^\s*(hi|hello|hey|good (morning|afternoon|evening))\b", message.lower())
    if not scored or greet:
        return ("👋 Hi! I'm **EduBot**, your educational counselor.\n\nTell me about your **interests, favourite subjects, grades "
                "or career goals** (or upload your profile / transcript) and I'll recommend suitable courses.\n\n"
                "_Note: the AI model is currently unavailable, so I'm answering in basic rule-based mode._")
    out = ["### 🎓 Recommended courses for you\n"]
    for s, co in scored[:4]:
        out.append(f"- **{co['code']} – {co['title']}** ({co['level']}, {co['duration']})  \n  Skills: {co['skills']}  \n  Careers: {co['careers']}")
    out.append("\n_Rule-based mode: AI models are unavailable. Ask the admin to check API integration._")
    return "\n".join(out)


def catalog_text():
    with db() as c:
        rows = c.execute("SELECT * FROM courses").fetchall()
    return "\n".join(
        f"{r['code']} | {r['title']} | {r['category']} | {r['level']} | {r['duration']} | skills: {r['skills']} | careers: {r['careers']}"
        for r in rows
    )


# ---------------------------------------------------------------- Gemini with fallback
GEN_URL = "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent"


def call_model(api_key, model, system, history, temperature):
    contents = []
    for m in history:
        role = "user" if m["role"] == "user" else "model"
        if contents and contents[-1]["role"] == role:
            contents[-1]["parts"][0]["text"] += "\n" + m["content"]
        else:
            contents.append({"role": role, "parts": [{"text": m["content"]}]})
    body = {"contents": contents, "generationConfig": {"temperature": temperature, "maxOutputTokens": 2048}}
    if model.startswith("gemma"):  # Gemma (open models) don't support systemInstruction
        contents[0]["parts"][0]["text"] = system + "\n\n=== CONVERSATION ===\n" + contents[0]["parts"][0]["text"]
    else:
        body["systemInstruction"] = {"parts": [{"text": system}]}
    r = requests.post(GEN_URL.format(model), headers={"x-goog-api-key": api_key, "Content-Type": "application/json"}, json=body, timeout=60)
    if r.status_code != 200:
        try:
            msg = r.json()["error"]["message"]
        except Exception:
            msg = r.text[:200]
        raise RuntimeError(f"HTTP {r.status_code}: {msg[:200]}")
    data = r.json()
    try:
        text = "".join(p.get("text", "") for p in data["candidates"][0]["content"]["parts"]).strip()
    except Exception:
        raise RuntimeError("Empty / blocked response")
    if not text:
        raise RuntimeError("Empty response")
    return text


def generate(system, history, temperature):
    """Try each configured model in order. Returns (text, model_used, attempts)."""
    key = get_api_key()
    models = json.loads(get_setting("models", "[]")) or DEFAULT_MODELS
    attempts = []
    if not key:
        return None, "offline-rules", [{"model": "-", "error": "No API key configured"}]
    for m in models:
        try:
            return call_model(key, m, system, history, temperature), m, attempts
        except Exception as e:  # noqa
            attempts.append({"model": m, "error": str(e)[:200]})
    return None, "offline-rules", attempts


# ---------------------------------------------------------------- app
app = FastAPI(title="EduBot API")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
init_db()


@app.get("/api/health")
def health():
    return {"status": "ok"}


# ---- auth
@app.post("/api/auth/signup")
def signup(b: SignupIn):
    name, email = b.name.strip(), b.email.strip().lower()
    if len(name) < 2 or not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        raise HTTPException(400, "Enter a valid name and email")
    if len(b.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters")
    salt = secrets.token_hex(8)
    try:
        with db() as c:
            cur = c.execute("INSERT INTO users(name,email,password_hash,salt) VALUES(?,?,?,?)", (name, email, hash_pw(b.password, salt), salt))
            uid = cur.lastrowid
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Email already registered")
    return {"token": make_token({"role": "user", "uid": uid}), "user": {"id": uid, "name": name, "email": email, "role": "user"}}


@app.post("/api/auth/login")
def login(b: LoginIn):
    with db() as c:
        u = c.execute("SELECT * FROM users WHERE email=?", (b.email.strip().lower(),)).fetchone()
    if not u or not hmac.compare_digest(u["password_hash"], hash_pw(b.password, u["salt"])):
        raise HTTPException(401, "Invalid email or password")
    if not u["active"]:
        raise HTTPException(403, "Your account has been disabled by the admin")
    return {"token": make_token({"role": "user", "uid": u["id"]}), "user": {"id": u["id"], "name": u["name"], "email": u["email"], "role": "user"}}


@app.post("/api/auth/admin-login")
def admin_login(b: AdminLoginIn):
    if b.username.strip().lower() != ADMIN_USER.lower() or not hmac.compare_digest(b.password, ADMIN_PASS):
        raise HTTPException(401, "Invalid admin credentials")
    return {"token": make_token({"role": "admin", "uid": DEFAULT_ADMIN_ID}), "user": {"id": 0, "name": "Administrator", "role": "admin"}}


# ---- courses
@app.get("/api/courses")
def courses(_=Depends(current_auth)):
    with db() as c:
        return [dict(r) for r in c.execute("SELECT * FROM courses ORDER BY category, code")]


# ---- documents
@app.get("/api/docs")
def list_docs(u=Depends(current_user)):
    with db() as c:
        rows = c.execute("SELECT id,filename,LENGTH(content) AS size,created_at FROM documents WHERE user_id=? ORDER BY id DESC", (u["id"],)).fetchall()
    return [dict(r) for r in rows]


def extract_text(filename, raw: bytes):
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    if ext == "pdf":
        try:
            from pypdf import PdfReader
            return "\n".join((p.extract_text() or "") for p in PdfReader(io.BytesIO(raw)).pages)
        except ImportError:
            raise HTTPException(400, "PDF support needs: pip install pypdf")
    if ext not in ("txt", "csv", "json", "md", "tsv"):
        raise HTTPException(400, "Supported files: .txt .csv .json .md .pdf")
    text = raw.decode("utf-8", errors="replace")
    if ext == "csv":
        rows = list(csv.reader(io.StringIO(text)))
        text = "\n".join(" | ".join(r) for r in rows)
    return text


@app.post("/api/docs")
async def upload_doc(file: UploadFile = File(...), u=Depends(current_user)):
    raw = await file.read()
    if len(raw) > 500_000:
        raise HTTPException(400, "File too large (max 500 KB)")
    text = extract_text(file.filename or "file.txt", raw).strip()[:20000]
    if not text:
        raise HTTPException(400, "Could not read any text from this file")
    with db() as c:
        cur = c.execute("INSERT INTO documents(user_id,filename,content) VALUES(?,?,?)", (u["id"], file.filename, text))
    return {"id": cur.lastrowid, "filename": file.filename, "size": len(text)}


@app.delete("/api/docs/{did}")
def delete_doc(did: int, u=Depends(current_user)):
    with db() as c:
        c.execute("DELETE FROM documents WHERE id=? AND user_id=?", (did, u["id"]))
    return {"ok": True}


# ---- chat
@app.get("/api/chat/sessions")
def sessions(u=Depends(current_user)):
    with db() as c:
        rows = c.execute("SELECT * FROM chat_sessions WHERE user_id=? ORDER BY id DESC", (u["id"],)).fetchall()
    return [dict(r) for r in rows]


@app.post("/api/chat/sessions")
def new_session(u=Depends(current_user)):
    with db() as c:
        cur = c.execute("INSERT INTO chat_sessions(user_id) VALUES(?)", (u["id"],))
        row = c.execute("SELECT * FROM chat_sessions WHERE id=?", (cur.lastrowid,)).fetchone()
    return dict(row)


def own_session(c, sid, uid):
    s = c.execute("SELECT * FROM chat_sessions WHERE id=? AND user_id=?", (sid, uid)).fetchone()
    if not s:
        raise HTTPException(404, "Chat not found")
    return s


@app.delete("/api/chat/sessions/{sid}")
def del_session(sid: int, u=Depends(current_user)):
    with db() as c:
        own_session(c, sid, u["id"])
        c.execute("DELETE FROM messages WHERE session_id=?", (sid,))
        c.execute("DELETE FROM chat_sessions WHERE id=?", (sid,))
    return {"ok": True}


@app.get("/api/chat/sessions/{sid}/messages")
def get_messages(sid: int, u=Depends(current_user)):
    with db() as c:
        own_session(c, sid, u["id"])
        rows = c.execute("SELECT id,role,content,model,created_at FROM messages WHERE session_id=? ORDER BY id", (sid,)).fetchall()
    return [dict(r) for r in rows]


@app.post("/api/chat/sessions/{sid}/message")
def send_message(sid: int, b: MsgIn, u=Depends(current_user)):
    text = b.content.strip()
    if not text:
        raise HTTPException(400, "Message is empty")
    text = text[:4000]
    with db() as c:
        s = own_session(c, sid, u["id"])
        c.execute("INSERT INTO messages(session_id,user_id,role,content,intent) VALUES(?,?,?,?,?)", (sid, u["id"], "user", text, classify_intent(text)))
        if s["title"] == "New chat":
            c.execute("UPDATE chat_sessions SET title=? WHERE id=?", (text[:48], sid))
        hist = [dict(r) for r in c.execute("SELECT role,content FROM messages WHERE session_id=? ORDER BY id DESC LIMIT 14", (sid,))][::-1]
        docs = [dict(r) for r in c.execute("SELECT filename,content FROM documents WHERE user_id=? ORDER BY id DESC LIMIT 4", (u["id"],))]
    docs_text = "\n\n".join(f"--- {d['filename']} ---\n{d['content'][:5000]}" for d in docs)
    system = SYSTEM_PROMPT + f"\n\nStudent name: {u['name']}\n\n=== COURSE CATALOG ===\n{catalog_text()}"
    system += f"\n\n=== STUDENT DOCUMENTS ===\n{docs_text}" if docs_text else "\n\n(No student documents uploaded yet.)"
    temp = float(get_setting("temperature", "0.7"))
    reply, model, attempts = generate(system, hist, temp)
    if reply is None:
        reply = offline_reply(text, docs_text)
    with db() as c:
        cur = c.execute("INSERT INTO messages(session_id,user_id,role,content,model) VALUES(?,?,?,?,?)", (sid, u["id"], "assistant", reply, model))
        row = c.execute("SELECT id,role,content,model,created_at FROM messages WHERE id=?", (cur.lastrowid,)).fetchone()
        title = c.execute("SELECT title FROM chat_sessions WHERE id=?", (sid,)).fetchone()["title"]
    return {"message": dict(row), "title": title, "fallback_attempts": len(attempts)}


# ---- admin: settings / API integration
def mask(k):
    return "" if not k else (k[:4] + "•" * 8 + k[-4:] if len(k) > 10 else "•" * len(k))


@app.get("/api/admin/settings")
def admin_get_settings(_=Depends(admin_only)):
    k = get_api_key()
    return {
        "api_key_masked": mask(k), "has_key": bool(k),
        "key_source": "database" if get_setting("api_key") else ("environment" if k else "none"),
        "models": json.loads(get_setting("models", "[]")), "temperature": float(get_setting("temperature", "0.7")),
        "default_models": DEFAULT_MODELS,
    }


@app.put("/api/admin/settings")
def admin_put_settings(b: SettingsIn, _=Depends(admin_only)):
    if b.api_key is not None:
        set_setting("api_key", b.api_key.strip())
    if b.models is not None:
        models = [m.strip() for m in b.models if m.strip()]
        if not models:
            raise HTTPException(400, "Add at least one model")
        set_setting("models", json.dumps(models))
    if b.temperature is not None:
        set_setting("temperature", str(max(0.0, min(1.5, b.temperature))))
    return admin_get_settings()


@app.post("/api/admin/test-api")
def admin_test(_=Depends(admin_only)):
    key = get_api_key()
    if not key:
        raise HTTPException(400, "No API key configured")
    results = []
    for m in json.loads(get_setting("models", "[]")):
        t0 = time.time()
        try:
            out = call_model(key, m, "You are a test bot.", [{"role": "user", "content": "Reply with the single word OK"}], 0)
            results.append({"model": m, "ok": True, "ms": int((time.time() - t0) * 1000), "reply": out[:40]})
        except Exception as e:  # noqa
            results.append({"model": m, "ok": False, "ms": int((time.time() - t0) * 1000), "error": str(e)[:200]})
    return results


# ---- admin: users
@app.get("/api/admin/users")
def admin_users(q: str = "", _=Depends(admin_only)):
    with db() as c:
        rows = c.execute(
            """SELECT u.id,u.name,u.email,u.active,u.created_at,
               (SELECT COUNT(*) FROM chat_sessions s WHERE s.user_id=u.id) AS chats,
               (SELECT COUNT(*) FROM messages m WHERE m.user_id=u.id AND m.role='user') AS messages,
               (SELECT COUNT(*) FROM documents d WHERE d.user_id=u.id) AS docs
               FROM users u WHERE u.name LIKE ? OR u.email LIKE ? ORDER BY u.id DESC""",
            (f"%{q}%", f"%{q}%"),
        ).fetchall()
    return [dict(r) for r in rows]


@app.patch("/api/admin/users/{uid}")
def admin_patch_user(uid: int, b: UserPatch, _=Depends(admin_only)):
    with db() as c:
        if not c.execute("SELECT 1 FROM users WHERE id=?", (uid,)).fetchone():
            raise HTTPException(404, "User not found")
        if b.active is not None:
            c.execute("UPDATE users SET active=? WHERE id=?", (1 if b.active else 0, uid))
        if b.name:
            c.execute("UPDATE users SET name=? WHERE id=?", (b.name.strip(), uid))
        if b.password:
            if len(b.password) < 6:
                raise HTTPException(400, "Password must be at least 6 characters")
            salt = secrets.token_hex(8)
            c.execute("UPDATE users SET password_hash=?, salt=? WHERE id=?", (hash_pw(b.password, salt), salt, uid))
    return {"ok": True}


@app.delete("/api/admin/users/{uid}")
def admin_delete_user(uid: int, _=Depends(admin_only)):
    with db() as c:
        for t in ("messages", "chat_sessions", "documents"):
            c.execute(f"DELETE FROM {t} WHERE user_id=?", (uid,))
        c.execute("DELETE FROM users WHERE id=?", (uid,))
    return {"ok": True}


# ---- admin: stats / history
@app.get("/api/admin/stats")
def admin_stats(_=Depends(admin_only)):
    with db() as c:
        one = lambda q: c.execute(q).fetchone()[0]  # noqa
        return {
            "users": one("SELECT COUNT(*) FROM users"), "active_users": one("SELECT COUNT(*) FROM users WHERE active=1"),
            "chats": one("SELECT COUNT(*) FROM chat_sessions"), "questions": one("SELECT COUNT(*) FROM messages WHERE role='user'"),
            "documents": one("SELECT COUNT(*) FROM documents"), "courses": one("SELECT COUNT(*) FROM courses"),
            "ai_ready": bool(get_api_key()),
        }


@app.get("/api/admin/history")
def admin_history(user_id: Optional[int] = None, q: str = "", _=Depends(admin_only)):
    sql = """SELECT s.id,s.title,s.created_at,u.name AS user_name,u.email,
             (SELECT COUNT(*) FROM messages m WHERE m.session_id=s.id) AS messages,
             (SELECT MAX(created_at) FROM messages m WHERE m.session_id=s.id) AS last_activity
             FROM chat_sessions s JOIN users u ON u.id=s.user_id WHERE 1=1"""
    args = []
    if user_id:
        sql += " AND s.user_id=?"
        args.append(user_id)
    if q:
        sql += " AND (s.title LIKE ? OR EXISTS(SELECT 1 FROM messages m WHERE m.session_id=s.id AND m.content LIKE ?))"
        args += [f"%{q}%", f"%{q}%"]
    sql += " ORDER BY s.id DESC LIMIT 300"
    with db() as c:
        return [dict(r) for r in c.execute(sql, args)]


@app.get("/api/admin/history/{sid}")
def admin_history_detail(sid: int, _=Depends(admin_only)):
    with db() as c:
        rows = c.execute("SELECT role,content,model,intent,created_at FROM messages WHERE session_id=? ORDER BY id", (sid,)).fetchall()
    return [dict(r) for r in rows]


@app.get("/api/admin/analytics")
def admin_analytics(_=Depends(admin_only)):
    with db() as c:
        q = c.execute("SELECT content,intent,created_at,user_id FROM messages WHERE role='user'").fetchall()
        models = c.execute("SELECT model,COUNT(*) n FROM messages WHERE role='assistant' GROUP BY model ORDER BY n DESC").fetchall()
        top_users = c.execute(
            """SELECT u.name,COUNT(*) n FROM messages m JOIN users u ON u.id=m.user_id
               WHERE m.role='user' GROUP BY u.id ORDER BY n DESC LIMIT 5""").fetchall()
    today = datetime.utcnow().date()
    days = [(today - timedelta(days=i)).isoformat() for i in range(13, -1, -1)]
    per_day = Counter(r["created_at"][:10] for r in q)
    words = Counter(w for r in q for w in tokens(r["content"]))
    return {
        "per_day": [{"date": d, "count": per_day.get(d, 0)} for d in days],
        "intents": [{"name": k, "count": v} for k, v in Counter(r["intent"] or "General Query" for r in q).most_common()],
        "models": [{"name": r["model"] or "unknown", "count": r["n"]} for r in models],
        "keywords": [{"word": w, "count": n} for w, n in words.most_common(20)],
        "top_users": [{"name": r["name"], "count": r["n"]} for r in top_users],
        "total_questions": len(q),
    }


# ---- static: sample files + built frontend
if os.path.isdir(SAMPLES_DIR):
    app.mount("/samples", StaticFiles(directory=SAMPLES_DIR), name="samples")

if os.path.isdir(DIST_DIR):
    app.mount("/assets", StaticFiles(directory=os.path.join(DIST_DIR, "assets")), name="assets")

    @app.get("/{path:path}")
    def spa(path: str):
        if path.startswith("api/"):
            raise HTTPException(404)
        f = os.path.join(DIST_DIR, path)
        return FileResponse(f if path and os.path.isfile(f) else os.path.join(DIST_DIR, "index.html"))
