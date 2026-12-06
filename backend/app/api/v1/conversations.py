from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.dependencies import get_current_user
from app.db import get_db
from app.models.models import ConversationMemberModel, ConversationModel, UserModel
from app.schemas.schemas import ConversationCreateRequest, ConversationResponse
from app.services.messaging_service import build_direct_conv_key

router = APIRouter(prefix="/conversations", tags=["Conversations"])


@router.post("", response_model=ConversationResponse, status_code=status.HTTP_201_CREATED)
async def create_conversation(
    req: ConversationCreateRequest,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if req.conversation_type == "DEPARTMENT":
        if not req.department_id:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="department_id required")
        key = f"dept:{req.department_id}"
    elif req.conversation_type == "DIRECT":
        others = [p for p in req.participant_ids if p != current_user.id]
        if len(others) != 1:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="DIRECT conversation requires exactly one target participant_id",
            )
        target_res = await db.execute(select(UserModel).where(UserModel.id == others[0], UserModel.deleted_at.is_(None)))
        if target_res.scalar_one_or_none() is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Participant user not found")
        key = build_direct_conv_key(current_user.id, others[0])
    elif req.conversation_type == "GLOBAL":
        key = "global:broadcast"
    else:
        key = f"sos:{current_user.id}"

    existing = await db.execute(select(ConversationModel).where(ConversationModel.conversation_key == key))
    conv = existing.scalar_one_or_none()
    if conv is None:
        conv = ConversationModel(
            conversation_key=key,
            conversation_type=req.conversation_type,
            title=req.title,
            department_id=req.department_id,
            created_by=current_user.id,
        )
        db.add(conv)
        await db.flush()
        member_ids = set(req.participant_ids) | {current_user.id}
        for uid in member_ids:
            db.add(ConversationMemberModel(conversation_id=conv.id, user_id=uid))
        await db.commit()
        await db.refresh(conv)

    return ConversationResponse.model_validate(conv)


@router.get("", response_model=list[ConversationResponse])
async def list_conversations(
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    member_conv_ids = select(ConversationMemberModel.conversation_id).where(
        ConversationMemberModel.user_id == current_user.id
    )
    filters = [
        ConversationModel.id.in_(member_conv_ids),
        ConversationModel.conversation_type == "GLOBAL",
        ConversationModel.created_by == current_user.id,
    ]
    if current_user.role == "DEPARTMENT" and current_user.department_id:
        filters.append(ConversationModel.department_id == current_user.department_id)

    res = await db.execute(
        select(ConversationModel).where(or_(*filters)).order_by(ConversationModel.updated_at.desc())
    )
    return [ConversationResponse.model_validate(c) for c in res.scalars().all()]


@router.get("/{conversation_id}", response_model=ConversationResponse)
async def get_conversation(
    conversation_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(ConversationModel).where(ConversationModel.id == conversation_id))
    conv = res.scalar_one_or_none()
    if conv is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")

    if conv.conversation_type == "DIRECT" and not current_user.is_admin:
        mem = await db.execute(
            select(ConversationMemberModel).where(
                ConversationMemberModel.conversation_id == conv.id,
                ConversationMemberModel.user_id == current_user.id,
            )
        )
        if mem.scalar_one_or_none() is None:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    elif conv.conversation_type == "DEPARTMENT" and not current_user.is_admin:
        if conv.created_by != current_user.id and (
            current_user.role != "DEPARTMENT" or current_user.department_id != conv.department_id
        ):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Department access denied")

    return ConversationResponse.model_validate(conv)
