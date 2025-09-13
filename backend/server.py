from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr
from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta
from typing import List, Optional, Dict, Any
from dotenv import load_dotenv
import os
import logging
import uuid
import secrets
from pathlib import Path

# Load environment variables
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Import integrations
from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest

# Configuration
SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-here")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30
EMERGENT_LLM_KEY = os.getenv("EMERGENT_LLM_KEY")
STRIPE_API_KEY = os.getenv("STRIPE_API_KEY")

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# JWT token handling
security = HTTPBearer()

app = FastAPI(title="MoneyBall Pool API")
api_router = APIRouter(prefix="/api")

# User Models
class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str
    full_name: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class SocialLoginRequest(BaseModel):
    provider: str  # 'google' or 'apple'
    id_token: str
    email: str
    name: Optional[str] = None
    username: Optional[str] = None

class User(BaseModel):
    id: str
    username: str
    email: str
    full_name: Optional[str] = None
    balance: float = 0.0
    total_games: int = 0
    games_won: int = 0
    created_at: datetime
    kyc_verified: bool = False

class Token(BaseModel):
    access_token: str
    token_type: str

class PasswordResetRequest(BaseModel):
    email: EmailStr

class PasswordReset(BaseModel):
    token: str
    new_password: str

# Game Models
class GameCreate(BaseModel):
    game_type: str  # "practice", "casual", "bitcoin"
    bet_amount: Optional[float] = 0.0

class Game(BaseModel):
    id: str
    player1_id: str
    player2_id: Optional[str] = None
    game_type: str
    bet_amount: float = 0.0
    status: str = "waiting"  # waiting, active, completed
    winner_id: Optional[str] = None
    created_at: datetime
    game_data: Optional[Dict[str, Any]] = {}

# Payment Models
class PaymentPackage(BaseModel):
    package_id: str
    amount: float
    currency: str = "usd"

class PaymentTransaction(BaseModel):
    id: str
    user_id: str
    session_id: str
    amount: float
    currency: str
    payment_status: str
    metadata: Dict[str, Any]
    created_at: datetime

# KYC Models
class KYCSubmission(BaseModel):
    user_id: str
    document_type: str
    document_image: str  # base64 encoded
    status: str = "pending"
    submitted_at: datetime

# Tournament Models
class Tournament(BaseModel):
    id: str
    name: str
    entry_fee: float
    prize_pool: float
    max_players: int
    current_players: int = 0
    status: str = "open"  # open, in_progress, completed
    start_time: datetime
    participants: List[str] = []

# AI Chat Models
class ChatMessage(BaseModel):
    message: str

class ChatResponse(BaseModel):
    response: str
    timestamp: datetime

# Helper functions
def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    user = await db.users.find_one({"_id": user_id})
    if user is None:
        raise credentials_exception
    return user

# Authentication Endpoints
@api_router.post("/auth/register", response_model=Token)
async def register(user: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"$or": [{"email": user.email}, {"username": user.username}]})
    if existing_user:
        raise HTTPException(status_code=400, detail="User already exists")
    
    # Create new user
    user_id = str(uuid.uuid4())
    hashed_password = get_password_hash(user.password)
    
    new_user = {
        "_id": user_id,
        "username": user.username,
        "email": user.email,
        "full_name": user.full_name,
        "hashed_password": hashed_password,
        "balance": 0.0,
        "total_games": 0,
        "games_won": 0,
        "created_at": datetime.utcnow(),
        "kyc_verified": False
    }
    
    await db.users.insert_one(new_user)
    
    # Create access token
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user_id}, expires_delta=access_token_expires
    )
    
    return {"access_token": access_token, "token_type": "bearer"}

@api_router.post("/auth/login", response_model=Token)
async def login(user_credentials: UserLogin):
    user = await db.users.find_one({"email": user_credentials.email})
    if not user or not verify_password(user_credentials.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user["_id"]}, expires_delta=access_token_expires
    )
    
    return {"access_token": access_token, "token_type": "bearer"}

@api_router.post("/auth/forgot-password")
async def request_password_reset(request: PasswordResetRequest):
    user = await db.users.find_one({"email": request.email})
    if not user:
        # Don't reveal if email exists or not
        return {"message": "If the email exists, a reset link has been sent"}
    
    # Generate reset token
    reset_token = secrets.token_urlsafe(32)
    reset_expires = datetime.utcnow() + timedelta(hours=1)
    
    # Store reset token
    await db.password_resets.update_one(
        {"email": request.email},
        {"$set": {
            "token": reset_token,
            "expires_at": reset_expires,
            "created_at": datetime.utcnow()
        }},
        upsert=True
    )
    
    return {"message": "If the email exists, a reset link has been sent"}

@api_router.post("/auth/reset-password")
async def reset_password(reset_data: PasswordReset):
    # Find reset token
    reset_record = await db.password_resets.find_one({"token": reset_data.token})
    if not reset_record or reset_record["expires_at"] < datetime.utcnow():
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    
    # Update user password
    hashed_password = get_password_hash(reset_data.new_password)
    await db.users.update_one(
        {"email": reset_record["email"]},
        {"$set": {"hashed_password": hashed_password}}
    )
    
    # Delete reset token
    await db.password_resets.delete_one({"token": reset_data.token})
    
    return {"message": "Password reset successful"}

@api_router.post("/auth/social-login", response_model=Token)
async def social_login(social_data: SocialLoginRequest):
    try:
        # Check if user exists with this email
        existing_user = await db.users.find_one({"email": social_data.email})
        
        if existing_user:
            # User exists, log them in
            user_id = existing_user["_id"]
        else:
            # Create new user from social login
            user_id = str(uuid.uuid4())
            username = social_data.username or social_data.email.split("@")[0]
            
            # Ensure unique username
            counter = 1
            original_username = username
            while await db.users.find_one({"username": username}):
                username = f"{original_username}{counter}"
                counter += 1
            
            new_user = {
                "_id": user_id,
                "username": username,
                "email": social_data.email,
                "full_name": social_data.name or "",
                "hashed_password": "",  # No password for social login
                "balance": 0.0,
                "total_games": 0,
                "games_won": 0,
                "created_at": datetime.utcnow(),
                "kyc_verified": False,
                "auth_provider": social_data.provider,
                "social_id": social_data.id_token[:50]  # Store first 50 chars as identifier
            }
            
            await db.users.insert_one(new_user)
        
        # Create access token
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": user_id}, expires_delta=access_token_expires
        )
        
        return {"access_token": access_token, "token_type": "bearer"}
        
    except Exception as e:
        logging.error(f"Social login error: {e}")
        raise HTTPException(status_code=400, detail="Social login failed")

@api_router.get("/auth/me", response_model=User)
async def get_current_user_info(current_user: dict = Depends(get_current_user)):
    return User(
        id=current_user["_id"],
        username=current_user["username"],
        email=current_user["email"],
        full_name=current_user.get("full_name"),
        balance=current_user.get("balance", 0.0),
        total_games=current_user.get("total_games", 0),
        games_won=current_user.get("games_won", 0),
        created_at=current_user["created_at"],
        kyc_verified=current_user.get("kyc_verified", False)
    )

# Game Endpoints
@api_router.post("/games/create", response_model=Game)
async def create_game(game_data: GameCreate, current_user: dict = Depends(get_current_user)):
    game_id = str(uuid.uuid4())
    
    new_game = {
        "_id": game_id,
        "player1_id": current_user["_id"],
        "player2_id": None,
        "game_type": game_data.game_type,
        "bet_amount": game_data.bet_amount,
        "status": "waiting",
        "winner_id": None,
        "created_at": datetime.utcnow(),
        "game_data": {}
    }
    
    await db.games.insert_one(new_game)
    
    return Game(**new_game, id=game_id)

@api_router.get("/games/active", response_model=List[Game])
async def get_active_games(current_user: dict = Depends(get_current_user)):
    games = await db.games.find({
        "$or": [
            {"player1_id": current_user["_id"]},
            {"player2_id": current_user["_id"]}
        ],
        "status": {"$in": ["waiting", "active"]}
    }).to_list(100)
    
    return [Game(**game, id=game["_id"]) for game in games]

@api_router.post("/games/{game_id}/join")
async def join_game(game_id: str, current_user: dict = Depends(get_current_user)):
    game = await db.games.find_one({"_id": game_id})
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    
    if game["status"] != "waiting":
        raise HTTPException(status_code=400, detail="Game is not available to join")
    
    if game["player1_id"] == current_user["_id"]:
        raise HTTPException(status_code=400, detail="Cannot join your own game")
    
    # Update game with player 2
    await db.games.update_one(
        {"_id": game_id},
        {"$set": {
            "player2_id": current_user["_id"],
            "status": "active"
        }}
    )
    
    return {"message": "Successfully joined game"}

# Payment Endpoints
PAYMENT_PACKAGES = {
    "small": 5.0,
    "medium": 15.0,
    "large": 50.0,
    "premium": 100.0
}

@api_router.post("/payments/checkout/session")
async def create_checkout_session(
    request: Request,
    package_data: PaymentPackage,
    current_user: dict = Depends(get_current_user)
):
    if not STRIPE_API_KEY:
        raise HTTPException(status_code=500, detail="Payment system not configured")
    
    # Validate package
    if package_data.package_id not in PAYMENT_PACKAGES:
        raise HTTPException(status_code=400, detail="Invalid package")
    
    # Get amount from server-side definition
    amount = PAYMENT_PACKAGES[package_data.package_id]
    
    # Get host URL
    host_url = str(request.base_url).rstrip('/')
    
    # Build URLs
    success_url = f"{host_url}/payment/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{host_url}/payment/cancel"
    
    # Initialize Stripe
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    # Create checkout session
    checkout_request = CheckoutSessionRequest(
        amount=amount,
        currency=package_data.currency,
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "user_id": current_user["_id"],
            "package_id": package_data.package_id,
            "source": "mobile_app"
        }
    )
    
    session: CheckoutSessionResponse = await stripe_checkout.create_checkout_session(checkout_request)
    
    # Store transaction record
    transaction_id = str(uuid.uuid4())
    transaction = {
        "_id": transaction_id,
        "user_id": current_user["_id"],
        "session_id": session.session_id,
        "amount": amount,
        "currency": package_data.currency,
        "payment_status": "pending",
        "metadata": checkout_request.metadata,
        "created_at": datetime.utcnow()
    }
    
    await db.payment_transactions.insert_one(transaction)
    
    return {"url": session.url, "session_id": session.session_id}

@api_router.get("/payments/status/{session_id}")
async def get_payment_status(session_id: str, current_user: dict = Depends(get_current_user)):
    if not STRIPE_API_KEY:
        raise HTTPException(status_code=500, detail="Payment system not configured")
    
    # Get transaction from database
    transaction = await db.payment_transactions.find_one({"session_id": session_id})
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    # Check with Stripe
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url="")
    checkout_status: CheckoutStatusResponse = await stripe_checkout.get_checkout_status(session_id)
    
    # Update transaction if payment is completed and not already processed
    if checkout_status.payment_status == "paid" and transaction["payment_status"] != "paid":
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"payment_status": "paid"}}
        )
        
        # Add credits to user balance
        await db.users.update_one(
            {"_id": current_user["_id"]},
            {"$inc": {"balance": transaction["amount"]}}
        )
    
    return {
        "status": checkout_status.status,
        "payment_status": checkout_status.payment_status,
        "amount": checkout_status.amount_total / 100,  # Convert from cents
        "currency": checkout_status.currency
    }

@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    if not STRIPE_API_KEY:
        raise HTTPException(status_code=500, detail="Payment system not configured")
    
    webhook_body = await request.body()
    stripe_signature = request.headers.get("Stripe-Signature")
    
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url="")
    
    try:
        webhook_response = await stripe_checkout.handle_webhook(webhook_body, stripe_signature)
        
        if webhook_response.event_type == "checkout.session.completed":
            # Update transaction status
            await db.payment_transactions.update_one(
                {"session_id": webhook_response.session_id},
                {"$set": {"payment_status": webhook_response.payment_status}}
            )
            
            # Add credits if payment successful
            if webhook_response.payment_status == "paid":
                transaction = await db.payment_transactions.find_one({"session_id": webhook_response.session_id})
                if transaction:
                    await db.users.update_one(
                        {"_id": transaction["user_id"]},
                        {"$inc": {"balance": transaction["amount"]}}
                    )
        
        return {"status": "success"}
    except Exception as e:
        logging.error(f"Webhook error: {e}")
        raise HTTPException(status_code=400, detail="Webhook processing failed")

# KYC Endpoints
@api_router.post("/kyc/submit")
async def submit_kyc(kyc_data: KYCSubmission, current_user: dict = Depends(get_current_user)):
    kyc_id = str(uuid.uuid4())
    
    kyc_submission = {
        "_id": kyc_id,
        "user_id": current_user["_id"],
        "document_type": kyc_data.document_type,
        "document_image": kyc_data.document_image,
        "status": "pending",
        "submitted_at": datetime.utcnow()
    }
    
    await db.kyc_submissions.insert_one(kyc_submission)
    return {"message": "KYC submission received", "submission_id": kyc_id}

@api_router.get("/kyc/status")
async def get_kyc_status(current_user: dict = Depends(get_current_user)):
    kyc = await db.kyc_submissions.find_one({"user_id": current_user["_id"]})
    if not kyc:
        return {"status": "not_submitted"}
    
    return {"status": kyc["status"], "submitted_at": kyc["submitted_at"]}

# Tournament Endpoints
@api_router.get("/tournaments", response_model=List[Tournament])
async def get_tournaments():
    tournaments = await db.tournaments.find({"status": {"$in": ["open", "in_progress"]}}).to_list(100)
    return [Tournament(**tournament, id=tournament["_id"]) for tournament in tournaments]

@api_router.post("/tournaments/{tournament_id}/join")
async def join_tournament(tournament_id: str, current_user: dict = Depends(get_current_user)):
    tournament = await db.tournaments.find_one({"_id": tournament_id})
    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")
    
    if tournament["status"] != "open":
        raise HTTPException(status_code=400, detail="Tournament is not open for registration")
    
    if current_user["_id"] in tournament["participants"]:
        raise HTTPException(status_code=400, detail="Already registered for this tournament")
    
    if tournament["current_players"] >= tournament["max_players"]:
        raise HTTPException(status_code=400, detail="Tournament is full")
    
    # Check if user has enough balance for entry fee
    if current_user["balance"] < tournament["entry_fee"]:
        raise HTTPException(status_code=400, detail="Insufficient balance")
    
    # Deduct entry fee and join tournament
    await db.users.update_one(
        {"_id": current_user["_id"]},
        {"$inc": {"balance": -tournament["entry_fee"]}}
    )
    
    await db.tournaments.update_one(
        {"_id": tournament_id},
        {
            "$push": {"participants": current_user["_id"]},
            "$inc": {"current_players": 1}
        }
    )
    
    return {"message": "Successfully joined tournament"}

# AI Guide Endpoints
@api_router.post("/ai/chat", response_model=ChatResponse)
async def ai_chat(message: ChatMessage, current_user: dict = Depends(get_current_user)):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="AI service not configured")
    
    try:
        # Initialize AI chat
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"user_{current_user['_id']}",
            system_message="You are a helpful AI guide for MoneyBall Pool, a mobile pool betting game. Help users with security tips, game strategies, and general assistance. Always prioritize user safety and responsible gambling."
        ).with_model("openai", "gpt-4o-mini")
        
        # Create user message
        user_message = UserMessage(text=message.message)
        
        # Get AI response
        ai_response = await chat.send_message(user_message)
        
        # Store chat history
        chat_record = {
            "_id": str(uuid.uuid4()),
            "user_id": current_user["_id"],
            "user_message": message.message,
            "ai_response": ai_response,
            "timestamp": datetime.utcnow()
        }
        await db.chat_history.insert_one(chat_record)
        
        return ChatResponse(response=ai_response, timestamp=datetime.utcnow())
        
    except Exception as e:
        logging.error(f"AI chat error: {e}")
        raise HTTPException(status_code=500, detail="AI service temporarily unavailable")

# Leaderboard Endpoints
@api_router.get("/leaderboard")
async def get_leaderboard():
    users = await db.users.find({}).sort("games_won", -1).limit(50).to_list(50)
    
    leaderboard = []
    for i, user in enumerate(users):
        win_rate = (user["games_won"] / user["total_games"] * 100) if user["total_games"] > 0 else 0
        leaderboard.append({
            "rank": i + 1,
            "username": user["username"],
            "games_won": user["games_won"],
            "total_games": user["total_games"],
            "win_rate": round(win_rate, 1)
        })
    
    return leaderboard

# Root endpoint for health check
@api_router.get("/")
async def health_check():
    return {"status": "healthy", "service": "MoneyBall Pool API", "timestamp": datetime.utcnow()}

# Include router
app.include_router(api_router)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()