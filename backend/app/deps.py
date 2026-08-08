"""Auth dependencies and role guards."""
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from .db import get_db
from . import models, security

bearer = HTTPBearer(auto_error=False)


def current_user(cred: HTTPAuthorizationCredentials | None = Depends(bearer),
                 db: Session = Depends(get_db)) -> models.User:
    if cred is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "missing bearer token")
    payload = security.decode_token(cred.credentials)
    if not payload:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "invalid or expired token")
    user = db.get(models.User, payload["sub"])
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "user not found")
    return user


def require_roles(*roles: str):
    def guard(user: models.User = Depends(current_user)) -> models.User:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN,
                                f"role '{user.role}' cannot perform this action")
        return user
    return guard


reviewer_only = require_roles("REVIEWER", "ADMIN")
hospital_only = require_roles("HOSPITAL", "ADMIN")


def scope_claims(q, user: models.User):
    """Hospitals see only their own claims. Reviewers/admins see everything."""
    if user.role == "HOSPITAL":
        return q.filter(models.Claim.hospital_name == user.hospital_name)
    return q


def audit(db: Session, claim_id: int, actor: str, action: str, detail: str = ""):
    db.add(models.AuditLog(claim_id=claim_id, actor=actor, action=action, detail=detail))
    db.commit()
