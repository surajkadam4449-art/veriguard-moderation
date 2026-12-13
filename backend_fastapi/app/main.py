import os
from datetime import datetime, timezone
from typing import Optional
import jwt
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from passlib.context import CryptContext
from pydantic import BaseModel
from sqlalchemy import create_engine, text

from .ai_engine import ModerationAIEngine
from .platforms.connectors import PLATFORM_SERVICES

app = FastAPI(title="VeriGuard Multi-Platform Moderation API", version="1.0.0")
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer()
ai_engine = ModerationAIEngine()

JWT_SECRET = os.getenv("JWT_SECRET_KEY") or os.urandom(32).hex()
PG_HOST = os.getenv("POSTGRES_HOST", "localhost")
PG_PORT = os.getenv("POSTGRES_PORT", "5432")
PG_DB = os.getenv("POSTGRES_DB", "veriguard_moderation")
PG_USER = os.getenv("POSTGRES_USER", "veriguard_user")
PG_PASS = os.getenv("POSTGRES_PASSWORD", "")

DATABASE_URL = f"postgresql+psycopg2://{PG_USER}:{PG_PASS}@{PG_HOST}:{PG_PORT}/{PG_DB}"
engine = create_engine(DATABASE_URL, pool_pre_ping=True)


class LoginRequest(BaseModel):
    email: str
    password: str


class ContentSubmitRequest(BaseModel):
    platform: str
    content_type: str = "text"
    author_handle: str
    text_body: str
    language: str = "en"


class CaseDecisionRequest(BaseModel):
    decision: str
    platform_action: Optional[str] = None


def verify_jwt(credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme)):
    try:
        return jwt.decode(credentials.credentials, JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token") from exc


@app.get("/health")
def health():
    return {"ok": True, "timestamp": datetime.now(timezone.utc).isoformat()}


@app.post("/api/auth/login")
def login(payload: LoginRequest):
    with engine.connect() as conn:
        row = conn.execute(
            text("SELECT id, email, password_hash, role, display_name FROM users WHERE email = :email"),
            {"email": payload.email},
        ).mappings().first()
    if not row or not pwd_context.verify(payload.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = jwt.encode(
        {"sub": str(row["id"]), "email": row["email"], "role": row["role"]},
        JWT_SECRET,
        algorithm="HS256",
    )
    return {"access_token": token, "role": row["role"], "display_name": row["display_name"]}


@app.post("/api/content/analyze")
def analyze_content(payload: ContentSubmitRequest):
    analysis = ai_engine.analyze_text(payload.text_body, payload.language)
    return {"platform": payload.platform, "analysis": analysis}


@app.get("/api/platforms")
def list_platforms():
    return {
        "platforms": [
            {
                "platform": name,
                "credentials_configured": svc.has_credentials(),
                "automated_actions_supported": svc.automated_actions_supported,
            }
            for name, svc in PLATFORM_SERVICES.items()
        ]
    }


@app.post("/api/cases/{case_id}/decision")
def decide_case(case_id: int, body: CaseDecisionRequest, user=Depends(verify_jwt)):
    if user.get("role") not in ("admin", "moderator"):
        raise HTTPException(status_code=403, detail="Moderator or Admin role required")
    with engine.begin() as conn:
        conn.execute(
            text(
                "UPDATE moderation_cases SET status = :status, platform_action_taken = :action, updated_at = NOW() WHERE id = :id"
            ),
            {"status": body.decision, "action": body.platform_action, "id": case_id},
        )
    return {"ok": True, "case_id": case_id, "decision": body.decision}
