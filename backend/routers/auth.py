"""Sign up, log in and profile (API contract v1: Auth)."""

import sqlite3
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from pydantic import BaseModel, Field, field_validator

from backend import auth
from config.settings import get_settings
from database import users

router = APIRouter(prefix="/auth", tags=["auth"])

Character = Literal["girl", "boy"]


class SignupRequest(BaseModel):
    email: str
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=1, max_length=40)
    character: Character

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        return auth.normalise_email(v)

    @field_validator("display_name")
    @classmethod
    def _name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Enter a name.")
        return v


class LoginRequest(BaseModel):
    email: str
    password: str = Field(min_length=1, max_length=128)


class ProfileUpdate(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=40)
    character: Character | None = None


def _session_for(user: dict) -> dict:
    token = auth.new_token()
    users.create_session(auth.token_hash(token), user["id"], get_settings().session_days)
    return {"token": token, "user": user}


@router.post("/signup", status_code=201)
def signup(body: SignupRequest):
    try:
        user = users.create_user(body.email, body.display_name, auth.hash_password(body.password), body.character)
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    return _session_for(user)


@router.post("/login")
def login(body: LoginRequest, request: Request):
    try:
        email = auth.normalise_email(body.email)
    except ValueError:
        raise HTTPException(status_code=401, detail="Incorrect email or password.")
    key = f"{request.client.host if request.client else '?'}|{email}"
    auth.check_not_locked(key)

    record = users.get_user_with_hash(email)
    if record is None:
        auth.burn_time(body.password)  # same cost whether or not the email exists
        valid = False
    else:
        valid = auth.verify_password(body.password, record["password_hash"])
    if not valid:
        auth.record_failure(key)
        raise HTTPException(status_code=401, detail="Incorrect email or password.")

    auth.clear_failures(key)
    user = {k: v for k, v in record.items() if k != "password_hash"}
    return _session_for(user)


@router.get("/me")
def me(user: dict = Depends(auth.current_user)):
    return user


@router.patch("/me")
def update_me(body: ProfileUpdate, user: dict = Depends(auth.current_user)):
    return users.update_user(user["id"], body.display_name.strip() if body.display_name else None, body.character)


@router.post("/logout", status_code=204)
def logout(authorization: str | None = Header(default=None), user: dict = Depends(auth.current_user)):
    token = auth._bearer(authorization)
    if token:
        users.delete_session(auth.token_hash(token))
    return Response(status_code=204)
