"""Simple create, read, update and delete functions for transactions."""

from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Account, Transaction


def create_transaction(
    db: Session,
    title: str,
    amount: float,
    transaction_type: str,
    category: str,
    description: str = "",
    transaction_date: datetime | None = None,
    account_id: int | None = None,
):
    if account_id is None:
        raise ValueError("An account is required to create a transaction")

    account = db.get(Account, account_id)
    if account is None:
        raise ValueError("Account not found")

    transaction = Transaction(
        title=title,
        amount=amount,
        type=transaction_type,
        category=category,
        description=description,
        date=transaction_date or datetime.now(),
        account_id=account_id,
    )

    account.balance += amount if transaction_type == "income" else -amount
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return transaction


def get_transactions(
    db: Session,
    account_id: int,
    search: str | None = None,
    category: str | None = None,
    transaction_type: str | None = None,
):
    query = select(Transaction).where(Transaction.account_id == account_id)

    if search:
        query = query.where(Transaction.title.ilike(f"%{search}%"))
    if category:
        query = query.where(Transaction.category == category)
    if transaction_type:
        query = query.where(Transaction.type == transaction_type)

    return db.scalars(query.order_by(Transaction.date.desc())).all()


def get_transaction(db: Session, transaction_id: int, account_id: int):
    query = select(Transaction).where(
        Transaction.id == transaction_id,
        Transaction.account_id == account_id,
    )
    return db.scalars(query).first()


def update_transaction(
    db: Session,
    transaction_id: int,
    account_id: int,
    changes: dict,
):
    transaction = get_transaction(db, transaction_id, account_id)
    account = db.get(Account, account_id)

    if transaction is None or account is None:
        return None

    # Reverse the old amount, apply edits, then add the updated amount.
    old_effect = transaction.amount if transaction.type == "income" else -transaction.amount
    account.balance -= old_effect

    for field, value in changes.items():
        if value is not None:
            setattr(transaction, field, value)

    new_effect = transaction.amount if transaction.type == "income" else -transaction.amount
    account.balance += new_effect

    db.commit()
    db.refresh(transaction)
    return transaction


def delete_transaction(db: Session, transaction_id: int, account_id: int):
    transaction = get_transaction(db, transaction_id, account_id)
    if transaction is None:
        return False

    account = db.get(Account, account_id)
    if account is None:
        return False

    account.balance += (
        -transaction.amount if transaction.type == "income" else transaction.amount
    )
    db.delete(transaction)
    db.commit()
    return True
