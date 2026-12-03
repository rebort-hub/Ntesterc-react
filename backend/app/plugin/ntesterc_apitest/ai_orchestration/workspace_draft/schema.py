# @author: ntesterc

from typing import Any

from pydantic import BaseModel, Field


class ApiAutoAiWorkspaceDraftCreateSchema(BaseModel):
    project_id: int
    draft_type: str
    source: str = "orchestration"
    title: str
    batch_key: str
    content: dict[str, Any]
    session_id: int | None = None
    draft_status: str = "pending"


class ApiAutoAiWorkspaceDraftUpdateSchema(BaseModel):
    draft_status: str | None = None
    content: dict[str, Any] | None = None
