from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.dependencies import get_current_user
from app.db import get_db
from app.models.models import UserModel
from app.schemas.schemas import UserResponse, UserUpdateRequest

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("", response_model=list[UserResponse])
async def list_users(
    q: str | None = Query(default=None, max_length=64),
    role: str | None = Query(default=None),
    department_id: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(UserModel).where(UserModel.deleted_at.is_(None))
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                UserModel.username.ilike(pattern),
                UserModel.full_name.ilike(pattern),
            )
        )
    if role:
        stmt = stmt.where(UserModel.role == role)
    if department_id:
        stmt = stmt.where(UserModel.department_id == department_id)
    stmt = stmt.order_by(UserModel.full_name.asc()).offset(offset).limit(limit)
    res = await db.execute(stmt)
    return [UserResponse.model_validate(u) for u in res.scalars().all()]


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(UserModel).where(UserModel.id == user_id, UserModel.deleted_at.is_(None)))
    user = res.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return UserResponse.model_validate(user)


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: str,
    req: UserUpdateRequest,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.id != user_id and not current_user.is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot edit another user's profile")

    res = await db.execute(select(UserModel).where(UserModel.id == user_id, UserModel.deleted_at.is_(None)))
    user = res.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if req.full_name is not None:
        user.full_name = req.full_name.strip()
    if req.email is not None:
        user.email = req.email.strip() or None
    if req.mobile_number is not None:
        user.mobile_number = req.mobile_number.strip() or None
    if req.blood_group is not None:
        user.blood_group = req.blood_group
    if req.gender is not None:
        user.gender = req.gender
    if req.address is not None:
        user.address = req.address

    # Only admins can change role, department assignment, or active status
    if current_user.is_admin:
        if req.role is not None:
            user.role = req.role
        if req.department_id is not None:
            user.department_id = req.department_id
        if req.is_active is not None:
            user.is_active = req.is_active

    await db.commit()
    await db.refresh(user)
    return UserResponse.model_validate(user)
