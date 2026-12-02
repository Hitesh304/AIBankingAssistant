
from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from .database import get_db
from .models import User


def store_password(password: str) -> str:
    # Kept only as a simple pass-through for existing registration code.
    return password


def verify_password(password: str, stored_password: str) -> bool:
    return password == stored_password


def get_user_by_id(
    x_user_id: int = Header(..., alias="X-User-ID"),
    db: Session = Depends(get_db),
) -> User:
    user = db.get(User, x_user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="User not found. Please sign in again.")
    return user


def public_user(user: User) -> dict:
    return {"id": user.id, "name": user.full_name, "email": user.email}
