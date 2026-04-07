from datetime import datetime
from typing import Optional
from sqlmodel import Field, SQLModel, JSON, Column
import sqlalchemy as sa
import json


class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True)
    hashed_password: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class DeviceSession(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    session_id: str = Field(unique=True, index=True)
    user_id: int = Field(foreign_key="user.id")
    name: str = Field(default="Unknown Device")
    pairing_token: str = Field(unique=True, index=True)
    is_online: bool = Field(default=False)
    last_seen: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class RequestLog(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    session_id: Optional[str] = Field(default=None, index=True)
    user_id: Optional[int] = Field(default=None)
    method: str
    url: str
    path: str = Field(default="")
    request_headers: str = Field(default="{}")  # JSON string
    request_body: Optional[str] = None
    response_status: Optional[int] = None
    response_headers: str = Field(default="{}")  # JSON string
    response_body: Optional[str] = None
    duration_ms: Optional[int] = None
    is_mocked: bool = Field(default=False)
    mock_id: Optional[int] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class MockRule(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    name: str
    url_pattern: str
    match_type: str = Field(default="exact")  # exact / wildcard / regex
    method: Optional[str] = None  # None = match all methods
    is_active: bool = Field(default=False)  # PROXY=False, MOCK=True
    delay_ms: int = Field(default=0)
    # Condition mock fields
    condition_field_type: Optional[str] = None  # "header" or "body"
    condition_field_key: Optional[str] = None
    condition_field_value: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class MockVersion(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    rule_id: int = Field(foreign_key="mockrule.id")
    user_id: int = Field(foreign_key="user.id")
    name: str
    response_status: int = Field(default=200)
    response_headers: str = Field(default='{"Content-Type": "application/json"}')  # JSON string
    response_body: str = Field(default="{}")
    is_selected: bool = Field(default=False)  # The active version for this rule
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
