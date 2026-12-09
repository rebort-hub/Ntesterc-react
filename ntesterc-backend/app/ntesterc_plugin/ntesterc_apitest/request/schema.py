# @author: ntesterc

import json
from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoRequestCreateSchema(BaseModel):
    """创建接口定义"""

    project_id: int = Field(..., description="项目ID")
    folder_id: int | None = Field(default=None, description="目录ID")
    name: str = Field(..., max_length=256, description="接口名称")
    code: str | None = Field(default=None, max_length=64, description="接口编码")
    protocol: str = Field(default="http", description="协议类型")
    method: str = Field(default="GET", description="HTTP方法")
    path: str = Field(default="", max_length=512, description="请求路径")
    base_url_override: str | None = Field(default=None, max_length=512, description="自定义基础地址")
    headers: list[dict[str, Any]] | None = Field(default=None, description="请求头")
    query_params: list[dict[str, Any]] | None = Field(default=None, description="Query参数")
    body_type: str = Field(default="none", description="请求体类型")
    body_content: str | None = Field(default=None, description="请求体内容")
    extracts: list[dict[str, Any]] | None = Field(default=None, description="变量提取")
    asserts: list[dict[str, Any]] | None = Field(default=None, description="断言规则")
    extra_config: dict[str, Any] | None = Field(default=None, description="协议扩展配置")
    pre_script: str | None = Field(default=None, description="前置脚本")
    post_script: str | None = Field(default=None, description="后置脚本")
    timeout_sec: int = Field(default=30, ge=1, le=600, description="超时秒数")
    follow_redirects: bool = Field(default=True, description="是否跟随重定向")
    request_status: str = Field(default="draft", description="状态: draft/in_review/active/deprecated")
    priority: str = Field(default="P2", description="优先级")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @model_validator(mode="before")
    @classmethod
    def _normalize_payload(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        if data.get("url_path") is not None and data.get("path") in (None, ""):
            data["path"] = data.pop("url_path")
        if data.get("query") is not None and data.get("query_params") is None:
            data["query_params"] = data.pop("query")
        if data.get("body_json") is not None and not data.get("body_content"):
            body_json = data.pop("body_json")
            data["body_content"] = (
                json.dumps(body_json, ensure_ascii=False)
                if not isinstance(body_json, str)
                else body_json
            )
        if data.get("body_text") and not data.get("body_content"):
            data["body_content"] = data.pop("body_text")
        if data.get("protocol") is not None:
            data["protocol"] = str(data["protocol"]).lower()
        return data

    @field_validator("name")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v

    @field_validator("code")
    @classmethod
    def _strip_code(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        return v or None

    @field_validator("method")
    @classmethod
    def _normalize_method(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("protocol")
    @classmethod
    def _normalize_protocol(cls, v: str) -> str:
        return v.strip().lower() or "http"


class ApiAutoRequestUpdateSchema(ApiAutoRequestCreateSchema):
    """更新HTTP接口定义"""


class ApiAutoRequestOutSchema(ApiAutoRequestCreateSchema, BaseSchema, UserBySchema):
    """接口定义输出"""

    code: str = Field(..., max_length=64, description="接口编码")
    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="wrap")
    @classmethod
    def _frontend_aliases(cls, value: Any, handler) -> Any:
        if hasattr(value, "__dict__") and not isinstance(value, dict):
            data = handler(value)
        elif isinstance(value, dict):
            data = handler(value)
        else:
            return handler(value)
        if not isinstance(data, dict):
            return data
        data["url_path"] = data.get("path") or ""
        data["query"] = data.get("query_params") or []
        body_content = data.get("body_content")
        body_type = (data.get("body_type") or "none").lower()
        if body_content and body_type in ("json", "graphql", "urlencoded", "form_data"):
            try:
                data["body_json"] = json.loads(body_content)
            except json.JSONDecodeError:
                data["body_json"] = body_content
        else:
            data["body_json"] = None
        data["body_text"] = body_content if body_type not in ("json", "graphql") else None
        return data


class ApiAutoRequestQueryParam:
    """HTTP接口定义查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        folder_id: int | None = Query(None, description="目录ID"),
        name: str | None = Query(None, description="接口名称"),
        code: str | None = Query(None, description="接口编码"),
        method: str | None = Query(None, description="HTTP方法"),
        request_status: str | None = Query(None, description="接口状态"),
        priority: str | None = Query(None, description="优先级"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.folder_id = (QueueEnum.eq.value, folder_id)
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        self.method = (QueueEnum.eq.value, method)
        self.request_status = (QueueEnum.eq.value, request_status)
        self.priority = (QueueEnum.eq.value, priority)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))


class ApiAutoRequestRunSchema(BaseModel):
    """执行HTTP接口"""

    environment_id: int | None = Field(default=None, description="环境ID")
    extra_vars: dict[str, Any] | None = Field(default=None, description="额外变量")
    save_snapshot: bool = Field(default=False, description="是否保存版本快照")
    snapshot_tag: str | None = Field(default=None, description="快照标签")
    auth_profile_id: int | None = Field(default=None, description="鉴权配置ID")


class ApiAutoRequestVersionOutSchema(BaseSchema, UserBySchema):
    """接口版本输出"""

    request_id: int = Field(..., description="接口ID")
    version_tag: str | None = Field(default=None, description="版本标签")
    snapshot: dict[str, Any] = Field(..., description="接口快照")
    model_config = ConfigDict(from_attributes=True)


class ApiAutoRequestVersionTagSchema(BaseModel):
    """接口版本标签"""

    tag: str = Field(..., max_length=64, description="版本标签")

    @field_validator("tag")
    @classmethod
    def _strip_tag(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("标签不能为空")
        return v
