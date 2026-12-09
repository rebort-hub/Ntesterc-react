# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoTestCaseCreateSchema(BaseModel):
    """创建接口用例"""

    project_id: int = Field(..., description="项目ID")
    folder_id: int | None = Field(default=None, description="目录ID")
    request_id: int | None = Field(default=None, description="关联接口ID")
    name: str = Field(..., max_length=256, description="用例名称")
    code: str | None = Field(default=None, max_length=64, description="用例编码")
    api_path: str = Field(default="/", max_length=512, description="接口路径")
    method: str = Field(default="GET", max_length=16, description="HTTP方法")
    priority: str = Field(default="P2", max_length=16, description="优先级")
    case_status: str = Field(default="draft", max_length=32, description="用例状态")
    owner: str | None = Field(default=None, max_length=64, description="负责人")
    tags: list[str] | None = Field(default=None, description="标签")
    remark: str | None = Field(default=None, description="备注")
    case_config: dict[str, Any] | None = Field(default=None, description="用例扩展配置JSON")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @model_validator(mode="before")
    @classmethod
    def _normalize_payload(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        if data.get("http_request_id") is not None and data.get("request_id") is None:
            data["request_id"] = data.pop("http_request_id")
        if data.get("status") is not None and data.get("case_status") is None:
            data["case_status"] = data.pop("status")
        if data.get("description") is not None and data.get("remark") is None:
            data["remark"] = data.pop("description")
        return data

    @field_validator("name")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v

    @field_validator("method")
    @classmethod
    def _normalize_method(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("code")
    @classmethod
    def _strip_code(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        return v or None


class ApiAutoTestCaseUpdateSchema(ApiAutoTestCaseCreateSchema):
    """更新接口用例"""


class ApiAutoTestCaseRunSchema(BaseModel):
    """执行接口用例"""

    environment_id: int | None = Field(default=None, description="环境ID")
    extra_vars: dict[str, Any] | None = Field(default=None, description="额外变量")


class ApiAutoTestCaseOutSchema(ApiAutoTestCaseCreateSchema, BaseSchema, UserBySchema):
    """接口用例输出"""

    code: str = Field(..., max_length=64, description="用例编码")
    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="wrap")
    @classmethod
    def _frontend_aliases(cls, value: Any, handler) -> Any:
        data = handler(value)
        if not isinstance(data, dict):
            return data
        if data.get("request_id") is not None:
            data["http_request_id"] = data["request_id"]
        if data.get("case_status") is not None:
            data["status"] = data["case_status"]
        if data.get("remark") is not None:
            data["description"] = data["remark"]
        if data.get("updated_time") is not None:
            data["updated_at"] = data["updated_time"]
        return data


class ApiAutoTestCaseQueryParam:
    """接口用例查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        folder_id: int | None = Query(None, description="目录ID"),
        request_id: int | None = Query(None, description="关联接口ID"),
        name: str | None = Query(None, description="用例名称"),
        code: str | None = Query(None, description="用例编码"),
        method: str | None = Query(None, description="HTTP方法"),
        priority: str | None = Query(None, description="优先级"),
        case_status: str | None = Query(None, description="用例状态"),
        owner: str | None = Query(None, description="负责人"),
        status: str | None = Query(None, description="是否启用"),
        keyword: str | None = Query(None, description="关键字"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.folder_id = (QueueEnum.eq.value, folder_id)
        self.request_id = (QueueEnum.eq.value, request_id)
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        self.method = (QueueEnum.eq.value, method)
        self.priority = (QueueEnum.eq.value, priority)
        self.case_status = (QueueEnum.eq.value, case_status)
        self.owner = (QueueEnum.like.value, owner)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if keyword:
            self.name = (QueueEnum.like.value, keyword)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))


class ApiAutoTestCasePagedQueryParam(ApiAutoTestCaseQueryParam):
    """接口用例分页查询（含子目录）"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        folder_id: int | None = Query(None, description="目录ID"),
        request_id: int | None = Query(None, description="关联接口ID"),
        name: str | None = Query(None, description="用例名称"),
        code: str | None = Query(None, description="用例编码"),
        method: str | None = Query(None, description="HTTP方法"),
        priority: str | None = Query(None, description="优先级"),
        case_status: str | None = Query(None, description="用例状态"),
        owner: str | None = Query(None, description="负责人"),
        status: str | None = Query(None, description="是否启用"),
        keyword: str | None = Query(None, description="关键字"),
        include_subtree: bool = Query(False, description="是否包含子目录"),
        page: int = Query(1, ge=1, description="页码"),
        page_size: int = Query(20, ge=1, le=200, description="每页条数"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        super().__init__(
            project_id=project_id,
            folder_id=folder_id,
            request_id=request_id,
            name=name,
            code=code,
            method=method,
            priority=priority,
            case_status=case_status,
            owner=owner,
            status=status,
            keyword=keyword,
            created_time=created_time,
        )
        self.include_subtree = include_subtree
        self.page = page
        self.page_size = page_size
