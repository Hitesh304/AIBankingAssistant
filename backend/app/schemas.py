from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    account_number: str = Field(min_length=4, max_length=30)
    account_type: str = Field(default="Savings", max_length=30)
    opening_balance: float = Field(default=0, ge=0)


class LoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class TransactionCreate(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    amount: float = Field(gt=0)
    type: str
    category: str
    description: str = ""
    date: datetime | None = None


class TransactionUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=120)
    amount: float | None = Field(default=None, gt=0)
    type: str | None = None
    category: str | None = None
    description: str | None = None
    date: datetime | None = None


class TransactionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    amount: float
    type: str
    category: str
    description: str
    date: datetime
    account_id: int


class AccountResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    holder_name: str
    account_number: str
    account_type: str
    opening_balance: float
    balance: float


class AccountCreate(BaseModel):
    holder_name: str = Field(min_length=2, max_length=100)
    account_number: str = Field(min_length=4, max_length=30)
    account_type: str = Field(default="Savings", max_length=30)
    opening_balance: float = Field(default=0, ge=0)


class AccountUpdate(BaseModel):
    holder_name: str | None = Field(default=None, min_length=2, max_length=100)
    account_number: str | None = Field(default=None, min_length=4, max_length=30)
    account_type: str | None = Field(default=None, max_length=30)
    opening_balance: float | None = Field(default=None, ge=0)


class ChatHistoryMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    message: str
    history: list[ChatHistoryMessage] = Field(default_factory=list)
