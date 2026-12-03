# @author: ntesterc

from pydantic import BaseModel, Field, field_validator


class ApiAutoExportProjectQuerySchema(BaseModel):
    """项目导出查询"""

    project_id: int = Field(..., description="项目ID")
    export_format: str = Field(
        ...,
        alias="format",
        description="导出格式: openapi | markdown | project_json",
    )
    base_url: str | None = Field(default="https://example.com", description="OpenAPI servers 基础地址")

    @field_validator("export_format")
    @classmethod
    def _normalize_format(cls, v: str) -> str:
        fmt = (v or "").strip().lower()
        allowed = {"openapi", "markdown", "project_json"}
        if fmt not in allowed:
            raise ValueError(f"不支持的导出格式，可选: {', '.join(sorted(allowed))}")
        return fmt
