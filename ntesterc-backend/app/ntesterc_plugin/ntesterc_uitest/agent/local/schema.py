# -*- coding: utf-8 -*-
"""本地 Agent 请求模型（camelCase 别名，兼容 N-Tester Python Agent）。"""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class AgentPairTokenBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    project_id: int | None = Field(None, alias="projectId")
    ttl_seconds: int = Field(default=900, alias="ttlSeconds", ge=60, le=3600)


class AgentRegisterBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    pair_token: str = Field(..., min_length=8, alias="pairToken")
    name: str = Field(..., min_length=1, max_length=128)
    host_name: str = Field(default="", alias="hostName")
    os_name: str = Field(default="", alias="osName")
    browser_type: str = Field(default="chrome", alias="browserType")
    browser_version: str = Field(default="", alias="browserVersion")
    resolution: str = Field(default="1920x1080")
    cdp_url: str = Field(default="", alias="cdpUrl")
    agent_version: str = Field(default="1.0.0", alias="agentVersion")
    capabilities: dict[str, Any] = Field(default_factory=dict)


class AgentHeartbeatBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    status: Literal["running", "idle", "busy"] = "running"
    cdp_url: str = Field(default="", alias="cdpUrl")
    current_url: str = Field(default="", alias="currentUrl")
    browser_version: str = Field(default="", alias="browserVersion")
    resolution: str = Field(default="")
    metrics: dict[str, Any] = Field(default_factory=dict)


class AgentJobReportStepBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    step_name: str = Field(..., alias="stepName")
    log: str = ""
    status: int = Field(..., description="1=成功 0=失败 2=执行中")
    browser: int = 1
    before_img: str = Field(default="", alias="beforeImg")
    after_img: str = Field(default="", alias="afterImg")
    video: str = ""
    case_id: int | None = Field(None, alias="caseId")
    assert_result: list[dict[str, Any]] = Field(default_factory=list, alias="assertResult")


class AgentJobReportLogBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    message: str = Field(..., min_length=1)
    browser: int = 1


class AgentJobCompleteBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    success: bool = True
    message: str = ""
    video_url: str = Field(default="", alias="videoUrl")
    browser: int = 1
