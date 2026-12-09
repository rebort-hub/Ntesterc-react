# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoCollectionCreateSchema(BaseModel):
    """创建场景集合"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., max_length=256, description="集合名称")
    code: str | None = Field(default=None, max_length=64, description="集合编码")
    steps: list[dict[str, Any]] | None = Field(default=None, description="步骤JSON")
    mock_config: dict[str, Any] | None = Field(default=None, description="Mock网关配置")
    case_links: list[int] | None = Field(default=None, description="关联用例ID列表")
    collection_status: str = Field(default="draft", max_length=32, description="状态")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v

    @field_validator("code")
    @classmethod
    def _strip_code(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        return v or None


class ApiAutoCollectionUpdateSchema(ApiAutoCollectionCreateSchema):
    """更新场景集合"""


class ApiAutoCollectionOutSchema(ApiAutoCollectionCreateSchema, BaseSchema, UserBySchema):
    """场景集合输出"""

    code: str = Field(..., max_length=64, description="集合编码")

    model_config = ConfigDict(from_attributes=True)


class ApiAutoCollectionRunSchema(BaseModel):
    """执行场景集合"""

    environment_id: int | None = Field(default=None, description="环境ID")
    extra_vars: dict[str, Any] | None = Field(default=None, description="额外变量")


class ApiAutoCollectionQueryParam:
    """场景集合查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="集合名称"),
        code: str | None = Query(None, description="集合编码"),
        collection_status: str | None = Query(None, description="集合状态"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        self.collection_status = (QueueEnum.eq.value, collection_status)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
