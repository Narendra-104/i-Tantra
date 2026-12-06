from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.dependencies import get_current_user
from app.db import get_db
from app.models.models import LocationUpdateModel, UserModel
from app.schemas.schemas import LocationCreateRequest, LocationResponse
from app.websocket.connection_manager import ws_manager

router = APIRouter(prefix="/location", tags=["Location"])


@router.post("", response_model=LocationResponse, status_code=status.HTTP_201_CREATED)
async def share_location(
    req: LocationCreateRequest,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if req.latitude == 0.0 and req.longitude == 0.0:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Uninitialized (0, 0) coordinate rejected")

    now = datetime.now(timezone.utc)
    loc = LocationUpdateModel(
        user_id=current_user.id,
        device_id=req.device_id,
        latitude=req.latitude,
        longitude=req.longitude,
        accuracy_meters=req.accuracy_meters,
        is_emergency=req.is_emergency,
        shared_with_department_id=req.shared_with_department_id,
        shared_with_user_id=req.shared_with_user_id,
        recorded_at=req.recorded_at or now,
    )
    db.add(loc)
    await db.commit()
    await db.refresh(loc)

    dto = LocationResponse.model_validate(loc)
    ws_payload = {"event": "location.updated", "location": dto.model_dump(mode="json")}
    if req.shared_with_user_id:
        await ws_manager.send_to_user(req.shared_with_user_id, ws_payload)
    elif req.shared_with_department_id:
        await ws_manager.send_to_department(req.shared_with_department_id, ws_payload)
    elif req.is_emergency:
        await ws_manager.broadcast_all(ws_payload, exclude_user_id=current_user.id)
    await ws_manager.send_to_user(current_user.id, ws_payload)
    return dto


@router.get("/{user_id}", response_model=list[LocationResponse])
async def get_user_locations(
    user_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(LocationUpdateModel)
        .where(LocationUpdateModel.user_id == user_id)
        .order_by(LocationUpdateModel.recorded_at.desc())
        .limit(50)
    )
    all_locs = res.scalars().all()

    authorized: list[LocationResponse] = []
    for loc in all_locs:
        if (
            current_user.is_admin
            or current_user.id == user_id
            or loc.shared_with_user_id == current_user.id
            or (
                loc.shared_with_department_id is not None
                and current_user.role == "DEPARTMENT"
                and current_user.department_id == loc.shared_with_department_id
            )
            or (loc.is_emergency and current_user.role == "DEPARTMENT")
        ):
            authorized.append(LocationResponse.model_validate(loc))

    if not authorized and all_locs and current_user.id != user_id and not current_user.is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to access this user's location")

    return authorized
