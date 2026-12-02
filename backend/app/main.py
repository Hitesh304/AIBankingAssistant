from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .accounts import create_account, get_accounts, get_account, update_account, delete_account
from .auth import get_user_by_id, store_password, public_user, verify_password
from .chatbot_context import get_chatbot_context, get_financial_summary
from .database import Base, SessionLocal, engine, get_db
from .llm import run_chatbot
from .transactions import create_transaction, get_transaction, get_transactions, update_transaction, delete_transaction
from .models import Account, User
from .schemas import (
    AccountCreate, AccountUpdate, AccountResponse,
    TransactionCreate, TransactionUpdate, TransactionResponse,
    ChatRequest, RegisterRequest, LoginRequest,
)


def migrate_legacy_accounts():
    """Attach existing shared demo data to a dedicated demo login exactly once."""
    columns = {column["name"] for column in inspect(engine).get_columns("accounts")}
    if "user_id" not in columns:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE accounts ADD COLUMN user_id INTEGER REFERENCES users(id)"))

    with SessionLocal() as db:
        legacy_accounts = db.scalars(select(Account).where(Account.user_id.is_(None))).all()
        for index, account in enumerate(legacy_accounts):
            email = "demo@northstar.local" if index == 0 else f"demo+{account.id}@northstar.local"
            user = db.scalars(select(User).where(User.email == email)).first()
            if user is None:
                user = User(
                    full_name=account.holder_name or "Northstar Demo",
                    email=email,
                    password_hash=store_password("Demo@12345"),
                )
                db.add(user)
                db.flush()
            account.user_id = user.id
        db.commit()

        # A brand-new installation gets a separate demo login and sample account.
        if db.scalars(select(Account.id)).first() is None:
            demo_user = db.scalars(select(User).where(User.email == "demo@northstar.local")).first()
            if demo_user is None:
                demo_user = User(
                    full_name="Demo User",
                    email="demo@northstar.local",
                    password_hash=store_password("Demo@12345"),
                )
                db.add(demo_user)
                db.flush()
            demo_account = Account(
                user_id=demo_user.id,
                holder_name="Demo User",
                account_number="DEMO-NORTHSTAR-4829",
                account_type="Premium Savings",
                opening_balance=25000.0,
                balance=25000.0,
            )
            db.add(demo_account)
            db.commit()
            db.refresh(demo_account)
            sample_transactions = [
                ("Monthly Salary", 65000, "income", "Salary", "Monthly salary"),
                ("Grocery Store", 2450, "expense", "Food", "Weekly groceries"),
                ("Electricity Bill", 1800, "expense", "Bills", "Utility payment"),
                ("Online Shopping", 3299, "expense", "Shopping", "Household items"),
                ("Freelance Payment", 12000, "income", "Other Income", "Freelance work"),
                ("Cab Ride", 420, "expense", "Travel", "Local travel"),
                ("Restaurant", 950, "expense", "Food", "Dining"),
                ("Internet Bill", 999, "expense", "Bills", "Monthly internet"),
            ]
            for title, amount, kind, category, note in sample_transactions:
                create_transaction(db, title, amount, kind, category, note, account_id=demo_account.id)

    with engine.begin() as connection:
        connection.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ux_accounts_user_id ON accounts(user_id)"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    migrate_legacy_accounts()
    yield


app = FastAPI(title="Banking Assistant API", version="1.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173", "http://127.0.0.1:5173",
        "http://localhost:5174", "http://127.0.0.1:5174",
        "http://localhost:5175", "http://127.0.0.1:5175",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def require_user_account(db: Session, user: User) -> Account:
    account = db.scalars(select(Account).where(Account.user_id == user.id)).first()
    if account is None:
        raise HTTPException(status_code=404, detail="No bank account is linked to this user.")
    return account


@app.get("/")
def home():
    return {"message": "Banking Assistant API is running"}


# -------------------- Authentication --------------------

@app.post("/api/auth/register", status_code=201)
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    email = data.email.strip().lower()
    if "@" not in email or email.startswith("@") or email.endswith("@"):
        raise HTTPException(status_code=422, detail="Enter a valid email address.")
    if db.scalars(select(User).where(User.email == email)).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    if db.scalars(select(Account).where(Account.account_number == data.account_number.strip())).first():
        raise HTTPException(status_code=409, detail="This account number is already registered. Use a unique account number.")
    user = User(full_name=data.full_name.strip(), email=email, password_hash=store_password(data.password))
    try:
        db.add(user)
        db.flush()
        account = Account(
            user_id=user.id,
            holder_name=data.full_name.strip(),
            account_number=data.account_number.strip(),
            account_type=data.account_type,
            opening_balance=data.opening_balance,
            balance=data.opening_balance,
        )
        db.add(account)
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Email or account number is already in use.")
    return {"user": public_user(user)}


@app.post("/api/auth/login")
def login(data: LoginRequest, db: Session = Depends(get_db)):
    email = data.email.strip().lower()
    user = db.scalars(select(User).where(User.email == email)).first()
    if user is None or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password.")
    return {"user": public_user(user)}



# -------------------- Accounts --------------------

@app.get("/api/accounts", response_model=list[AccountResponse])
def read_accounts(db: Session = Depends(get_db), user: User = Depends(get_user_by_id)):
    return get_accounts(db, user.id)


@app.get("/api/accounts/{account_id}", response_model=AccountResponse)
def read_account(account_id: int, db: Session = Depends(get_db), user: User = Depends(get_user_by_id)):
    account = get_account(db, account_id, user.id)
    if account is None:
        raise HTTPException(status_code=404, detail="Account not found")
    return account


@app.post("/api/accounts", response_model=AccountResponse, status_code=201)
def add_account(data: AccountCreate, db: Session = Depends(get_db), user: User = Depends(get_user_by_id)):
    if get_accounts(db, user.id):
        raise HTTPException(status_code=409, detail="Each user can have only one account in this demo.")
    try:
        return create_account(db, user.id, data.holder_name, data.account_number, data.account_type, data.opening_balance)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="This account number is already registered.")


@app.put("/api/accounts/{account_id}", response_model=AccountResponse)
def edit_account(account_id: int, data: AccountUpdate, db: Session = Depends(get_db), user: User = Depends(get_user_by_id)):
    changes = data.model_dump(exclude_unset=True)
    try:
        account = update_account(db, account_id, user.id, changes)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="This account number is already registered.")
    if account is None:
        raise HTTPException(status_code=404, detail="Account not found")
    return account


@app.delete("/api/accounts/{account_id}")
def remove_account(account_id: int, db: Session = Depends(get_db), user: User = Depends(get_user_by_id)):
    try:
        deleted = delete_account(db, account_id, user.id)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    if not deleted:
        raise HTTPException(status_code=404, detail="Account not found")
    return {"message": "Account deleted successfully"}


# -------------------- Transactions --------------------

@app.get("/api/transactions", response_model=list[TransactionResponse])
def read_transactions(search: str | None = None, category: str | None = None, type: str | None = None,
                      db: Session = Depends(get_db), user: User = Depends(get_user_by_id)):
    account = require_user_account(db, user)
    return get_transactions(db, account.id, search, category, type)


@app.get("/api/transactions/{transaction_id}", response_model=TransactionResponse)
def read_transaction(transaction_id: int, db: Session = Depends(get_db), user: User = Depends(get_user_by_id)):
    account = require_user_account(db, user)
    transaction = get_transaction(db, transaction_id, account.id)
    if transaction is None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return transaction


@app.post("/api/transactions", response_model=TransactionResponse, status_code=201)
def add_transaction(data: TransactionCreate, db: Session = Depends(get_db), user: User = Depends(get_user_by_id)):
    if data.type not in ["income", "expense"]:
        raise HTTPException(status_code=400, detail="Type must be income or expense")
    account = require_user_account(db, user)
    try:
        return create_transaction(db, data.title, data.amount, data.type, data.category, data.description, data.date, account.id)
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))


@app.put("/api/transactions/{transaction_id}", response_model=TransactionResponse)
def edit_transaction(transaction_id: int, data: TransactionUpdate, db: Session = Depends(get_db), user: User = Depends(get_user_by_id)):
    changes = data.model_dump(exclude_unset=True)
    if "type" in changes and changes["type"] not in ["income", "expense"]:
        raise HTTPException(status_code=400, detail="Type must be income or expense")
    account = require_user_account(db, user)
    transaction = update_transaction(db, transaction_id, account.id, changes)
    if transaction is None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return transaction


@app.delete("/api/transactions/{transaction_id}")
def remove_transaction(transaction_id: int, db: Session = Depends(get_db), user: User = Depends(get_user_by_id)):
    account = require_user_account(db, user)
    deleted = delete_transaction(db, transaction_id, account.id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return {"message": "Transaction deleted successfully"}


# -------------------- Dashboard and chatbot --------------------

@app.get("/api/summary")
def read_summary(db: Session = Depends(get_db), user: User = Depends(get_user_by_id)):
    account = require_user_account(db, user)
    summary = get_financial_summary(db, account.id)
    return {
        "balance": account.balance,
        "income": summary["income"],
        "expenses": summary["expenses"],
        "savings": summary["net_savings"],
        "transaction_count": summary["transaction_count"],
        "category_totals": summary["category_totals"],
    }


@app.get("/api/chat/context")
def get_chat_context(db: Session = Depends(get_db), user: User = Depends(get_user_by_id)):
    account = require_user_account(db, user)
    return get_chatbot_context(db, account.id)


@app.post("/api/chat")
def chat_with_assistant(data: ChatRequest, db: Session = Depends(get_db), user: User = Depends(get_user_by_id)):
    account = require_user_account(db, user)
    try:
        answer = run_chatbot(
            message=data.message.strip(),
            user_id=user.id,
            account_id=account.id,
            history=[item.model_dump() for item in data.history],
        )
        return {"answer": answer}
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error))
    except Exception:
        raise HTTPException(status_code=503, detail="The assistant could not respond. Check the backend terminal.")
