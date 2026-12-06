from datetime import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator


RoleLiteral = Literal["USER", "DEPARTMENT"]
DepartmentLiteral = Literal["NDRF", "MEDICAL", "FIRE", "POLICE", "RAILWAY", "CIVIL"]
PriorityLiteral = Literal["NORMAL", "URGENT", "SOS"]
MessageTypeLiteral = Literal["DATA", "SOS", "LOCATION", "CALL_SIGNAL", "CALL_TRANSCRIPT", "SYSTEM"]
LanguageLiteral = Literal["hi", "en", "bn", "ta", "te", "mr", "gu", "kn", "ml", "pa", "or"]
DeliveryStatusLiteral = Literal["PENDING", "SENDING", "ACCEPTED", "SENT", "DELIVERED", "READ", "FAILED"]
SosStatusLiteral = Literal["ACTIVE", "ACKNOWLEDGED", "DISPATCHED", "RESOLVED", "CANCELLED"]


class LocationPayload(BaseModel):
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    accuracy_meters: Optional[float] = Field(default=None, ge=0.0)

    @field_validator("longitude")
    @classmethod
    def reject_zero_island(cls, v: float, info):
        lat = info.data.get("latitude")
        if lat == 0.0 and v == 0.0:
            raise ValueError("Uninitialized (0.0, 0.0) coordinate rejected")
        return v


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    username: str = Field(min_length=3, max_length=64)
    full_name: str = Field(min_length=1, max_length=128)
    password: str = Field(min_length=6, max_length=128)
    email: Optional[str] = Field(default=None, max_length=255)
    mobile_number: Optional[str] = Field(default=None, max_length=32)
    role: RoleLiteral = "USER"
    department_id: Optional[DepartmentLiteral] = None
    blood_group: str = Field(default="Unknown", max_length=16)
    gender: str = Field(default="", max_length=32)
    address: str = Field(default="", max_length=500)
    device_identifier: Optional[str] = Field(default=None, max_length=64)
    device_name: Optional[str] = Field(default=None, max_length=128)
    platform: Literal["ANDROID", "WEB"] = "WEB"


class LoginRequest(BaseModel):
    identifier: str = Field(min_length=1, max_length=255)  # username, email, or mobile_number
    password: str = Field(min_length=1, max_length=128)
    device_identifier: Optional[str] = Field(default=None, max_length=64)
    device_name: Optional[str] = Field(default=None, max_length=128)
    platform: Literal["ANDROID", "WEB"] = "WEB"


class RefreshRequest(BaseModel):
    refresh_token: Optional[str] = None


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    username: str
    full_name: str
    email: Optional[str] = None
    mobile_number: Optional[str] = None
    role: str
    department_id: Optional[str] = None
    blood_group: str
    gender: str
    address: str
    is_active: bool
    is_admin: bool
    is_online: bool
    last_seen_at: Optional[datetime] = None


class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=1, max_length=128)
    email: Optional[str] = Field(default=None, max_length=255)
    mobile_number: Optional[str] = Field(default=None, max_length=32)
    blood_group: Optional[str] = Field(default=None, max_length=16)
    gender: Optional[str] = Field(default=None, max_length=32)
    address: Optional[str] = Field(default=None, max_length=500)
    department_id: Optional[DepartmentLiteral] = None
    role: Optional[RoleLiteral] = None
    is_active: Optional[bool] = None


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in_seconds: int
    user: UserResponse


class DeviceRegisterRequest(BaseModel):
    device_identifier: str = Field(min_length=3, max_length=64)
    device_name: str = Field(min_length=1, max_length=128)
    platform: Literal["ANDROID", "WEB"]
    fcm_token: Optional[str] = Field(default=None, max_length=512)
    app_version: str = "1.0.0"


class DeviceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    device_identifier: str
    device_name: str
    platform: str
    app_version: str
    is_active: bool
    last_seen_at: Optional[datetime] = None


class DepartmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    display_name: str
    description: str


class ConversationCreateRequest(BaseModel):
    conversation_type: Literal["DIRECT", "DEPARTMENT", "GLOBAL", "SOS"] = "DIRECT"
    title: Optional[str] = Field(default=None, max_length=160)
    department_id: Optional[DepartmentLiteral] = None
    participant_ids: list[str] = Field(default_factory=list, max_length=50)


class ConversationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    conversation_key: str
    conversation_type: str
    title: Optional[str] = None
    department_id: Optional[str] = None
    created_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class MessageCreateRequest(BaseModel):
    message_id: Optional[str] = None
    legacy_msg_id: Optional[int] = None
    idempotency_key: str = Field(min_length=8, max_length=64)
    conversation_id: Optional[str] = None
    receiver_id: Optional[str] = None
    department_id: Optional[DepartmentLiteral] = None
    message_type: MessageTypeLiteral = "DATA"
    content: str = Field(min_length=1, max_length=4096)
    priority: PriorityLiteral = "NORMAL"
    language: LanguageLiteral = "en"
    sequence_number: int = Field(default=0, ge=0)
    protocol_version: str = "1.0"
    client_timestamp: Optional[datetime] = None
    location: Optional[LocationPayload] = None
    attachment_metadata: Optional[dict[str, Any]] = None


class MessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    legacy_msg_id: Optional[int] = None
    idempotency_key: str
    conversation_id: Optional[str] = None
    sender_id: str
    sender_name: Optional[str] = None
    receiver_id: Optional[str] = None
    department_id: Optional[str] = None
    message_type: str
    content: str
    priority: str
    language: str
    sequence_number: int
    protocol_version: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    accuracy_meters: Optional[float] = None
    status: str
    client_timestamp: datetime
    server_accepted_at: datetime
    delivered_count: int = 0
    read_count: int = 0


class MessageAckRequest(BaseModel):
    device_id: Optional[str] = None
    status: Literal["DELIVERED", "READ"] = "DELIVERED"


class SosCreateRequest(BaseModel):
    idempotency_key: Optional[str] = None
    target_department_id: Optional[DepartmentLiteral] = None
    target_user_id: Optional[str] = None
    emergency_type: str = Field(default="GENERAL_SOS", max_length=64)
    description: str = Field(min_length=1, max_length=4096)
    severity: Literal["HIGH", "CRITICAL"] = "CRITICAL"
    language: LanguageLiteral = "en"
    location: Optional[LocationPayload] = None


class SosUpdateRequest(BaseModel):
    status: SosStatusLiteral


class SosResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    message_id: Optional[str] = None
    sender_id: str
    sender_name: Optional[str] = None
    target_department_id: Optional[str] = None
    target_user_id: Optional[str] = None
    emergency_type: str
    description: str
    severity: str
    status: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    accuracy_meters: Optional[float] = None
    acknowledged_by: Optional[str] = None
    acknowledged_at: Optional[datetime] = None
    resolved_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class LocationCreateRequest(BaseModel):
    device_id: Optional[str] = None
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    accuracy_meters: Optional[float] = Field(default=None, ge=0.0)
    is_emergency: bool = False
    shared_with_department_id: Optional[DepartmentLiteral] = None
    shared_with_user_id: Optional[str] = None
    recorded_at: Optional[datetime] = None


class LocationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    device_id: Optional[str] = None
    latitude: float
    longitude: float
    accuracy_meters: Optional[float] = None
    is_emergency: bool
    shared_with_department_id: Optional[str] = None
    shared_with_user_id: Optional[str] = None
    recorded_at: datetime


class SyncPushRequest(BaseModel):
    messages: list[MessageCreateRequest] = Field(default_factory=list, max_length=100)


class SyncPushItemResult(BaseModel):
    idempotency_key: str
    message_id: str
    status: str
    duplicate: bool = False


class SyncPushResponse(BaseModel):
    accepted: list[SyncPushItemResult]
    server_time: datetime


class SyncPullResponse(BaseModel):
    messages: list[MessageResponse]
    alerts: list[SosResponse]
    server_time: datetime


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    category: str
    title: str
    body: str
    reference_id: Optional[str] = None
    is_read: bool
    created_at: datetime
