# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoFolderCreateSchema(BaseModel):
    """创建接口目录"""

    project_id: int = Field(..., description="项目ID")
    parent_id: int | None = Field(default=None, description="父目录ID")
    name: str = Field(..., max_length=128, description="目录名称")
    sort_order: int = Field(default=0, ge=0, description="排序")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class ApiAutoFolderUpdateSchema(ApiAutoFolderCreateSchema):
    """更新接口目录"""


class ApiAutoFolderOutSchema(ApiAutoFolderCreateSchema, BaseSchema, UserBySchema):
    """接口目录输出"""

    model_config = ConfigDict(from_attributes=True)


class ApiAutoFolderTreeNodeSchema(ApiAutoFolderOutSchema):
    """接口目录树节点"""

    children: list["ApiAutoFolderTreeNodeSchema"] = Field(default_factory=list, description="子目录")


class ApiAutoFolderQueryParam:
    """接口目录查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        parent_id: int | None = Query(None, description="父目录ID"),
        name: str | None = Query(None, description="目录名称"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.parent_id = (QueueEnum.eq.value, parent_id)
        self.name = (QueueEnum.like.value, name)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
