# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoSyncTargetCreateSchema(BaseModel):
    """创建/更新同步目标"""

    project_id: int = Field(..., description="项目ID")
    target_type: str = Field(..., max_length=64, description="目标类型")
    name: str = Field(default="", max_length=255, description="目标名称")
    base_url: str = Field(default="", max_length=2000, description="推送地址")
    api_token_cipher: str | None = Field(default=None, description="访问令牌")
    extra: dict[str, Any] | None = Field(default=None, description="扩展配置")

    @field_validator("target_type")
    @classmethod
    def _strip_target_type(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("目标类型不能为空")
        return v


class ApiAutoSyncTargetUpdateSchema(ApiAutoSyncTargetCreateSchema):
    """更新同步目标"""


class ApiAutoSyncTargetOutSchema(ApiAutoSyncTargetCreateSchema, BaseSchema, UserBySchema):
    """同步目标输出"""

    last_sync_at: DateTimeStr | None = Field(default=None, description="最近同步时间")
    model_config = ConfigDict(from_attributes=True)


class ApiAutoSyncTargetQueryParam:
    """同步目标查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        target_type: str | None = Query(None, description="目标类型"),
        name: str | None = Query(None, description="目标名称"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.target_type = (QueueEnum.eq.value, target_type)
        self.name = (QueueEnum.like.value, name)


class ApiAutoSyncPushSchema(BaseModel):
    """推送同步数据"""

    sync_target_id: int = Field(..., description="同步目标ID")
    include_collections: bool = Field(default=True, description="是否包含集合")
    request_ids: list[int] | None = Field(default=None, description="限定接口ID列表")
    collection_ids: list[int] | None = Field(default=None, description="限定集合ID列表")
    sync_mode: str | None = Field(default=None, description="同步模式: collection|single|tag")
    tag_filter: str | None = Field(default=None, description="按标签/编码关键字过滤接口")
    source_name: str | None = Field(default=None, description="源名称（记录用）")


class ApiAutoSyncOpenApiImportSchema(BaseModel):
    """从外部 OpenAPI 地址导入"""

    openapi_export_url: str = Field(..., max_length=2000, description="OpenAPI 导出地址")
    bearer_token: str | None = Field(default=None, description="Bearer Token")
    folder_id: int | None = Field(default=None, description="导入目录ID")
    environment_name: str | None = Field(default=None, description="环境名称")


class ApiAutoSyncRecordCreateSchema(BaseModel):
    """创建同步记录（内部）"""

    project_id: int = Field(..., description="项目ID")
    sync_target_id: int | None = Field(default=None, description="同步目标ID")
    source_name: str = Field(default="", max_length=255, description="源名称")
    target_name: str = Field(default="", max_length=255, description="目标名称")
    sync_status: str = Field(default="success", description="同步状态")
    summary: str | None = Field(default=None, description="摘要")
    duration_sec: int | None = Field(default=None, description="耗时秒")
    detail: dict[str, Any] | None = Field(default=None, description="详情")


class ApiAutoSyncRecordUpdateSchema(ApiAutoSyncRecordCreateSchema):
    """更新同步记录"""


class ApiAutoSyncRecordOutSchema(ApiAutoSyncRecordCreateSchema, BaseSchema, UserBySchema):
    """同步记录输出"""

    model_config = ConfigDict(from_attributes=True)


class ApiAutoSyncRecordQueryParam:
    """同步记录查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        sync_target_id: int | None = Query(None, description="同步目标ID"),
        sync_status: str | None = Query(None, description="同步状态"),
        limit: int | None = Query(None, description="条数限制"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.sync_target_id = (QueueEnum.eq.value, sync_target_id)
        self.sync_status = (QueueEnum.eq.value, sync_status)
