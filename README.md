# AI Customer Support Automation Platform

Full-stack portfolio MVP using React, Node.js, Python FastAPI, Gemini API and MongoDB.

## Features
- Customer ticket creation, search, filtering and status tracking
- Automatic category, priority and sentiment detection
- AI-assisted response drafts (Gemini when configured; fallback rules otherwise)
- Complaint escalation
- Interactive support chat demo
- Dashboard metrics
- Docker Compose setup

> Portfolio MVP: replies are drafts, not automatically sent. The chat and AI workflows are demos. Add authentication, real customer channels, monitoring, rate limiting and operational policies before production use.

## Run with Docker (recommended)
1. Install and open Docker Desktop.
2. Copy `.env.example` to `.env`.
3. Optionally add your Gemini API key to `GEMINI_API_KEY`.
4. Open terminal in this project folder and run:
   ```bash
   docker compose up --build
   ```
5. Open http://localhost:5173
   - API health: http://localhost:5000/api/health
   - AI health: http://localhost:8000/health
6. Stop with Ctrl+C, then run `docker compose down`.

## Local run (without Docker)
Start MongoDB first.

Terminal 1:
```bash
cd ai-service
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
Terminal 2:
```bash
cd backend-node
npm install
# Windows PowerShell: Copy-Item .env.example .env
npm run dev
```
Terminal 3:
```bash
cd frontend
npm install
npm run dev
```

## Environment
See `.env.example`. Never commit real API keys or credentials.

## Demo
Create a ticket with a message such as "My payment was charged twice, please help urgently." The system analyzes it, suggests a response, and stores it in MongoDB. Open the ticket to review or escalate it.

## API
- GET /api/health
- GET /api/tickets
- POST /api/tickets
- GET /api/tickets/:id
- PATCH /api/tickets/:id
- POST /api/tickets/:id/analyze
- POST /api/tickets/:id/escalate
- POST /api/chat

## Resume bullet
Built a full-stack AI-assisted customer support platform using React, Node.js, FastAPI, MongoDB and Gemini API, featuring ticket categorization, priority and sentiment detection, response drafting, escalation tracking and an interactive support dashboard.
