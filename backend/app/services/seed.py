from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.models import DepartmentModel, RoleModel

DEFAULT_ROLES = [
    ("USER", "Citizen / General User"),
    ("DEPARTMENT", "Authorized Emergency Department Responder"),
]

DEFAULT_DEPARTMENTS = [
    ("NDRF", "NDRF Search & Rescue", "National Disaster Response Force"),
    ("MEDICAL", "Medical Response", "Emergency Medical & Ambulance Services"),
    ("FIRE", "Fire & Disaster", "Fire Brigade & Hazard Containment"),
    ("POLICE", "Police", "Law Enforcement & Citizen Safety"),
    ("RAILWAY", "Railway Commission", "Railway Emergency & Accident Relief"),
    ("CIVIL", "Civil Defence", "Civil Defence & Community Evacuation"),
]


async def ensure_seed_data(db: AsyncSession) -> None:
    for role_id, desc in DEFAULT_ROLES:
        existing = await db.execute(select(RoleModel).where(RoleModel.id == role_id))
        if existing.scalar_one_or_none() is None:
            db.add(RoleModel(id=role_id, description=desc))

    for dept_id, display_name, desc in DEFAULT_DEPARTMENTS:
        existing = await db.execute(select(DepartmentModel).where(DepartmentModel.id == dept_id))
        if existing.scalar_one_or_none() is None:
            db.add(DepartmentModel(id=dept_id, display_name=display_name, description=desc))

    await db.commit()
