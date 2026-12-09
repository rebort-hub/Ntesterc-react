# @author: ntesterc

from pydantic import BaseModel, Field

from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema


class UiAutoAiWorkspaceDraftCreateSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    draft_type: str = Field(..., description="plan | spec | flow")
    source: str = Field(default="orchestration", description="orchestration | panel")
    title: str = Field(..., description="标题")
    batch_key: str = Field(..., description="批次标识")
    content: dict = Field(default_factory=dict, description="草稿内容")
    session_id: int | None = Field(default=None, description="会话ID")
    draft_status: str = Field(default="pending", description="pending | adopted | dismissed")


class UiAutoAiWorkspaceDraftUpdateSchema(UiAutoAiWorkspaceDraftCreateSchema):
    ...


class UiAutoAiWorkspaceDraftOutSchema(UiAutoAiWorkspaceDraftCreateSchema, BaseSchema, UserBySchema):
    ...
