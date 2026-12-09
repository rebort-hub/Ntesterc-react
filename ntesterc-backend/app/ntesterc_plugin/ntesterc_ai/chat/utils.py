# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Any

from agno.agent import Agent
from agno.team import Team

from app.ntesterc_plugin.ntesterc_ai.agno.model_map import create_model


class AgnoFactory:
    """Agno 工厂类 - 统一管理 Agent、Team 创建逻辑"""

    AGENT_DESCRIPTION = "你是一个有用的AI助手，可以帮助用户回答问题和提供帮助。"
    AGENT_INSTRUCTIONS = ["保持回答简洁明了", "如果不确定，请说明"]
    AGENT_EXPECTED_OUTPUT = "中文回答"
    AGENT_TEMPERATURE = 0.7
    NUM_HISTORY_RUNS = 3

    def create_agent(
        self,
        user_id: str,
        dept_id: str,
        session_id: str,
        db: Any | None = None,
        *,
        provider: str,
        model: str,
        api_key: str,
        base_url: str | None = None,
    ) -> Team:
        """
        创建带 Agent 的 Team 实例，模型参数来自 UI aisaas_models 配置。
        """
        ntesterc_agent = Agent(
            id=user_id,
            name="ntesterc_agent",
            role="You are a helpful AI assistant",
            description=self.AGENT_DESCRIPTION,
            tools=[],
        )

        llm_model = create_model(
            provider=provider,
            model=model,
            api_key=api_key,
            base_url=base_url or None,
            temperature=self.AGENT_TEMPERATURE,
        )

        ntesterc_team = Team(
            id=dept_id,
            user_id=user_id,
            session_id=session_id,
            model=llm_model,
            members=[ntesterc_agent],
            instructions=self.AGENT_INSTRUCTIONS,
            expected_output=self.AGENT_EXPECTED_OUTPUT,
            add_datetime_to_context=True,
            add_history_to_context=True,
            markdown=True,
            num_history_runs=self.NUM_HISTORY_RUNS,
            input_schema=None,
            output_schema=None,
            parse_response=True,
            read_chat_history=True,
            db=db,
        )

        return ntesterc_team
