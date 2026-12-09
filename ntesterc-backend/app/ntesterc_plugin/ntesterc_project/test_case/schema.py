# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class TestCaseCreateSchema(BaseModel):
    """创建测试用例"""

    project_id: int = Field(..., description="项目ID")
    requirement_id: int | None = Field(default=None, description="关联需求ID")
    module_id: int | None = Field(default=None, description="所属模块ID")
    title: str = Field(..., max_length=256, description="用例标题")
    code: str = Field(..., max_length=64, description="用例编码")
    case_type: str = Field(default="functional", description="用例类型")
    priority: str = Field(default="P2", description="优先级")
    precondition: str | None = Field(default=None, description="前置条件")
    steps: list[dict[str, Any]] | None = Field(default=None, description="测试步骤")
    expected_result: str | None = Field(default=None, description="预期结果")
    case_status: str = Field(default="draft", description="用例状态")
    automation_status: str = Field(default="manual", description="自动化状态")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="备注")

    @field_validator("title", "code")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class TestCaseUpdateSchema(TestCaseCreateSchema):
    """更新测试用例"""


class TestCaseOutSchema(TestCaseCreateSchema, BaseSchema, UserBySchema):
    """测试用例输出"""

    model_config = ConfigDict(from_attributes=True)


class TestCaseQueryParam:
    """测试用例查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        requirement_id: int | None = Query(None, description="需求ID"),
        module_id: int | None = Query(None, description="所属模块ID"),
        ungrouped: bool | None = Query(None, description="仅未分组用例"),
        title: str | None = Query(None, description="标题"),
        code: str | None = Query(None, description="编码"),
        case_type: str | None = Query(None, description="用例类型"),
        case_status: str | None = Query(None, description="用例状态"),
        priority: str | None = Query(None, description="优先级"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.requirement_id = (QueueEnum.eq.value, requirement_id)
        if ungrouped:
            self.module_id = (QueueEnum.none.value, None)
        elif module_id is not None:
            self.module_id = (QueueEnum.eq.value, module_id)
        self.title = (QueueEnum.like.value, title)
        self.code = (QueueEnum.like.value, code)
        self.case_type = (QueueEnum.eq.value, case_type)
        self.case_status = (QueueEnum.eq.value, case_status)
        self.priority = (QueueEnum.eq.value, priority)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
