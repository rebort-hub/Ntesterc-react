# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field

from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema


class UiAutoAiPromptRuleCreateSchema(BaseModel):
    rule_type: str = Field(..., description="variable | template")
    rule_key: str = Field(..., description="变量名或模板ID")
    title: str = Field(default="", description="标题")
    content: str = Field(default="", description="正文或说明")
    variables_json: list[str] | None = Field(default=None, description="模板变量")
    category: str | None = Field(default=None, description="分类")
    sort_order: int = Field(default=0, description="排序")
    is_builtin: bool = Field(default=False, description="是否内置")
    status: str = Field(default="0", description="0启用 1禁用")
    description: str | None = Field(default=None, description="备注")


class UiAutoAiPromptRuleUpdateSchema(UiAutoAiPromptRuleCreateSchema):
    ...


class UiAutoAiPromptRuleOutSchema(UiAutoAiPromptRuleCreateSchema, BaseSchema, UserBySchema):
    model_config = ConfigDict(from_attributes=True)


class UiAutoAiPromptRuleQueryParam:
    def __init__(
        self,
        rule_type: str | None = Query(None, description="variable | template"),
        status: str | None = Query("0", description="0启用 1禁用"),
        keyword: str | None = Query(None, description="关键字"),
    ) -> None:
        self.rule_type = rule_type
        self.status = status
        self.keyword = keyword or ""
