# @author: ntesterc

from datetime import date

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr

from ..defect.schema import DefectOutSchema
from ..test_case.schema import TestCaseOutSchema


class TestPlanCreateSchema(BaseModel):
    """创建测试计划"""

    project_id: int = Field(..., description="项目ID")
    iteration_id: int | None = Field(default=None, description="迭代ID")
    version_id: int | None = Field(default=None, description="版本ID")
    name: str = Field(..., max_length=128, description="计划名称")
    code: str = Field(..., max_length=64, description="计划编码")
    plan_status: str = Field(default="draft", description="计划状态")
    owner_id: int | None = Field(default=None, description="负责人ID")
    start_date: date | None = Field(default=None, description="开始日期")
    end_date: date | None = Field(default=None, description="结束日期")
    scope_description: str | None = Field(default=None, description="测试范围说明")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="备注")

    @field_validator("name", "code")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class TestPlanUpdateSchema(TestPlanCreateSchema):
    """更新测试计划"""


class TestPlanOutSchema(TestPlanCreateSchema, BaseSchema, UserBySchema):
    """测试计划输出"""

    model_config = ConfigDict(from_attributes=True)


class TestPlanDetailOutSchema(TestPlanOutSchema):
    """测试计划详情（含关联用例与缺陷）"""

    test_cases: list[TestCaseOutSchema] = Field(default_factory=list, description="计划内用例")
    defects: list[DefectOutSchema] = Field(default_factory=list, description="计划关联缺陷")


class TestPlanBindCasesSchema(BaseModel):
    """绑定测试用例到计划"""

    test_case_ids: list[int] = Field(..., min_length=1, description="用例ID列表")


class TestPlanQueryParam:
    """测试计划查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        iteration_id: int | None = Query(None, description="迭代ID"),
        version_id: int | None = Query(None, description="版本ID"),
        name: str | None = Query(None, description="计划名称"),
        code: str | None = Query(None, description="计划编码"),
        plan_status: str | None = Query(None, description="计划状态"),
        owner_id: int | None = Query(None, description="负责人ID"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.iteration_id = (QueueEnum.eq.value, iteration_id)
        self.version_id = (QueueEnum.eq.value, version_id)
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        self.plan_status = (QueueEnum.eq.value, plan_status)
        self.owner_id = (QueueEnum.eq.value, owner_id)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
