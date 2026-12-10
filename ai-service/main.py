"""
Finman AI Microservice
======================
A lightweight FastAPI service that exposes ONLY the AI and ML endpoints.
The Java Spring Boot backend proxies requests to this service.
This service runs on port 8001.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional

import ai_engine
import ml

app = FastAPI(title="Finman AI Microservice", description="AI/ML endpoints for the Finman finance advisor")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Request Schemas ─────────────────────────────────────
class ChatRequest(BaseModel):
    message: str
    age: Optional[int] = 30
    risk_tolerance: Optional[str] = "Medium"
    monthly_income: Optional[float] = 0
    total_income: Optional[float] = 0
    total_expense: Optional[float] = 0
    total_savings: Optional[float] = 0

class SpendingAnalysisRequest(BaseModel):
    transactions: list  # List of dicts with {amount, type, category, date}

class BudgetRequest(BaseModel):
    income: float

class GoalAccelerationRequest(BaseModel):
    target_amount: float
    current_amount: float
    transactions: list  # List of dicts with {amount, type, category}

class RiskAnalysisRequest(BaseModel):
    age: Optional[int] = 30
    risk_tolerance: Optional[str] = "Medium"

class RecommendationRequest(BaseModel):
    age: int = 30
    monthly_income: float = 50000
    risk_tolerance: str = "Medium"
    goal: str = "Retirement"
    total_income: float = 0
    total_expense: float = 0
    total_savings: float = 0

# ─── Lightweight Transaction Object (replaces SQLAlchemy model) ─────
class SimpleTransaction:
    """A simple object to mimic the old SQLAlchemy Transaction model for ai_engine compatibility."""
    def __init__(self, data: dict):
        self.amount = data.get("amount", 0)
        self.type = data.get("type", "expense")
        self.category = data.get("category", "Other")
        from datetime import datetime
        date_str = data.get("date", None)
        if date_str:
            try:
                self.date = datetime.fromisoformat(str(date_str).replace("Z", "+00:00"))
            except:
                self.date = datetime.utcnow()
        else:
            self.date = datetime.utcnow()

# ─── Endpoints ────────────────────────────────────────────

@app.get("/health")
def health_check():
    return {"status": "ok", "service": "finman-ai-microservice"}


@app.post("/ai/chat")
def ai_chat(req: ChatRequest):
    """Process a chat message using the free GPT model via g4f."""
    user_details = {
        "age": req.age,
        "risk_tolerance": req.risk_tolerance,
        "monthly_income": req.monthly_income
    }
    # Create simple transaction objects for context
    # The Spring Boot backend will send summarized data, not full transactions
    class FakeTransaction:
        def __init__(self, amount, tx_type):
            self.amount = amount
            self.type = tx_type
    
    transactions = []
    if req.total_income > 0:
        transactions.append(FakeTransaction(req.total_income, "income"))
    if req.total_expense > 0:
        transactions.append(FakeTransaction(req.total_expense, "expense"))
    if req.total_savings > 0:
        transactions.append(FakeTransaction(req.total_savings, "savings"))
    
    response = ai_engine.process_chat(req.message, user_details, transactions)
    return {"reply": response}


@app.post("/ai/spending-analysis")
def spending_analysis(req: SpendingAnalysisRequest):
    """Analyze spending patterns from transaction data."""
    transactions = [SimpleTransaction(t) for t in req.transactions]
    analysis = ai_engine.analyze_spending(transactions)
    return {"analysis": analysis}


@app.post("/ai/generate-budget")
def generate_budget(req: BudgetRequest):
    """Generate a 50/30/20 budget breakdown."""
    budget = ai_engine.generate_budget(req.income)
    return {"budget": budget}


@app.post("/ai/goal-acceleration")
def goal_acceleration(req: GoalAccelerationRequest):
    """Suggest ways to reach a goal faster."""
    goal_dict = {
        "target_amount": req.target_amount,
        "current_amount": req.current_amount
    }
    transactions = [SimpleTransaction(t) for t in req.transactions]
    suggestion = ai_engine.suggest_goal_acceleration(goal_dict, transactions)
    return {"suggestion": suggestion}


@app.post("/ai/risk-analysis")
def risk_analysis(req: RiskAnalysisRequest):
    """Provide AI risk analysis based on user profile."""
    user_details = {
        "age": req.age,
        "risk_tolerance": req.risk_tolerance
    }
    analysis = ai_engine.analyze_risk(user_details)
    return analysis


@app.post("/ml/predict")
def ml_predict(req: RecommendationRequest):
    """Run the ML model to predict investment recommendations."""
    result = ml.predict_investment(
        age=req.age,
        monthly_income=req.monthly_income,
        risk_tolerance=req.risk_tolerance,
        goal=req.goal,
        total_income=req.total_income,
        total_expense=req.total_expense,
        total_savings=req.total_savings
    )

    # Get real-time market data for the top recommended instrument
    top_instrument = result["instruments"][0]["name"] if result["instruments"] else "Stocks"
    real_time_data = ml.get_real_time_data(top_instrument)

    return {
        "instruments": result["instruments"],
        "analysis": result["analysis"],
        "risk_profile": result["risk_profile"],
        "factors_considered": result["factors_considered"],
        "market_data": real_time_data
    }
