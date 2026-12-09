# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class CaseGenerationBootstrapSchema(BaseModel):
    test_types: list[dict[str, str]]
    adopt_targets: list[dict[str, str]] = []
    max_upload_mb: int = 20
    supported_extensions: list[str]
    ai_model_ready: bool = False
    default_ai_model: str | None = None
    knowledge_datasets: list[dict[str, Any]] = []


class CaseGenerationUploadOutSchema(BaseModel):
    file_name: str
    file_path: str
    text_preview: str
    char_count: int


class CaseGenerationTaskCreateSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    title: str = Field(..., max_length=256, description="任务标题")
    test_type: str = Field(default="web", description="测试类型")
    source_type: str = Field(default="text", description="来源: text|file|requirement")
    source_text: str | None = Field(default=None, description="需求文本")
    source_file_path: str | None = Field(default=None, description="已上传文件路径")
    source_file_name: str | None = Field(default=None, description="源文件名")
    requirement_id: int | None = Field(default=None, description="关联需求ID")
    module_id: int | None = Field(default=None, description="采纳默认模块")
    knowledge_dataset_ids: list[str] | None = Field(default=None, description="知识库数据集ID")

    @field_validator("title")
    @classmethod
    def _strip_title(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("任务标题不能为空")
        return v


class CaseGenerationTaskOutSchema(CaseGenerationTaskCreateSchema, BaseSchema, UserBySchema):
    task_status: str
    error_message: str | None = None
    ai_model: str | None = None
    case_count: int = 0
    adopted_count: int = 0

    model_config = ConfigDict(from_attributes=True)


class CaseGenerationDraftOutSchema(BaseSchema, UserBySchema):
    task_id: int
    project_id: int
    title: str
    code_suggestion: str | None = None
    priority: str
    category: str
    test_type: str
    preconditions: list | None = None
    steps: list | None = None
    expected_result: str | None = None
    tags: list | None = None
    content: dict[str, Any] | None = None
    draft_status: str
    adopted_case_id: int | None = None
    adopted_target: str | None = None
    adopted_ref_id: int | None = None

    model_config = ConfigDict(from_attributes=True)


class CaseGenerationAdoptSchema(BaseModel):
    draft_ids: list[int] = Field(..., min_length=1, description="草稿ID列表")
    module_id: int | None = Field(default=None, description="覆盖采纳模块")
    adopt_target: str = Field(default="project", description="采纳目标: project|ui_auto|api_auto")


class CaseGenerationRejectSchema(BaseModel):
    draft_ids: list[int] = Field(..., min_length=1, description="草稿ID列表")


class CaseGenerationTaskQueryParam:
    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        test_type: str | None = Query(None, description="测试类型"),
        task_status: str | None = Query(None, description="任务状态"),
        title: str | None = Query(None, description="标题"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.test_type = (QueueEnum.eq.value, test_type)
        self.task_status = (QueueEnum.eq.value, task_status)
        self.title = (QueueEnum.like.value, title)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))


class CaseGenerationDraftQueryParam:
    def __init__(
        self,
        task_id: int | None = Query(None, description="任务ID"),
        project_id: int | None = Query(None, description="项目ID"),
        draft_status: str | None = Query(None, description="草稿状态"),
    ) -> None:
        self.task_id = (QueueEnum.eq.value, task_id)
        self.project_id = (QueueEnum.eq.value, project_id)
        self.draft_status = (QueueEnum.eq.value, draft_status)
