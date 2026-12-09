# @author: ntesterc

"""AI 编排常量 — 工具名、子智能体、快捷提示。"""

from __future__ import annotations

# ── 主智能体 ──
SUPERVISOR_AGENT_NAME = "API 测试编排"

# ── 子智能体类型 ──
SUBAGENT_CODE_ANALYZER = "code-analyzer"
SUBAGENT_API_TESTER = "api-tester"
SUBAGENT_TEST_GENERATOR = "test-generator"
SUBAGENT_REPORT_WRITER = "report-writer"

SUBAGENT_TYPES: tuple[str, ...] = (
    SUBAGENT_CODE_ANALYZER,
    SUBAGENT_API_TESTER,
    SUBAGENT_TEST_GENERATOR,
    SUBAGENT_REPORT_WRITER,
)

# ── 工具名
TOOL_CODEGRAPH_AFFECTED = "codegraph_affected"
TOOL_CODEGRAPH_EXPLORE = "codegraph_explore"
TOOL_CODEGRAPH_SEARCH = "codegraph_search"
TOOL_CODEGRAPH_CALLERS = "codegraph_callers"

TOOL_RUN_API_TESTS = "run_api_tests"
TOOL_RUN_SINGLE_TEST = "run_single_test"
TOOL_RUN_API_REQUEST = "run_api_request"
TOOL_VALIDATE_API_CONTRACT = "validate_api_contract"
TOOL_VALIDATE_JSON_SCHEMA = "validate_json_schema"
TOOL_GET_TEST_RESULTS = "get_api_test_results"

TOOL_PARSE_OPENAPI = "parse_openapi_spec"
TOOL_GENERATE_TEST_CASES = "generate_api_test_cases"
TOOL_GENERATE_PYTEST = "generate_pytest_script"

TOOL_GET_API_PROJECT = "get_api_project"
TOOL_DELEGATE_SUBAGENT = "delegate_api_subagent"

SUPERVISOR_INTERNAL_TOOLS: list[str] = [
    TOOL_GET_API_PROJECT,
    TOOL_DELEGATE_SUBAGENT,
]

SUBAGENT_TOOL_MAP: dict[str, list[str]] = {
    SUBAGENT_CODE_ANALYZER: [
        TOOL_CODEGRAPH_AFFECTED,
        TOOL_CODEGRAPH_EXPLORE,
        TOOL_CODEGRAPH_SEARCH,
        TOOL_CODEGRAPH_CALLERS,
        TOOL_GET_API_PROJECT,
    ],
    SUBAGENT_API_TESTER: [
        TOOL_RUN_API_TESTS,
        TOOL_RUN_SINGLE_TEST,
        TOOL_RUN_API_REQUEST,
        TOOL_VALIDATE_API_CONTRACT,
        TOOL_VALIDATE_JSON_SCHEMA,
        TOOL_GET_TEST_RESULTS,
        TOOL_GET_API_PROJECT,
    ],
    SUBAGENT_TEST_GENERATOR: [
        TOOL_PARSE_OPENAPI,
        TOOL_GENERATE_TEST_CASES,
        TOOL_GENERATE_PYTEST,
        TOOL_GET_API_PROJECT,
    ],
    SUBAGENT_REPORT_WRITER: [
        TOOL_GET_TEST_RESULTS,
        TOOL_GET_API_PROJECT,
    ],
}


QUICK_PROMPTS: list[dict[str, str]] = [
    {
        "id": "change-impact-analysis",
        "label": "变更影响分析 & 回归推荐",
        "prompt": "分析项目最近的代码变更，识别受影响的 API 接口，并推荐回归测试范围。",
        "scope": "none",
    },
    {
        "id": "generate-test-cases",
        "label": "自动生成测试用例",
        "prompt": "基于项目的 OpenAPI 规范生成 API 测试用例（覆盖正向、负向、边界场景）。若用户限定了测试范围则仅处理范围内接口。",
        "scope": "optional",
    },
    {
        "id": "api-functional-test",
        "label": "生成Pytest脚本",
        "prompt": "基于 OpenAPI 规范生成 pytest 脚本并执行接口功能测试。若用户限定了测试范围则仅处理范围内接口。",
        "scope": "optional",
    },
    {
        "id": "run-smoke",
        "label": "冒烟测试",
        "prompt": "运行冒烟测试，验证核心接口可用。",
        "scope": "optional",
    },
    {
        "id": "run-regression",
        "label": "全量回归测试",
        "prompt": "运行回归测试。",
        "scope": "optional",
    },
    {
        "id": "contract-test",
        "label": "契约测试",
        "prompt": "验证 API 是否符合 OpenAPI 规范。",
        "scope": "optional",
    },
    {
        "id": "single-endpoint-debug",
        "label": "单接口调试",
        "prompt": "对指定接口执行调试：发送请求并分析响应。",
        "scope": "optional",
    },
    {
        "id": "generate-report",
        "label": "生成测试报告",
        "prompt": "汇总最近的测试结果，生成结构化的测试报告。",
        "scope": "none",
    },
]
