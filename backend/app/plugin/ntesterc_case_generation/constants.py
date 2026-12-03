# @author: ntesterc

"""用例生成模块常量。"""

TEST_TYPE_OPTIONS: list[dict[str, str]] = [
    {"value": "web", "label": "Web UI (Playwright)", "framework": "playwright"},
    {"value": "api", "label": "API (pytest-requests)", "framework": "pytest-requests"},
    {"value": "mobile", "label": "移动端 (Appium)", "framework": "appium"},
    {"value": "harmonyos", "label": "鸿蒙 (ArkTS/Hypium)", "framework": "hypium"},
    {"value": "performance", "label": "性能 (Locust)", "framework": "locust"},
    {"value": "security", "label": "安全测试", "framework": "security"},
]

TEST_TYPE_LABELS = {item["value"]: item["label"] for item in TEST_TYPE_OPTIONS}

TASK_STATUS_PENDING = "pending"
TASK_STATUS_RUNNING = "running"
TASK_STATUS_SUCCEEDED = "succeeded"
TASK_STATUS_FAILED = "failed"

DRAFT_STATUS_PENDING = "pending"
DRAFT_STATUS_ADOPTED = "adopted"
DRAFT_STATUS_REJECTED = "rejected"

SOURCE_TYPE_TEXT = "text"
SOURCE_TYPE_FILE = "file"
SOURCE_TYPE_REQUIREMENT = "requirement"

ADOPT_TARGET_PROJECT = "project"
ADOPT_TARGET_UI_AUTO = "ui_auto"
ADOPT_TARGET_APP_AUTO = "app_auto"
ADOPT_TARGET_API_AUTO = "api_auto"

AUTOMATION_TEST_TYPES = frozenset({"web", "api", "mobile", "harmonyos"})

ADOPT_TARGET_OPTIONS: list[dict[str, str]] = [
    {"value": ADOPT_TARGET_PROJECT, "label": "项目测试用例"},
    {"value": ADOPT_TARGET_UI_AUTO, "label": "UI 自动化用例"},
    {"value": ADOPT_TARGET_APP_AUTO, "label": "APP 自动化用例"},
    {"value": ADOPT_TARGET_API_AUTO, "label": "API 自动化用例"},
]
