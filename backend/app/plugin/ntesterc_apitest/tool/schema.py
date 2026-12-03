# @author: ntesterc

from typing import Any

from pydantic import BaseModel, Field, model_validator


class ApiAutoToolJsonPathSchema(BaseModel):
    """JSONPath 试算"""

    payload: Any = Field(..., description="JSON 数据")
    json_path: str = Field(..., description="JSONPath 表达式")


class ApiAutoToolHttpPreviewSchema(BaseModel):
    """HTTP 预览请求"""

    method: str = Field(default="GET", description="HTTP 方法")
    url: str = Field(..., description="请求地址")
    headers: list[dict[str, str]] | None = Field(default=None, description="请求头")
    query: list[dict[str, str]] | None = Field(default=None, description="Query 参数")
    body_text: str | None = Field(default=None, description="请求体文本")
    body_type: str = Field(default="json", description="请求体类型")
    verify_ssl: bool = Field(default=True, description="是否校验 SSL")
    timeout_sec: int = Field(default=30, ge=1, le=600, description="超时秒数")
    auth_type: str | None = Field(default=None, description="鉴权类型")
    auth_config: dict[str, Any] | None = Field(default=None, description="鉴权配置")


class ApiAutoToolProtocolPreviewSchema(BaseModel):
    """多协议预览请求（Dubbo / TCP / WebSocket / SQL）"""

    protocol: str = Field(default="http", description="协议类型")
    method: str = Field(default="GET", description="HTTP 方法")
    url: str = Field(default="", description="地址或路径")
    body_text: str | None = Field(default=None, description="请求体")
    body_type: str = Field(default="json", description="请求体类型")
    headers: list[dict[str, str]] | None = Field(default=None, description="请求头")
    query: list[dict[str, str]] | None = Field(default=None, description="Query 参数")
    extra_config: dict[str, Any] | None = Field(default=None, description="协议扩展配置")
    verify_ssl: bool = Field(default=True, description="是否校验 SSL")
    timeout_sec: int = Field(default=30, ge=1, le=600, description="超时秒数")


class ApiAutoToolImportOpenApiSchema(BaseModel):
    """OpenAPI 导入"""

    project_id: int = Field(..., description="项目ID")
    spec: dict[str, Any] | None = Field(default=None, description="OpenAPI 规范对象")
    spec_text: str | None = Field(default=None, description="OpenAPI YAML/JSON 原文")
    folder_id: int | None = Field(default=None, description="目标父目录ID（标签目录在其下创建）")
    environment_name: str | None = Field(default=None, description="环境名称")
    organize_by_tags: bool = Field(default=True, description="是否按 tags 自动创建目录树")

    @model_validator(mode="after")
    def _require_spec(self) -> "ApiAutoToolImportOpenApiSchema":
        if self.spec is None and not (self.spec_text and self.spec_text.strip()):
            raise ValueError("spec 或 spec_text 至少提供一个")
        return self


class ApiAutoToolImportPostmanSchema(BaseModel):
    """Postman 导入"""

    project_id: int = Field(..., description="项目ID")
    collection: dict[str, Any] = Field(..., description="Postman Collection")
    folder_id: int | None = Field(default=None, description="目标父目录ID")
    organize_by_folders: bool = Field(default=True, description="是否按 Postman 目录创建文件夹")


class ApiAutoToolImportSwaggerUrlSchema(BaseModel):
    """Swagger URL 导入"""

    project_id: int = Field(..., description="项目ID")
    url: str = Field(..., description="Swagger/OpenAPI 文档地址")
    folder_id: int | None = Field(default=None, description="目标父目录ID")
    environment_name: str | None = Field(default=None, description="环境名称")
    bearer_token: str | None = Field(default=None, description="拉取文档时的 Bearer Token")
    organize_by_tags: bool = Field(default=True, description="是否按 tags 自动创建目录树")


class ApiAutoToolImportGenericSchema(BaseModel):
    """通用 JSON 导入"""

    project_id: int = Field(..., description="项目ID")
    payload: dict[str, Any] | None = Field(default=None, description="导入 JSON 数据")
    document: dict[str, Any] | None = Field(default=None, description="导入数据（payload 别名）")
    folder_id: int | None = Field(default=None, description="目标父目录ID")
    source: str | None = Field(default=None, description="来源平台标识")
    format: str | None = Field(default=None, description="来源格式（前端 format 字段）")
    organize_by_tags: bool = Field(default=True, description="是否按 tags 自动创建目录树")

    @model_validator(mode="before")
    @classmethod
    def _normalize_generic_payload(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        if not data.get("payload") and data.get("document"):
            data = {**data, "payload": data["document"]}
        if not data.get("source") and data.get("format"):
            data = {**data, "source": data["format"]}
        return data


class ApiAutoToolImportCurlSchema(BaseModel):
    """Curl 命令导入"""

    project_id: int = Field(..., description="项目ID")
    curl_text: str = Field(..., description="curl 命令文本")
    folder_id: int | None = Field(default=None, description="目标目录ID")


class ApiAutoToolImportHarSchema(BaseModel):
    """HAR 导入"""

    project_id: int = Field(..., description="项目ID")
    har: dict[str, Any] = Field(..., description="HAR JSON")
    folder_id: int | None = Field(default=None, description="目标目录ID")


class ApiAutoToolImportHttpLogSchema(BaseModel):
    """HTTP 日志导入（Soso 日志格式 / Nginx 访问日志）"""

    project_id: int = Field(..., description="项目ID")
    payload: Any = Field(..., description="JSON 数组或日志文本")
    folder_id: int | None = Field(default=None, description="目标目录ID")


class ApiAutoToolImportDubboLogSchema(BaseModel):
    """Dubbo 日志导入"""

    project_id: int = Field(..., description="项目ID")
    payload: list[dict[str, Any]] = Field(..., description="Dubbo 日志 JSON 数组")
    folder_id: int | None = Field(default=None, description="目标目录ID")
