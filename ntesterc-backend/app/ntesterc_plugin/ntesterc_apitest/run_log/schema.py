# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoRunLogCreateSchema(BaseModel):
    """创建执行记录"""

    project_id: int = Field(..., description="项目ID")
    environment_id: int | None = Field(default=None, description="环境ID")
    run_type: str = Field(..., max_length=32, description="执行类型")
    target_id: int | None = Field(default=None, description="目标ID")
    target_name: str | None = Field(default=None, max_length=256, description="目标名称")
    run_status: str = Field(default="running", max_length=32, description="执行状态")
    duration_ms: int | None = Field(default=None, description="耗时毫秒")
    request_snapshot: dict | list | None = Field(default=None, description="请求快照")
    response_snapshot: dict | list | None = Field(default=None, description="响应快照")
    error_message: str | None = Field(default=None, description="错误信息")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")


class ApiAutoRunLogUpdateSchema(BaseModel):
    """更新执行记录"""

    environment_id: int | None = Field(default=None, description="环境ID")
    run_status: str | None = Field(default=None, max_length=32, description="执行状态")
    duration_ms: int | None = Field(default=None, description="耗时毫秒")
    request_snapshot: dict | list | None = Field(default=None, description="请求快照")
    response_snapshot: dict | list | None = Field(default=None, description="响应快照")
    error_message: str | None = Field(default=None, description="错误信息")
    status: str | None = Field(default=None, description="是否启用")
    description: str | None = Field(default=None, description="描述")


class ApiAutoRunLogOutSchema(ApiAutoRunLogCreateSchema, BaseSchema, UserBySchema):
    """执行记录输出"""

    model_config = ConfigDict(from_attributes=True)


class ApiAutoRunLogQueryParam:
    """执行记录查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        environment_id: int | None = Query(None, description="环境ID"),
        run_type: str | None = Query(None, description="执行类型"),
        run_status: str | None = Query(None, description="执行状态"),
        target_id: int | None = Query(None, description="目标ID"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
        limit: int | None = Query(None, ge=1, le=500, description="列表条数上限"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.environment_id = (QueueEnum.eq.value, environment_id)
        self.run_type = (QueueEnum.eq.value, run_type)
        self.run_status = (QueueEnum.eq.value, run_status)
        self.target_id = (QueueEnum.eq.value, target_id)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
        self._limit = limit

    @classmethod
    def build_search(
        cls,
        *,
        project_id: int | None = None,
        environment_id: int | None = None,
        run_type: str | None = None,
        run_status: str | None = None,
        target_id: int | None = None,
        status: str | None = None,
        created_time: tuple[str, str] | list[str] | None = None,
    ) -> dict[str, tuple[str, Any]]:
        """构建 CRUD 查询条件（非 FastAPI 依赖注入场景使用）。"""
        search: dict[str, tuple[str, Any]] = {}
        if project_id is not None:
            search["project_id"] = (QueueEnum.eq.value, project_id)
        if environment_id is not None:
            search["environment_id"] = (QueueEnum.eq.value, environment_id)
        if run_type is not None:
            search["run_type"] = (QueueEnum.eq.value, run_type)
        if run_status is not None:
            search["run_status"] = (QueueEnum.eq.value, run_status)
        if target_id is not None:
            search["target_id"] = (QueueEnum.eq.value, target_id)
        if status is not None:
            search["status"] = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            search["created_time"] = (QueueEnum.between.value, (created_time[0], created_time[1]))
        return search
