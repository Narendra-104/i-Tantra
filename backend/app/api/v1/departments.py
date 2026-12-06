from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.dependencies import get_current_user
from app.db import get_db
from app.models.models import DepartmentModel, UserModel
from app.schemas.schemas import DepartmentResponse, UserResponse

router = APIRouter(prefix="/departments", tags=["Departments"])


@router.get("", response_model=list[DepartmentResponse])
async def list_departments(db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(DepartmentModel).order_by(DepartmentModel.id.asc()))
    return [DepartmentResponse.model_validate(d) for d in res.scalars().all()]


@router.get("/{department_id}", response_model=DepartmentResponse)
async def get_department(department_id: str, db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(DepartmentModel).where(DepartmentModel.id == department_id.upper()))
    dept = res.scalar_one_or_none()
    if dept is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found")
    return DepartmentResponse.model_validate(dept)


@router.get("/{department_id}/members", response_model=list[UserResponse])
async def list_department_members(
    department_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    dept_key = department_id.upper()
    if not current_user.is_admin and (current_user.role != "DEPARTMENT" or current_user.department_id != dept_key):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Department membership listing restricted")
    res = await db.execute(
        select(UserModel).where(
            UserModel.role == "DEPARTMENT",
            UserModel.department_id == dept_key,
            UserModel.deleted_at.is_(None),
        )
    )
    return [UserResponse.model_validate(u) for u in res.scalars().all()]
