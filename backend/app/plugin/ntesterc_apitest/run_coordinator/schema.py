# @author: ntesterc

from pydantic import BaseModel, Field


class ApiAutoCoordinatorRecoverSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    stale_minutes: int = Field(default=30, ge=5, le=1440, description="超时分钟数")
