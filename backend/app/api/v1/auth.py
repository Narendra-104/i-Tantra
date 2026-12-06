from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import get_settings
from app.core.dependencies import get_current_user
from app.core.security import (
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.db import get_db
from app.models.models import AuditLogModel, DeviceModel, RefreshTokenModel, UserModel
from app.schemas.schemas import (
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
    UserResponse,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _set_auth_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key="itantra_access_token",
        value=access_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=settings.access_token_expire_minutes * 60,
        path="/",
    )
    response.set_cookie(
        key="itantra_refresh_token",
        value=refresh_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=settings.refresh_token_expire_days * 86400,
        path="/api/v1/auth",
    )


def _clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(key="itantra_access_token", path="/")
    response.delete_cookie(key="itantra_refresh_token", path="/api/v1/auth")


async def _upsert_device(
    db: AsyncSession,
    user_id: str,
    device_identifier: str | None,
    device_name: str | None,
    platform: str,
) -> str | None:
    if not device_identifier:
        return None
    res = await db.execute(select(DeviceModel).where(DeviceModel.device_identifier == device_identifier))
    dev = res.scalar_one_or_none()
    now = datetime.now(timezone.utc)
    if dev is None:
        dev = DeviceModel(
            user_id=user_id,
            device_identifier=device_identifier,
            device_name=device_name or f"{platform} Device",
            platform=platform,
            last_seen_at=now,
        )
        db.add(dev)
        await db.flush()
    else:
        if dev.user_id != user_id:
            dev.fcm_token = None
        dev.user_id = user_id
        dev.device_name = device_name or dev.device_name
        dev.platform = platform
        dev.is_active = True
        dev.last_seen_at = now
    return dev.id


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(req: RegisterRequest, response: Response, db: AsyncSession = Depends(get_db)):
    if req.role == "DEPARTMENT" and not req.department_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="department_id is required when role is DEPARTMENT",
        )
    if req.role == "USER":
        dept_id = None
    else:
        dept_id = req.department_id

    dup_filters = [UserModel.username == req.username.strip()]
    if req.email:
        dup_filters.append(UserModel.email == req.email.strip())
    if req.mobile_number:
        dup_filters.append(UserModel.mobile_number == req.mobile_number.strip())

    existing = await db.execute(select(UserModel).where(or_(*dup_filters)))
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username, email, or mobile number is already registered",
        )

    user = UserModel(
        username=req.username.strip(),
        full_name=req.full_name.strip(),
        email=req.email.strip() if req.email else None,
        mobile_number=req.mobile_number.strip() if req.mobile_number else None,
        password_hash=hash_password(req.password),
        role=req.role,
        department_id=dept_id,
        blood_group=req.blood_group,
        gender=req.gender,
        address=req.address,
    )
    db.add(user)
    await db.flush()

    device_id = await _upsert_device(db, user.id, req.device_identifier, req.device_name, req.platform)

    settings = get_settings()
    raw_refresh = generate_refresh_token()
    db.add(
        RefreshTokenModel(
            user_id=user.id,
            device_id=device_id,
            token_hash=hash_token(raw_refresh),
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days),
        )
    )
    db.add(
        AuditLogModel(
            actor_user_id=user.id,
            action="AUTH_REGISTER",
            resource_type="user",
            resource_id=user.id,
            details={"role": user.role, "department_id": user.department_id},
        )
    )
    await db.commit()
    await db.refresh(user)

    access_token = create_access_token(
        subject=user.id,
        role=user.role,
        department_id=user.department_id,
        is_admin=user.is_admin,
        device_id=device_id,
    )
    _set_auth_cookies(response, access_token, raw_refresh)

    return TokenResponse(
        access_token=access_token,
        refresh_token=raw_refresh,
        expires_in_seconds=settings.access_token_expire_minutes * 60,
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
async def login(req: LoginRequest, response: Response, db: AsyncSession = Depends(get_db)):
    ident = req.identifier.strip()
    res = await db.execute(
        select(UserModel).where(
            UserModel.deleted_at.is_(None),
            or_(
                UserModel.username == ident,
                UserModel.email == ident,
                UserModel.mobile_number == ident,
            ),
        )
    )
    user = res.scalar_one_or_none()
    if user is None or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled")

    device_id = await _upsert_device(db, user.id, req.device_identifier, req.device_name, req.platform)
    settings = get_settings()
    raw_refresh = generate_refresh_token()
    db.add(
        RefreshTokenModel(
            user_id=user.id,
            device_id=device_id,
            token_hash=hash_token(raw_refresh),
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days),
        )
    )
    user.last_seen_at = datetime.now(timezone.utc)
    db.add(
        AuditLogModel(
            actor_user_id=user.id,
            action="AUTH_LOGIN",
            resource_type="user",
            resource_id=user.id,
        )
    )
    await db.commit()
    await db.refresh(user)

    access_token = create_access_token(
        subject=user.id,
        role=user.role,
        department_id=user.department_id,
        is_admin=user.is_admin,
        device_id=device_id,
    )
    _set_auth_cookies(response, access_token, raw_refresh)

    return TokenResponse(
        access_token=access_token,
        refresh_token=raw_refresh,
        expires_in_seconds=settings.access_token_expire_minutes * 60,
        user=UserResponse.model_validate(user),
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(
    response: Response,
    req: RefreshRequest | None = None,
    refresh_cookie: str | None = Cookie(default=None, alias="itantra_refresh_token"),
    db: AsyncSession = Depends(get_db),
):
    raw_token = (req.refresh_token if req else None) or refresh_cookie
    if not raw_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token missing")

    token_digest = hash_token(raw_token)
    res = await db.execute(select(RefreshTokenModel).where(RefreshTokenModel.token_hash == token_digest))
    stored = res.scalar_one_or_none()
    now = datetime.now(timezone.utc)

    if stored is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token invalid or revoked")

    if stored.revoked_at is not None:
        # Refresh token reuse detection: revoke active session chain for the account
        active_res = await db.execute(
            select(RefreshTokenModel).where(
                RefreshTokenModel.user_id == stored.user_id,
                RefreshTokenModel.revoked_at.is_(None),
            )
        )
        for token_row in active_res.scalars().all():
            token_row.revoked_at = now
        db.add(
            AuditLogModel(
                actor_user_id=stored.user_id,
                action="AUTH_REFRESH_REUSE_DETECTED",
                resource_type="refresh_token",
                resource_id=stored.id,
            )
        )
        await db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token invalid or revoked")

    expires_at = stored.expires_at if stored.expires_at.tzinfo else stored.expires_at.replace(tzinfo=timezone.utc)
    if expires_at < now:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token expired")

    user_res = await db.execute(select(UserModel).where(UserModel.id == stored.user_id, UserModel.deleted_at.is_(None)))
    user = user_res.scalar_one_or_none()
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User unavailable")

    # Rotate refresh token
    new_raw = generate_refresh_token()
    new_digest = hash_token(new_raw)
    stored.revoked_at = now
    stored.replaced_by_token_hash = new_digest

    settings = get_settings()
    db.add(
        RefreshTokenModel(
            user_id=user.id,
            device_id=stored.device_id,
            token_hash=new_digest,
            expires_at=now + timedelta(days=settings.refresh_token_expire_days),
        )
    )
    await db.commit()

    access_token = create_access_token(
        subject=user.id,
        role=user.role,
        department_id=user.department_id,
        is_admin=user.is_admin,
        device_id=stored.device_id,
    )
    _set_auth_cookies(response, access_token, new_raw)

    return TokenResponse(
        access_token=access_token,
        refresh_token=new_raw,
        expires_in_seconds=settings.access_token_expire_minutes * 60,
        user=UserResponse.model_validate(user),
    )


@router.post("/logout")
async def logout(
    response: Response,
    req: RefreshRequest | None = None,
    refresh_cookie: str | None = Cookie(default=None, alias="itantra_refresh_token"),
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    raw_token = (req.refresh_token if req else None) or refresh_cookie
    if raw_token:
        res = await db.execute(select(RefreshTokenModel).where(RefreshTokenModel.token_hash == hash_token(raw_token)))
        stored = res.scalar_one_or_none()
        if stored and stored.revoked_at is None:
            stored.revoked_at = datetime.now(timezone.utc)
    db.add(
        AuditLogModel(
            actor_user_id=current_user.id,
            action="AUTH_LOGOUT",
            resource_type="user",
            resource_id=current_user.id,
        )
    )
    await db.commit()
    _clear_auth_cookies(response)
    return {"status": "logged_out"}


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: UserModel = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)
