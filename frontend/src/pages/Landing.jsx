import React from 'react'
import { Link } from 'react-router-dom'

const features = [
  { icon: '🎯', title: 'Course Recommendation', text: 'Personalised course suggestions matched to your interests, grades and career goals.', c: 'g1' },
  { icon: '🧭', title: 'Career Guidance', text: 'Explore roles, skill gaps and learning roadmaps with an AI counselor.', c: 'g2' },
  { icon: '📄', title: 'Upload & Personalise', text: 'Upload your profile, transcript or goals and get advice that fits you.', c: 'g3' },
  { icon: '🛡️', title: 'Always Available', text: 'Multi-model AI with automatic fallback keeps guidance online 24/7.', c: 'g4' },
]

export default function Landing() {
  return (
    <div className="landing">
      <div className="blob b1" /><div className="blob b2" /><div className="blob b3" />
      <header className="nav">
        <div className="brand"><span className="logo">🎓</span> EduBot</div>
        <div className="nav-links">
          <Link className="btn ghost" to="/login">Sign in</Link>
          <Link className="btn primary" to="/signup">Get started</Link>
        </div>
      </header>
      <section className="hero">
        <span className="pill">✨ Intelligent Conversational AI Framework</span>
        <h1>Your AI guide for <span className="grad-text">education, courses & careers</span></h1>
        <p>Chat with EduBot to discover the right courses, plan your studies and make confident career decisions – powered by Google Gemini with automatic model fallback.</p>
        <div className="hero-cta">
          <Link className="btn primary lg" to="/signup">Start chatting free →</Link>
          <Link className="btn ghost lg" to="/login">I already have an account</Link>
        </div>
        <div className="chat-preview">
          <div className="bubble-demo user">I love AI and building apps. Which courses should I take?</div>
          <div className="bubble-demo bot">Great combo! 🎯 I recommend <b>AI201 Machine Learning</b>, <b>CS301 Full-Stack Web</b> and <b>AI305 NLP & Chatbots</b>.</div>
        </div>
      </section>
      <section className="features">
        {features.map((f) => (
          <div key={f.title} className={`feature ${f.c}`}>
            <div className="f-icon">{f.icon}</div>
            <h3>{f.title}</h3>
            <p>{f.text}</p>
          </div>
        ))}
      </section>
      <footer className="foot">
        <span>© {new Date().getFullYear()} EduBot</span>
        <Link to="/admin/login">Admin login</Link>
      </footer>
    </div>
  )
}
