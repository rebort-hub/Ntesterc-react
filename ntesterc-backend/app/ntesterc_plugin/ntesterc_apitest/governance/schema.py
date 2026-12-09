# @author: ntesterc

from pydantic import BaseModel, Field


class ApiAutoPublishTransitionSchema(BaseModel):
    resource_type: str = Field(..., description="request|test_case|collection|run_batch")
    resource_id: int = Field(..., description="资源ID")
    action: str = Field(..., description="submit_review|approve|reject|deprecate|reactivate")
    remark: str | None = Field(default=None, description="审核备注")
