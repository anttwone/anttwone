from fastapi import FastAPI, APIRouter, HTTPException, Request
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone, timedelta
import aiohttp
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

# Pydantic Models
class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: str
    balance: float = 0.0
    affiliate_code: str = Field(default_factory=lambda: str(uuid.uuid4())[:8].upper())
    referred_by: Optional[str] = None
    total_earned: float = 0.0
    affiliate_earnings: float = 0.0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: str
    referred_by: Optional[str] = None

class MiningRig(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    hashrate: float  # MH/s
    power_consumption: float  # Watts
    coin: str
    status: str = "active"  # active, inactive
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MiningRigCreate(BaseModel):
    name: str
    hashrate: float
    power_consumption: float
    coin: str

class Portfolio(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    coin: str
    amount: float
    avg_buy_price: float = 0.0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PortfolioCreate(BaseModel):
    coin: str
    amount: float
    avg_buy_price: float = 0.0

class StakingPosition(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    coin: str
    amount: float
    apy: float
    duration_days: int
    start_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    end_date: datetime
    status: str = "active"  # active, completed
    earned: float = 0.0

class StakingCreate(BaseModel):
    coin: str
    amount: float
    duration_days: int

class PaymentTransaction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    session_id: str
    amount: float
    currency: str
    payment_status: str  # pending, paid, failed
    metadata: Dict[str, str] = {}
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class WithdrawalRequest(BaseModel):
    amount: float
    host_origin: str

class MiningHistory(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    rig_id: str
    coin: str
    amount: float
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Helper functions
async def get_crypto_prices(coins: List[str]) -> Dict:
    """Fetch real-time crypto prices from CoinGecko with fallback"""
    coin_ids = ','.join(coins)
    url = f"https://api.coingecko.com/api/v3/simple/price?ids={coin_ids}&vs_currencies=usd&include_24hr_change=true"
    
    # Fallback prices in case API fails
    fallback_prices = {
        'bitcoin': {'usd': 45234.50, 'usd_24h_change': 3.2},
        'ethereum': {'usd': 2345.67, 'usd_24h_change': 2.8},
        'cardano': {'usd': 0.45, 'usd_24h_change': -1.2},
        'solana': {'usd': 98.34, 'usd_24h_change': 5.6},
        'polkadot': {'usd': 7.89, 'usd_24h_change': 1.3},
        'litecoin': {'usd': 87.65, 'usd_24h_change': 0.8}
    }
    
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(url, timeout=aiohttp.ClientTimeout(total=5)) as response:
                if response.status == 200:
                    data = await response.json()
                    if 'status' not in data:  # Check if not an error
                        return data
                # If rate limited or error, return fallback
                return {coin: fallback_prices.get(coin, {'usd': 0, 'usd_24h_change': 0}) for coin in coins}
    except Exception as e:
        logger.warning(f"CoinGecko API failed: {e}, using fallback prices")
        return {coin: fallback_prices.get(coin, {'usd': 0, 'usd_24h_change': 0}) for coin in coins}

async def calculate_mining_earnings(hashrate: float, coin: str, electricity_cost: float = 0.1) -> Dict:
    """Calculate estimated mining earnings"""
    # Simplified calculation (real-world would use difficulty, block rewards, etc.)
    prices = await get_crypto_prices([coin.lower()])
    coin_price = prices.get(coin.lower(), {}).get('usd', 0)
    
    # Estimate daily earnings (simplified)
    if coin.lower() == 'bitcoin':
        btc_per_day = (hashrate / 1000000) * 0.00001  # Very simplified
        daily_earnings = btc_per_day * coin_price
    else:
        daily_earnings = (hashrate / 1000) * coin_price * 0.001
    
    return {
        "daily_earnings_usd": round(daily_earnings, 2),
        "monthly_earnings_usd": round(daily_earnings * 30, 2),
        "yearly_earnings_usd": round(daily_earnings * 365, 2),
        "coin_price_usd": coin_price
    }

# User endpoints
@api_router.post("/users", response_model=User)
async def create_user(user: UserCreate):
    # Check if email exists
    existing = await db.users.find_one({"email": user.email})
    if existing:
        raise HTTPException(400, "Email already registered")
    
    user_obj = User(**user.model_dump())
    doc = user_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    # Handle affiliate
    if user.referred_by:
        referrer = await db.users.find_one({"affiliate_code": user.referred_by})
        if referrer:
            # Give bonus to referrer
            await db.users.update_one(
                {"id": referrer['id']},
                {"$inc": {"affiliate_earnings": 10.0, "balance": 10.0}}
            )
    
    await db.users.insert_one(doc)
    return user_obj

@api_router.get("/users/{user_id}", response_model=User)
async def get_user(user_id: str):
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(404, "User not found")
    if isinstance(user['created_at'], str):
        user['created_at'] = datetime.fromisoformat(user['created_at'])
    return user

@api_router.get("/users/email/{email}", response_model=User)
async def get_user_by_email(email: str):
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user:
        raise HTTPException(404, "User not found")
    if isinstance(user['created_at'], str):
        user['created_at'] = datetime.fromisoformat(user['created_at'])
    return user

# Mining Rigs
@api_router.post("/mining-rigs/{user_id}", response_model=MiningRig)
async def create_mining_rig(user_id: str, rig: MiningRigCreate):
    rig_obj = MiningRig(user_id=user_id, **rig.model_dump())
    doc = rig_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.mining_rigs.insert_one(doc)
    return rig_obj

@api_router.get("/mining-rigs/{user_id}", response_model=List[MiningRig])
async def get_user_rigs(user_id: str):
    rigs = await db.mining_rigs.find({"user_id": user_id}, {"_id": 0}).to_list(100)
    for rig in rigs:
        if isinstance(rig['created_at'], str):
            rig['created_at'] = datetime.fromisoformat(rig['created_at'])
    return rigs

@api_router.delete("/mining-rigs/{rig_id}")
async def delete_mining_rig(rig_id: str):
    result = await db.mining_rigs.delete_one({"id": rig_id})
    if result.deleted_count == 0:
        raise HTTPException(404, "Rig not found")
    return {"message": "Rig deleted"}

# Mining Calculator
@api_router.get("/mining/calculate")
async def calculate_mining(hashrate: float, coin: str, electricity_cost: float = 0.1):
    return await calculate_mining_earnings(hashrate, coin, electricity_cost)

# Portfolio
@api_router.post("/portfolio/{user_id}", response_model=Portfolio)
async def add_portfolio_coin(user_id: str, portfolio: PortfolioCreate):
    # Check if coin already exists
    existing = await db.portfolio.find_one({"user_id": user_id, "coin": portfolio.coin})
    if existing:
        # Update amount
        new_amount = existing['amount'] + portfolio.amount
        await db.portfolio.update_one(
            {"id": existing['id']},
            {"$set": {"amount": new_amount}}
        )
        existing['amount'] = new_amount
        return existing
    
    portfolio_obj = Portfolio(user_id=user_id, **portfolio.model_dump())
    doc = portfolio_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.portfolio.insert_one(doc)
    return portfolio_obj

@api_router.get("/portfolio/{user_id}", response_model=List[Portfolio])
async def get_user_portfolio(user_id: str):
    portfolio = await db.portfolio.find({"user_id": user_id}, {"_id": 0}).to_list(100)
    for item in portfolio:
        if isinstance(item['created_at'], str):
            item['created_at'] = datetime.fromisoformat(item['created_at'])
    return portfolio

# Staking
@api_router.post("/staking/{user_id}", response_model=StakingPosition)
async def create_staking_position(user_id: str, staking: StakingCreate):
    # Define APY based on duration
    apy_map = {30: 5.0, 60: 8.0, 90: 12.0, 180: 15.0, 365: 20.0}
    apy = apy_map.get(staking.duration_days, 5.0)
    
    end_date = datetime.now(timezone.utc) + timedelta(days=staking.duration_days)
    
    staking_obj = StakingPosition(
        user_id=user_id,
        apy=apy,
        end_date=end_date,
        **staking.model_dump()
    )
    doc = staking_obj.model_dump()
    doc['start_date'] = doc['start_date'].isoformat()
    doc['end_date'] = doc['end_date'].isoformat()
    await db.staking_positions.insert_one(doc)
    
    # Deduct from user balance
    await db.users.update_one(
        {"id": user_id},
        {"$inc": {"balance": -staking.amount}}
    )
    
    return staking_obj

@api_router.get("/staking/{user_id}", response_model=List[StakingPosition])
async def get_user_staking(user_id: str):
    positions = await db.staking_positions.find({"user_id": user_id}, {"_id": 0}).to_list(100)
    for pos in positions:
        if isinstance(pos['start_date'], str):
            pos['start_date'] = datetime.fromisoformat(pos['start_date'])
        if isinstance(pos['end_date'], str):
            pos['end_date'] = datetime.fromisoformat(pos['end_date'])
    return positions

# Crypto Prices
@api_router.get("/prices")
async def get_prices(coins: str = "bitcoin,ethereum,cardano,solana,polkadot"):
    coin_list = coins.split(',')
    return await get_crypto_prices(coin_list)

# Withdrawal (Stripe)
@api_router.post("/withdrawals/{user_id}")
async def create_withdrawal(user_id: str, withdrawal: WithdrawalRequest, request: Request):
    # Verify user has sufficient balance
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(404, "User not found")
    
    if user['balance'] < withdrawal.amount:
        raise HTTPException(400, "Insufficient balance")
    
    # Minimum withdrawal
    if withdrawal.amount < 10.0:
        raise HTTPException(400, "Minimum withdrawal is $10")
    
    # Create Stripe checkout
    stripe_api_key = os.environ.get('STRIPE_API_KEY')
    host_url = withdrawal.host_origin
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=stripe_api_key, webhook_url=webhook_url)
    
    success_url = f"{host_url}/dashboard?session_id={{{{CHECKOUT_SESSION_ID}}}}"
    cancel_url = f"{host_url}/dashboard"
    
    checkout_request = CheckoutSessionRequest(
        amount=float(withdrawal.amount),
        currency="usd",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={"user_id": user_id, "type": "withdrawal"}
    )
    
    session = await stripe_checkout.create_checkout_session(checkout_request)
    
    # Create payment transaction record
    transaction = PaymentTransaction(
        user_id=user_id,
        session_id=session.session_id,
        amount=withdrawal.amount,
        currency="usd",
        payment_status="pending",
        metadata={"type": "withdrawal"}
    )
    doc = transaction.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.payment_transactions.insert_one(doc)
    
    # Deduct from balance immediately
    await db.users.update_one(
        {"id": user_id},
        {"$inc": {"balance": -withdrawal.amount}}
    )
    
    return {"url": session.url, "session_id": session.session_id}

@api_router.get("/withdrawals/status/{session_id}")
async def get_withdrawal_status(session_id: str):
    stripe_api_key = os.environ.get('STRIPE_API_KEY')
    webhook_url = "placeholder"  # Not needed for status check
    stripe_checkout = StripeCheckout(api_key=stripe_api_key, webhook_url=webhook_url)
    
    status = await stripe_checkout.get_checkout_status(session_id)
    
    # Update transaction status
    transaction = await db.payment_transactions.find_one({"session_id": session_id})
    if transaction and transaction['payment_status'] != status.payment_status:
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"payment_status": status.payment_status}}
        )
    
    return status

@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    body = await request.body()
    stripe_api_key = os.environ.get('STRIPE_API_KEY')
    webhook_url = "placeholder"
    stripe_checkout = StripeCheckout(api_key=stripe_api_key, webhook_url=webhook_url)
    
    try:
        webhook_response = await stripe_checkout.handle_webhook(
            body,
            request.headers.get("Stripe-Signature")
        )
        
        # Update transaction
        await db.payment_transactions.update_one(
            {"session_id": webhook_response.session_id},
            {"$set": {"payment_status": webhook_response.payment_status}}
        )
        
        return {"status": "success"}
    except Exception as e:
        raise HTTPException(400, str(e))

# Simulate Mining Earnings
@api_router.post("/mining/simulate/{user_id}")
async def simulate_mining_earnings(user_id: str):
    """Simulate mining earnings for all active rigs"""
    rigs = await db.mining_rigs.find({"user_id": user_id, "status": "active"}).to_list(100)
    
    total_earned = 0.0
    for rig in rigs:
        # Simulate small earnings
        earnings = (rig['hashrate'] / 1000) * 0.001  # Simplified
        total_earned += earnings
        
        # Record in history
        history = MiningHistory(
            user_id=user_id,
            rig_id=rig['id'],
            coin=rig['coin'],
            amount=earnings
        )
        doc = history.model_dump()
        doc['timestamp'] = doc['timestamp'].isoformat()
        await db.mining_history.insert_one(doc)
    
    # Add to user balance
    await db.users.update_one(
        {"id": user_id},
        {"$inc": {"balance": total_earned, "total_earned": total_earned}}
    )
    
    return {"earned": round(total_earned, 6), "message": "Mining earnings added"}

@api_router.get("/mining/history/{user_id}")
async def get_mining_history(user_id: str, limit: int = 50):
    history = await db.mining_history.find(
        {"user_id": user_id},
        {"_id": 0}
    ).sort("timestamp", -1).limit(limit).to_list(limit)
    
    for item in history:
        if isinstance(item['timestamp'], str):
            item['timestamp'] = datetime.fromisoformat(item['timestamp'])
    
    return history

# Dashboard Stats
@api_router.get("/dashboard/{user_id}")
async def get_dashboard_stats(user_id: str):
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(404, "User not found")
    
    rigs_count = await db.mining_rigs.count_documents({"user_id": user_id, "status": "active"})
    portfolio_count = await db.portfolio.count_documents({"user_id": user_id})
    staking_count = await db.staking_positions.count_documents({"user_id": user_id, "status": "active"})
    
    # Calculate total staked amount
    staking_positions = await db.staking_positions.find({"user_id": user_id, "status": "active"}).to_list(100)
    total_staked = sum(pos['amount'] for pos in staking_positions)
    
    return {
        "balance": user['balance'],
        "total_earned": user['total_earned'],
        "affiliate_earnings": user['affiliate_earnings'],
        "affiliate_code": user['affiliate_code'],
        "active_rigs": rigs_count,
        "portfolio_items": portfolio_count,
        "active_stakes": staking_count,
        "total_staked": total_staked
    }

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()