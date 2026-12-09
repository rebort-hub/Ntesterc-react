# @author: ntesterc

from datetime import datetime
from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class UiRecorderSessionCreateSchema(BaseModel):
    """创建录制会话"""

    project_id: int = Field(..., description="项目ID")
    ttl_minutes: int = Field(default=60, ge=5, le=24 * 60, description="会话有效期分钟")
    label: str | None = Field(default=None, max_length=255, description="会话标签")
    recorder_type: str = Field(default="browser", description="录制类型: visual|browser|desktop")
    capture_source: str = Field(
        default="chrome_extension",
        description="采集来源: chrome_extension|playwright_codegen|server_embed",
    )
    start_url: str | None = Field(default=None, max_length=4000, description="起始 URL")
    target_meta: dict[str, Any] | None = Field(default=None, description="扩展上下文(对象/应用路径等)")


class UiRecorderEmbedStartSchema(BaseModel):
    """启动服务端/Agent 嵌入式录制"""

    url: str | None = Field(default=None, max_length=4000, description="起始 URL")
    agent_id: int | None = Field(default=None, description="本地 Agent ID")
    browser_remote_id: int | None = Field(default=None, description="远程浏览器 ID")
    cdp_url: str | None = Field(default=None, max_length=1024, description="直接指定 CDP 地址")
    headless: bool = Field(default=False, description="无头模式（仅服务端直连）")


class UiRecorderEmbedStopSchema(BaseModel):
    """停止嵌入式录制"""

    agent_id: int | None = Field(default=None, description="Agent ID（Agent 模式时必填）")


class UiRecorderEmbedBrowserSchema(BaseModel):
    """嵌入式浏览器导航与标签控制"""

    action: str = Field(
        default="state",
        description="state|back|forward|reload|navigate|switch_tab|close_tab",
    )
    url: str | None = Field(default=None, max_length=4000, description="navigate 时目标地址")
    index: int | None = Field(default=None, ge=0, description="switch_tab / close_tab 时标签索引")


class UiRecorderEmbedPointerSchema(BaseModel):
    """实时画面坐标反控（点击录制 / 拾取定位器）"""

    action: str = Field(default="click", description="click|pick")
    x: float = Field(..., ge=0, description="视口 X 坐标")
    y: float = Field(..., ge=0, description="视口 Y 坐标")
    viewport_width: float | None = Field(default=None, ge=1, description="画面映射视口宽")
    viewport_height: float | None = Field(default=None, ge=1, description="画面映射视口高")


class UiRecorderStepUpdateSchema(BaseModel):
    """更新单条录制步骤"""

    action: str | None = Field(default=None, max_length=32, description="动作类型")
    selector: dict[str, Any] | None = Field(default=None, description="定位器")
    value: str | None = Field(default=None, description="输入值等")


class UiRecorderSessionOutSchema(BaseSchema, UserBySchema):
    """录制会话输出"""

    project_id: int = Field(..., description="项目ID")
    session_key: str = Field(..., description="会话Key")
    recorder_token: str = Field(..., description="推送令牌")
    session_status: str = Field(..., description="状态")
    expires_at: datetime | None = Field(default=None, description="过期时间")
    step_count: int = Field(default=0, description="步骤数")
    model_config = ConfigDict(from_attributes=True)


class UiRecorderStepPushSchema(BaseModel):
    """插件推送单条步骤"""

    step_order: int = Field(default=0, ge=0, description="步骤序号")
    action: str = Field(default="click", description="操作类型")
    selector: dict[str, Any] | None = Field(default=None, description="定位器")
    value: str | None = Field(default=None, description="输入值")
    page_url: str | None = Field(default=None, max_length=4000, description="页面URL")
    screenshot_url: str | None = Field(default=None, max_length=1024, description="截图URL")
    recorded_at: datetime | None = Field(default=None, description="录制时间")
    meta: dict[str, Any] | None = Field(default=None, description="扩展元数据")

    @field_validator("action")
    @classmethod
    def _normalize_action(cls, v: str) -> str:
        return (v or "click").strip().lower()


class UiRecorderStepBatchPushSchema(BaseModel):
    """批量推送步骤"""

    steps: list[UiRecorderStepPushSchema] = Field(default_factory=list, description="步骤列表")


class UiRecorderImportScriptSchema(BaseModel):
    """导入 Playwright codegen 脚本到录制会话"""

    script: str = Field(..., description="Playwright codegen 输出脚本")
    replace_existing: bool = Field(default=False, description="是否替换会话内已有步骤")


class UiRecorderParseScriptSchema(BaseModel):
    """预览解析 codegen 脚本（不入库）"""

    script: str = Field(..., description="Playwright codegen 输出脚本")


class UiRecorderImportSchema(BaseModel):
    """将录制步骤导入为用例"""

    step_ids: list[int] = Field(default_factory=list, description="步骤ID列表")
    import_all: bool = Field(default=False, description="导入全部未处理步骤")
    case_name: str | None = Field(default=None, max_length=128, description="用例名称")
    case_code: str | None = Field(default=None, max_length=64, description="用例编码")
    base_url: str | None = Field(default=None, max_length=1024, description="基础URL")


class UiRecorderDebugStartSchema(BaseModel):
    """启动录制会话步骤调试（打开/复用浏览器）"""

    url: str | None = Field(default=None, max_length=4000, description="起始 URL，默认取首步或会话配置")


class UiRecorderDebugExecuteSchema(BaseModel):
    """执行单条录制步骤（调试回放）"""

    step_id: int = Field(..., ge=1, description="步骤 ID")


class UiRecorderDebugAgentResultSchema(BaseModel):
    """Agent 回传单步调试结果"""

    request_id: str = Field(..., max_length=64, description="请求 ID")
    result: dict[str, Any] = Field(default_factory=dict, description="执行结果")


class UiRecorderSessionQueryParam:
    """录制会话查询"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        session_status: str | None = Query(None, description="会话状态"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.session_status = (QueueEnum.eq.value, session_status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
