# AI Chat — Gemini powered chatbot

React + Vite + Tailwind frontend aur Express backend wala AI chatbot. Gemini (`gemini-2.5-flash`) se jawab **stream** hote hain.

## Features
- Streaming replies (Server-Sent Events) + **Stop generating**
- Markdown, tables, code blocks with syntax highlighting + **Copy code**
- Multi-turn context (last 20 messages AI ko jaate hain)
- Kai conversations — localStorage me save, new / rename / delete / search
- Regenerate, edit & resend last message, copy message
- Persona picker: Assistant, Code Helper, Teacher, Writer
- Dark / light mode (yaad rehta hai), fully responsive (320px se 4K tak), mobile drawer sidebar
- Saaf errors: AI key missing, galat key, quota khatam, server offline
- Security: API key sirf server pe, CORS allow-list, input length limits, per-IP rate limit (20 req/min)

## Local setup
```bash
# Backend
cd backend
cp .env.example .env      # GEMINI_API_KEY daalein (ya UI test ke liye AI_MOCK=true)
npm install
npm run dev               # http://localhost:3000

# Frontend (doosre terminal me)
cd frontend
npm install
npm run dev               # http://localhost:5173 — /api apne aap backend pe proxy hota hai
```

## Deploy (Render)
**Backend (Web Service, root `backend`)** — Build: `npm install`, Start: `npm start`
Env: `GEMINI_API_KEY` (zaroori), `CORS_ORIGIN` (frontend URL), optional `GEMINI_MODEL`. `AI_MOCK` production me set mat karna.

**Frontend (Static Site, root `frontend`)** — Build: `npm install && npm run build`, Publish dir: `dist`
Env: `VITE_API_URL` = backend URL (jaise `https://ai-chat-oqf2.onrender.com`).

**Ek hi service chahiye?** Backend `frontend/dist` mile to use khud serve karta hai: root repo, Build `cd frontend && npm install && npm run build && cd ../backend && npm install`, Start `cd backend && npm start`.
