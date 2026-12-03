# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Any

from pydantic import BaseModel, Field


class UiAgentHeartbeatSchema(BaseModel):
    """Agent 心跳"""

    agent_version: str | None = Field(default=None, max_length=32, description="Agent 版本")
    host_name: str | None = Field(default=None, max_length=128, description="主机名")
    os_name: str | None = Field(default=None, max_length=64, description="操作系统")
    ip_address: str | None = Field(default=None, max_length=64, description="IP 地址")
    cdp_url: str | None = Field(default=None, max_length=1024, description="CDP 调试地址")
    current_url: str | None = Field(default=None, max_length=2048, description="当前页面 URL")
    viewport_width: int | None = Field(default=None, ge=0, description="视口宽度")
    viewport_height: int | None = Field(default=None, ge=0, description="视口高度")
    metrics: dict[str, Any] | None = Field(default=None, description="运行指标")


class UiAgentReportSchema(BaseModel):
    """Agent 回传任务结果"""

    job_id: int = Field(..., description="任务ID")
    job_status: str = Field(..., description="passed/failed")
    result_summary: str | None = Field(default=None, description="结果摘要JSON")
    logs: list[str] = Field(default_factory=list, description="执行日志行")


class UiAgentPollOutSchema(BaseModel):
    """Agent 拉取任务响应"""

    job: dict[str, Any] | None = Field(default=None, description="待执行任务")
    case: dict[str, Any] | None = Field(default=None, description="关联用例")
