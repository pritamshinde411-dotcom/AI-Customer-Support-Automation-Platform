import os
from typing import Optional
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="Customer Support AI Service", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

class AnalyzeRequest(BaseModel):
    message: str
    customer_name: Optional[str] = "Customer"

class ChatRequest(BaseModel):
    message: str

def analyze_text(message):
    t = message.lower()
    groups = {
        "Billing": ["refund","payment","charged","invoice","billing","price"],
        "Technical": ["error","bug","crash","not working","login","password"],
        "Shipping": ["delivery","shipping","order","tracking","package","late"],
        "Account": ["account","profile","sign in","verification"],
        "Complaint": ["complaint","unhappy","terrible","disappointed","poor service"]
    }
    category = next((k for k,v in groups.items() if any(w in t for w in v)), "General")
    priority = "High" if any(w in t for w in ["urgent","asap","immediately","fraud","stolen","charged twice"]) else ("Medium" if category != "General" else "Low")
    sentiment = "Negative" if any(w in t for w in ["angry","bad","terrible","disappointed","frustrated","unhappy","worst"]) else ("Positive" if any(w in t for w in ["thanks","thank you","great","happy","excellent"]) else "Neutral")
    return category, priority, sentiment

def fallback(message, category):
    return ("Thank you for contacting support. We’re sorry for the inconvenience. "
            f"We’ve recorded your {category.lower()} request for review. "
            "Please share a non-sensitive reference number if relevant. "
            "This is an AI-generated draft; review it before sending.")

async def ai_reply(message, category):
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if not key: return None
    try:
        import google.generativeai as genai
        genai.configure(api_key=key)
        model = genai.GenerativeModel(os.getenv("GEMINI_MODEL", "gemini-2.0-flash"))
        prompt = ("Draft a concise, empathetic customer support response. Do not claim a refund "
                  "or action is completed. Never request passwords, OTPs, or card details. "
                  f"Category: {category}. Customer message: {message}")
        result = model.generate_content(prompt)
        return (result.text or "").strip() or None
    except Exception:
        return None

@app.get("/health")
def health():
    return {"status":"ok","service":"ai-service"}

@app.post("/analyze")
async def analyze(req: AnalyzeRequest):
    category, priority, sentiment = analyze_text(req.message)
    reply = await ai_reply(req.message, category)
    return {"category":category,"priority":priority,"sentiment":sentiment,
            "suggestedReply":reply or fallback(req.message,category),
            "aiMode":"gemini" if reply else "fallback"}

@app.post("/chat")
async def chat(req: ChatRequest):
    category, priority, sentiment = analyze_text(req.message)
    reply = await ai_reply(req.message, category)
    if not reply:
        reply = ("Thanks for reaching out. I can help route your request. "
                 f"It appears to be a {category.lower()} query with {priority.lower()} priority. "
                 "Please describe the issue. Never share passwords, OTPs, or full card details.")
    return {"reply":reply,"category":category,"priority":priority,"sentiment":sentiment}
