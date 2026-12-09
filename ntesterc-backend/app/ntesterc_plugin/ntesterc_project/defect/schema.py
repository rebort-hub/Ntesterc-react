# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class DefectCreateSchema(BaseModel):
    """创建缺陷"""

    project_id: int = Field(..., description="项目ID")
    requirement_id: int | None = Field(default=None, description="关联需求ID")
    test_case_id: int | None = Field(default=None, description="关联用例ID")
    iteration_id: int | None = Field(default=None, description="迭代ID")
    test_plan_id: int | None = Field(default=None, description="测试计划ID")
    title: str = Field(..., max_length=256, description="缺陷标题")
    code: str = Field(..., max_length=64, description="缺陷编码")
    severity: str = Field(default="major", description="严重程度")
    priority: str = Field(default="P2", description="优先级")
    defect_status: str = Field(default="open", description="缺陷状态")
    reporter_id: int | None = Field(default=None, description="报告人ID")
    assignee_id: int | None = Field(default=None, description="处理人ID")
    cc_ids: list[int] | None = Field(default=None, description="抄送用户ID列表")
    environment: str | None = Field(default=None, max_length=128, description="发现环境")
    steps_to_reproduce: str | None = Field(default=None, description="复现步骤")
    resolution: str | None = Field(default=None, description="解决方案")
    found_version_id: int | None = Field(default=None, description="发现版本ID")
    fixed_version_id: int | None = Field(default=None, description="修复版本ID")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="备注")

    @field_validator("title", "code")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class DefectUpdateSchema(DefectCreateSchema):
    """更新缺陷"""


class DefectOutSchema(DefectCreateSchema, BaseSchema, UserBySchema):
    """缺陷输出"""

    model_config = ConfigDict(from_attributes=True)


class DefectStatMetricSchema(BaseModel):
    """缺陷统计单项"""

    key: str = Field(..., description="指标键")
    label: str = Field(..., description="指标名称")
    count: int = Field(default=0, description="当前数量")
    delta: int = Field(default=0, description="较昨日变化")
    statuses: list[str] = Field(default_factory=list, description="对应状态列表，用于前端筛选")


class DefectStatsOutSchema(BaseModel):
    """缺陷列表页顶部统计"""

    total: DefectStatMetricSchema
    pending: DefectStatMetricSchema
    in_progress: DefectStatMetricSchema
    pending_verify: DefectStatMetricSchema
    closed: DefectStatMetricSchema
    reopened: DefectStatMetricSchema


class DefectQueryParam:
    """缺陷查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        test_plan_id: int | None = Query(None, description="测试计划ID"),
        iteration_id: int | None = Query(None, description="迭代ID"),
        title: str | None = Query(None, description="标题"),
        code: str | None = Query(None, description="编码"),
        severity: str | None = Query(None, description="严重程度"),
        defect_status: str | None = Query(None, description="缺陷状态"),
        defect_statuses: str | None = Query(None, description="缺陷状态列表，逗号分隔"),
        assignee_id: int | None = Query(None, description="处理人ID"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.test_plan_id = (QueueEnum.eq.value, test_plan_id)
        self.iteration_id = (QueueEnum.eq.value, iteration_id)
        self.title = (QueueEnum.like.value, title)
        self.code = (QueueEnum.like.value, code)
        self.severity = (QueueEnum.eq.value, severity)
        status_list = [
            item.strip() for item in (defect_statuses or "").split(",") if item.strip()
        ]
        if status_list:
            self.defect_status = (QueueEnum.in_.value, status_list)
        else:
            self.defect_status = (QueueEnum.eq.value, defect_status)
        self.assignee_id = (QueueEnum.eq.value, assignee_id)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
