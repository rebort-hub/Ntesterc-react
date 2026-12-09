# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class TestCaseModuleCreateSchema(BaseModel):
    """创建测试用例模块"""

    project_id: int = Field(..., description="项目ID")
    parent_id: int | None = Field(default=None, description="父模块ID")
    name: str = Field(..., description="模块名称")
    sort_order: int = Field(default=0, description="排序")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name", check_fields=False)
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("模块名称不能为空")
        return v


class TestCaseModuleUpdateSchema(TestCaseModuleCreateSchema):
    """更新测试用例模块"""


class TestCaseModuleOutSchema(TestCaseModuleCreateSchema, BaseSchema, UserBySchema):
    """测试用例模块输出"""

    model_config = ConfigDict(from_attributes=True)
    case_count: int = Field(default=0, description="关联用例数")


class TestCaseModuleTreeNodeSchema(BaseModel):
    """测试用例模块树节点"""

    id: int
    project_id: int
    parent_id: int | None = None
    name: str
    sort_order: int = 0
    case_count: int = 0
    children: list["TestCaseModuleTreeNodeSchema"] = Field(default_factory=list)


class TestCaseModuleTreeSummarySchema(BaseModel):
    """测试用例模块树摘要"""

    tree: list[TestCaseModuleTreeNodeSchema] = Field(default_factory=list)
    total_cases: int = Field(default=0, description="项目用例总数")
    ungrouped_cases: int = Field(default=0, description="未分组用例数")


class TestCaseModuleQueryParam:
    """测试用例模块查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        parent_id: int | None = Query(None, description="父模块ID"),
        name: str | None = Query(None, description="模块名称"),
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
