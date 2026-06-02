"""
CodePath Python Engine
Exposes IRT and SM-2 algorithms as a FastAPI microservice.
The Node.js backend calls this for computationally intensive operations.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import uvicorn

from irt import estimate_theta, select_next_item, should_stop, theta_to_mastery, theta_to_level
from sm2 import calculate_quality, update_sm2

app = FastAPI(title="CodePath Python Engine", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── IRT Models ────────────────────────────────────────────────

class IRTResponse(BaseModel):
    a: float  # discrimination
    b: float  # difficulty
    c: float  # guessing
    correct: bool


class EstimateThetaRequest(BaseModel):
    responses: List[IRTResponse]
    initial_theta: float = 0.0


class SelectItemRequest(BaseModel):
    theta: float
    items: List[dict]  # [{id, a, b, c, conceptId}]
    used_ids: List[str] = []


class ShouldStopRequest(BaseModel):
    theta: float
    administered_items: List[IRTResponse]
    max_questions: int = 30
    target_se: float = 0.3


# ── SM-2 Models ───────────────────────────────────────────────

class QualityRequest(BaseModel):
    correct: bool
    time_spent_seconds: float
    expected_time_seconds: float = 60.0
    used_hint: bool = False


class SM2UpdateRequest(BaseModel):
    ease_factor: float = 2.5
    interval: int = 1
    repetitions: int = 0
    quality: int  # 0-5


# ── IRT Endpoints ─────────────────────────────────────────────

@app.post("/irt/estimate-theta")
def api_estimate_theta(req: EstimateThetaRequest):
    responses = [{"a": r.a, "b": r.b, "c": r.c, "correct": r.correct} for r in req.responses]
    theta = estimate_theta(responses, req.initial_theta)
    return {
        "theta": theta,
        "mastery_score": theta_to_mastery(theta),
        "mastery_level": theta_to_level(theta),
    }


@app.post("/irt/select-next-item")
def api_select_next_item(req: SelectItemRequest):
    item = select_next_item(req.theta, req.items, set(req.used_ids))
    return {"item": item}


@app.post("/irt/should-stop")
def api_should_stop(req: ShouldStopRequest):
    items = [{"a": r.a, "b": r.b, "c": r.c} for r in req.administered_items]
    result = should_stop(req.theta, items, req.max_questions, req.target_se)
    return result


# ── SM-2 Endpoints ────────────────────────────────────────────

@app.post("/sm2/quality")
def api_calculate_quality(req: QualityRequest):
    q = calculate_quality(req.correct, req.time_spent_seconds,
                          req.expected_time_seconds, req.used_hint)
    return {"quality": q}


@app.post("/sm2/update")
def api_update_sm2(req: SM2UpdateRequest):
    result = update_sm2(
        {"easeFactor": req.ease_factor, "interval": req.interval, "repetitions": req.repetitions},
        req.quality
    )
    return result


@app.get("/health")
def health():
    return {"status": "ok", "service": "codepath-python-engine"}


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8002, reload=True)
