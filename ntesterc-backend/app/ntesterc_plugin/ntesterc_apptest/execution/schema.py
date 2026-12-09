# -*- coding: utf-8 -*-
# @author: ntesterc

from datetime import datetime

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema, unwrap_query_default
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class AppExecutionCreateSchema(BaseModel):
    """创建执行记录"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., description="执行名称")
    run_status: str = Field(default="pending", description="pending/running/passed/failed")
    platform: str = Field(default="android", description="平台")
    device_id: int | None = Field(default=None, description="设备ID")
    case_id: int | None = Field(default=None, description="用例ID")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")
    is_recycled: bool = Field(default=False, description="是否在回收站")

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class AppExecutionUpdateSchema(AppExecutionCreateSchema):
    """更新执行记录"""


class AppExecutionOutSchema(AppExecutionCreateSchema, BaseSchema, UserBySchema):
    """执行记录输出"""

    progress: int = Field(default=0, description="进度")
    result_summary: str | None = Field(default=None, description="结果摘要")
    started_at: datetime | None = Field(default=None, description="开始时间")
    finished_at: datetime | None = Field(default=None, description="结束时间")

    model_config = ConfigDict(from_attributes=True)


class AppExecutionQueryParam:
    """执行记录查询"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="执行名称"),
        run_status: str | None = Query(None, description="执行状态"),
        platform: str | None = Query(None, description="平台"),
        device_id: int | None = Query(None, description="设备ID"),
        case_id: int | None = Query(None, description="用例ID"),
        status: str | None = Query(None, description="是否启用"),
        is_recycled: bool | None = Query(False, description="是否在回收站"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        project_id = unwrap_query_default(project_id)
        name = unwrap_query_default(name)
        run_status = unwrap_query_default(run_status)
        platform = unwrap_query_default(platform)
        device_id = unwrap_query_default(device_id)
        case_id = unwrap_query_default(case_id)
        status = unwrap_query_default(status)
        is_recycled = unwrap_query_default(is_recycled)
        created_time = unwrap_query_default(created_time)
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.run_status = (QueueEnum.eq.value, run_status)
        self.platform = (QueueEnum.eq.value, platform)
        self.device_id = (QueueEnum.eq.value, device_id)
        self.case_id = (QueueEnum.eq.value, case_id)
        if status:
            self.status = (QueueEnum.eq.value, status)
        self.is_recycled = (QueueEnum.eq.value, bool(is_recycled))
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))


class AppExecutionRunSchema(BaseModel):
    """触发用例执行"""

    project_id: int = Field(..., description="项目ID")
    case_id: int = Field(..., description="用例ID")
    device_id: int = Field(..., description="设备ID")
    name: str | None = Field(default=None, description="执行名称，默认取用例名")
    flow_data: str | None = Field(
        default=None,
        description="可选编排 flow_data JSON；传入时优先于用例已保存的 steps_json",
    )
    execution_engine: str | None = Field(
        default=None,
        description="执行引擎 adb/appium/hypium/hdc；默认按平台与设备配置解析",
    )
