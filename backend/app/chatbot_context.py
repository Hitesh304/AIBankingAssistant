"""Account-scoped banking context helpers for the assistant.

These are ordinary Python functions, not LangChain tools. The actual
LangGraph tool is declared in llm.py, where the signed-in account_id is
captured safely and passed into these helpers.
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Account, Transaction


def get_account_context(db: Session, account_id: int) -> dict | None:
    """Return only the requested account's details."""
    account = db.scalars(
        select(Account).where(Account.id == account_id)
    ).first()
    if account is None:
        return None

    return {
        "id": account.id,
        "holder_name": account.holder_name,
        "account_type": account.account_type,
        "balance": account.balance,
    }


def get_transaction_context(
    db: Session,
    account_id: int,
    category: str | None = None,
    transaction_type: str | None = None,
    limit: int | None = None,
) -> list[dict]:
    """Return transactions belonging only to the requested account."""
    statement = (
        select(Transaction)
        .where(Transaction.account_id == account_id)
        .order_by(Transaction.date.desc(), Transaction.id.desc())
    )
    if category:
        statement = statement.where(Transaction.category == category)
    if transaction_type:
        statement = statement.where(Transaction.type == transaction_type)
    if limit is not None:
        statement = statement.limit(max(0, limit))

    transactions = db.scalars(statement).all()
    return [
        {
            "id": item.id,
            "title": item.title,
            "amount": item.amount,
            "type": item.type,
            "category": item.category,
            "description": item.description,
            "date": item.date.isoformat(),
        }
        for item in transactions
    ]


def get_financial_summary(db: Session, account_id: int) -> dict:
    """Calculate income, expenses, savings and spending for one account."""
    transactions = db.scalars(
        select(Transaction).where(Transaction.account_id == account_id)
    ).all()

    income = sum(item.amount for item in transactions if item.type == "income")
    expenses = sum(item.amount for item in transactions if item.type == "expense")

    category_totals: dict[str, float] = {}
    for item in transactions:
        if item.type == "expense":
            category_totals[item.category] = (
                category_totals.get(item.category, 0) + item.amount
            )

    return {
        "income": income,
        "expenses": expenses,
        "net_savings": income - expenses,
        "transaction_count": len(transactions),
        "category_totals": category_totals,
    }


def get_chatbot_context(db: Session, account_id: int) -> dict:
    """Build a complete, account-scoped context dictionary for the LLM."""
    return {
        "account": get_account_context(db, account_id),
        "financial_summary": get_financial_summary(db, account_id),
        "transactions": get_transaction_context(db, account_id),
    }
