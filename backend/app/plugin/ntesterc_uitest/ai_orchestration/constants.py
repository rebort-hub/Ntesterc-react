# @author: ntesterc

"""UI 自动化 AI 编排常量。"""

from __future__ import annotations

# ── 主智能体 ──
SUPERVISOR_AGENT_NAME = "UI 测试编排"

# ── 子智能体类型
SUBAGENT_UI_PLANNER = "ui-planner"
SUBAGENT_UI_GENERATOR = "ui-generator"
SUBAGENT_UI_HEALER = "ui-healer"
SUBAGENT_UI_EXECUTOR = "ui-executor"

SUBAGENT_TYPES: tuple[str, ...] = (
    SUBAGENT_UI_PLANNER,
    SUBAGENT_UI_GENERATOR,
    SUBAGENT_UI_HEALER,
    SUBAGENT_UI_EXECUTOR,
)

# ── 工具名 ──
TOOL_GET_UI_PROJECT = "get_ui_project"
TOOL_DELEGATE_SUBAGENT = "delegate_ui_subagent"
TOOL_SAVE_WORKSPACE_DRAFT = "save_ui_workspace_draft"
TOOL_IMPORT_UI_ELEMENTS = "import_ui_elements"
TOOL_GET_UI_FAILED_JOBS = "get_ui_failed_jobs"
TOOL_APPLY_REPAIR_PATCH = "apply_ui_repair_patch"
TOOL_RUN_UI_CASE_JOB = "run_ui_case_job"
TOOL_RUN_UI_PLAYWRIGHT_SPEC = "run_ui_playwright_spec"

WORKSPACE_TOOLS: list[str] = [
    TOOL_SAVE_WORKSPACE_DRAFT,
    TOOL_IMPORT_UI_ELEMENTS,
    TOOL_GET_UI_FAILED_JOBS,
    TOOL_APPLY_REPAIR_PATCH,
    TOOL_RUN_UI_CASE_JOB,
    TOOL_RUN_UI_PLAYWRIGHT_SPEC,
]

SUPERVISOR_INTERNAL_TOOLS: list[str] = [
    TOOL_GET_UI_PROJECT,
    TOOL_DELEGATE_SUBAGENT,
    *WORKSPACE_TOOLS,
]

SUBAGENT_TOOL_MAP: dict[str, list[str]] = {
    SUBAGENT_UI_PLANNER: [TOOL_GET_UI_PROJECT, TOOL_SAVE_WORKSPACE_DRAFT, TOOL_IMPORT_UI_ELEMENTS],
    SUBAGENT_UI_GENERATOR: [
        TOOL_GET_UI_PROJECT,
        TOOL_SAVE_WORKSPACE_DRAFT,
        TOOL_IMPORT_UI_ELEMENTS,
        TOOL_RUN_UI_PLAYWRIGHT_SPEC,
    ],
    SUBAGENT_UI_HEALER: [
        TOOL_GET_UI_PROJECT,
        TOOL_GET_UI_FAILED_JOBS,
        TOOL_APPLY_REPAIR_PATCH,
        TOOL_SAVE_WORKSPACE_DRAFT,
    ],
    SUBAGENT_UI_EXECUTOR: [
        TOOL_GET_UI_PROJECT,
        TOOL_RUN_UI_CASE_JOB,
        TOOL_RUN_UI_PLAYWRIGHT_SPEC,
        TOOL_GET_UI_FAILED_JOBS,
    ],
}


MCP_BROWSER_CATEGORY = "浏览器自动化"


RECOMMENDED_MCP_NAMES: tuple[str, ...] = ("playwright-test",)


DEFAULT_ACTIVE_SKILLS: list[str] = ["playwright-skill"]


SUBAGENT_DEFAULT_MCP_NAMES: dict[str, list[str]] = {
    SUBAGENT_UI_PLANNER: list(RECOMMENDED_MCP_NAMES),
    SUBAGENT_UI_GENERATOR: list(RECOMMENDED_MCP_NAMES),
    SUBAGENT_UI_HEALER: list(RECOMMENDED_MCP_NAMES),
    SUBAGENT_UI_EXECUTOR: [],
}

QUICK_PROMPTS: list[dict[str, str]] = [
    {
        "id": "explore-page",
        "label": "AI 探索页面",
        "prompt": (
            "请探索当前 UI 项目的目标网站，分析页面结构并输出测试计划（Markdown）。"
            "优先使用 playwright-skill 打开页面并 describePageForAI 获取元素列表，"
            "不要猜测选择器。"
        ),
        "scope": "none",
    },
    {
        "id": "generate-login-test",
        "label": "生成登录测试",
        "prompt": (
            "为当前项目生成 Playwright 登录流程测试脚本。"
            "使用稳定定位（getByRole/getByText/data-testid），"
            "账号密码从环境变量读取，输出完整可运行 spec。"
        ),
        "scope": "none",
    },
    {
        "id": "generate-search-test",
        "label": "生成查询测试",
        "prompt": (
            "为当前项目的列表/查询页面生成 Playwright 查询测试脚本，"
            "覆盖输入关键字、点击查询、校验结果列表。"
        ),
        "scope": "none",
    },
    {
        "id": "generate-crud-test",
        "label": "生成 CRUD 测试",
        "prompt": (
            "为当前项目生成新增/编辑/删除的 Playwright 测试脚本，"
            "覆盖弹窗表单、提交成功提示与列表刷新。"
        ),
        "scope": "none",
    },
    {
        "id": "generate-flow-case",
        "label": "生成编排用例",
        "prompt": (
            "根据测试计划生成平台可执行的 UI 编排用例（flow_data JSON），"
            "步骤需可导入用例管理。"
        ),
        "scope": "none",
    },
    {
        "id": "heal-failed-test",
        "label": "修复失败用例",
        "prompt": (
            "分析最近失败的 UI 测试，诊断选择器或断言问题，"
            "输出修复后的脚本或编排步骤。"
        ),
        "scope": "none",
    },
]
