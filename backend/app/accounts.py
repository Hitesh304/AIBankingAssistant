from sqlalchemy import select
from sqlalchemy.orm import Session
from .models import Account, Transaction


def create_account(db: Session, user_id: int, holder_name: str, account_number: str, account_type: str, opening_balance: float):
    account = Account(user_id=user_id, holder_name=holder_name, account_number=account_number, account_type=account_type, opening_balance=opening_balance, balance=opening_balance)
    db.add(account)
    db.commit()
    db.refresh(account)
    return account


def get_accounts(db: Session, user_id: int):
    return db.scalars(select(Account).where(Account.user_id == user_id)).all()


def get_account(db: Session, account_id: int, user_id: int):
    return db.scalars(select(Account).where(Account.id == account_id, Account.user_id == user_id)).first()


def update_account(db: Session, account_id: int, user_id: int, changes: dict):
    account = get_account(db, account_id, user_id)
    if account is None:
        return None
    new_opening_balance = changes.pop("opening_balance", None)
    if new_opening_balance is not None:
        difference = new_opening_balance - account.opening_balance
        account.opening_balance = new_opening_balance
        account.balance += difference
    for field, value in changes.items():
        if value is not None:
            setattr(account, field, value)
    db.commit()
    db.refresh(account)
    return account


def delete_account(db: Session, account_id: int, user_id: int):
    account = get_account(db, account_id, user_id)
    if account is None:
        return False
    has_transactions = db.scalars(select(Transaction).where(Transaction.account_id == account_id)).first()
    if has_transactions:
        raise ValueError("Delete this account's transactions before deleting it")
    db.delete(account)
    db.commit()
    return True
