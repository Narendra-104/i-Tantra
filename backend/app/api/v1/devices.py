from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.dependencies import get_current_user
from app.db import get_db
from app.models.models import DeviceModel, UserModel
from app.schemas.schemas import DeviceRegisterRequest, DeviceResponse

router = APIRouter(prefix="/devices", tags=["Devices"])


@router.post("/register", response_model=DeviceResponse, status_code=status.HTTP_201_CREATED)
async def register_device(
    req: DeviceRegisterRequest,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(DeviceModel).where(DeviceModel.device_identifier == req.device_identifier))
    device = res.scalar_one_or_none()
    now = datetime.now(timezone.utc)
    if device is None:
        device = DeviceModel(
            user_id=current_user.id,
            device_identifier=req.device_identifier,
            device_name=req.device_name,
            platform=req.platform,
            fcm_token=req.fcm_token,
            app_version=req.app_version,
            last_seen_at=now,
        )
        db.add(device)
    else:
        if device.user_id != current_user.id and req.fcm_token is None:
            device.fcm_token = None
        device.user_id = current_user.id
        device.device_name = req.device_name
        device.platform = req.platform
        if req.fcm_token is not None:
            device.fcm_token = req.fcm_token
        device.app_version = req.app_version
        device.is_active = True
        device.last_seen_at = now

    await db.commit()
    await db.refresh(device)
    return DeviceResponse.model_validate(device)


@router.get("", response_model=list[DeviceResponse])
async def list_my_devices(
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(DeviceModel).where(DeviceModel.user_id == current_user.id, DeviceModel.is_active.is_(True))
    )
    return [DeviceResponse.model_validate(d) for d in res.scalars().all()]


@router.delete("/{device_id}")
async def delete_device(
    device_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(DeviceModel).where(DeviceModel.id == device_id))
    device = res.scalar_one_or_none()
    if device is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
    if device.user_id != current_user.id and not current_user.is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to remove this device")
    device.is_active = False
    await db.commit()
    return {"status": "deactivated", "device_id": device_id}
