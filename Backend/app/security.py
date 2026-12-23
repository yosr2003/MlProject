"""Opaque DB-backed session cookies, no JWT and no registration."""
import hashlib, hmac, os, secrets
from datetime import datetime,timedelta
from fastapi import HTTPException, Depends, Request, Response
from sqlalchemy.orm import Session
from .database import get_db
from .models import User, LoginSession
COOKIE="vitalsense_session"
ITERATIONS=310000
def hash_password(password):
    salt=secrets.token_hex(16)
    return f"pbkdf2_sha256${ITERATIONS}${salt}${hashlib.pbkdf2_hmac('sha256',password.encode(),bytes.fromhex(salt),ITERATIONS).hex()}"
def verify_password(password,stored):
    try:
        algorithm,n,salt,expected=stored.split("$")
        if algorithm!="pbkdf2_sha256":return False
        actual=hashlib.pbkdf2_hmac("sha256",password.encode(),bytes.fromhex(salt),int(n)).hex()
        return hmac.compare_digest(actual,expected)
    except (ValueError,TypeError):return False
def digest(token):return hashlib.sha256(token.encode()).hexdigest()
def issue_session(response:Response, db:Session, user:User):
    token=secrets.token_urlsafe(32)
    hours=int(os.getenv("SESSION_HOURS","8"))
    db.add(LoginSession(token_hash=digest(token),user_id=user.id,expires_at=datetime.utcnow()+timedelta(hours=hours)))
    db.commit()
    response.set_cookie(COOKIE,token,max_age=hours*3600,httponly=True,samesite="strict",
                        secure=os.getenv("COOKIE_SECURE","false").lower()=="true",path="/")
def revoke_session(request,db):
    token=request.cookies.get(COOKIE)
    if token:
        session=db.get(LoginSession,digest(token))
        if session:db.delete(session);db.commit()
def current_user(request:Request,db:Session=Depends(get_db)):
    token=request.cookies.get(COOKIE)
    session=db.get(LoginSession,digest(token)) if token else None
    user=db.get(User,session.user_id) if session and session.expires_at>datetime.utcnow() else None
    if not user or not user.active:raise HTTPException(401,"Please sign in.")
    return user
def require(*roles):
    def enforce(user:User=Depends(current_user)):
        if user.role not in roles:raise HTTPException(403,"Access forbidden")
        return user
    return enforce
