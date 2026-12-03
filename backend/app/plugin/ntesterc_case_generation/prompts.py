# @author: ntesterc



from __future__ import annotations

SYSTEM_MANUAL = """You are an expert QA engineer and test architect.
Generate comprehensive manual/functional test cases from requirements.

Rules:
1. Cover positive, negative, boundary, security, and edge cases.
2. Each case needs clear steps and expected results.
3. Priority: P0 (critical), P1 (high), P2 (medium), P3 (low).
4. Write test data explicitly in steps.
5. Write ALL content in Simplified Chinese.
6. Respond with valid JSON only — a JSON array, no markdown fences."""

SYSTEM_AUTOMATION = """You are an expert test automation engineer.
Generate executable automation test cases that can run on the target platform without manual rework.

Rules:
1. Each case MUST include an `automation_steps` array with machine-executable actions.
2. Use realistic selectors/locators inferred from the requirement (prefer id, data-testid, role+name, css).
3. Cover positive, negative, boundary cases; include waits/assertions where needed.
4. Priority: P0–P3. Write names/descriptions in Simplified Chinese.
5. Also include human-readable `steps` summaries derived from automation_steps.
6. Respond with valid JSON only — a JSON array, no markdown fences."""

PROMPT_MANUAL = """Generate functional test cases for the following requirement.

## Requirement Summary
- Title: {title}
- Test Type: {test_type_label}
- Framework Hint: {framework_hint}

## Requirement Content
{requirement_content}

## Output Format
Return a JSON array. Each item:
{{
  "title": "用例标题（中文）",
  "description": "验证内容（中文）",
  "priority": "P0|P1|P2|P3",
  "category": "positive|negative|boundary|security|performance|usability",
  "preconditions": ["前置条件"],
  "steps": [
    {{
      "step_number": 1,
      "action": "操作描述",
      "expected_result": "预期结果",
      "test_data": "测试数据"
    }}
  ],
  "tags": ["标签"],
  "expected_result": "整体预期（可选）"
}}

Generate at least 6 test cases. All text in Simplified Chinese."""

PROMPT_WEB = """Generate **Playwright UI automation** test cases for the following requirement.

## Requirement Summary
- Title: {title}
- Platform: Web UI (Playwright)
- Framework: {framework_hint}

## Requirement Content
{requirement_content}

## automation_steps actions (use only these)
- goto: open URL (`url` field required)
- click, dblclick, hover, fill, select, press, check, uncheck, wait, reload, close
- assert_text: verify text on element (`selector` + `value`)

## selector format
{{"by": "css|id|text|role|label|testid", "selector": "...", "role": "button", "name": "登录"}}

## Output Format
Return a JSON array. Each item:
{{
  "title": "用例标题",
  "description": "验证内容",
  "priority": "P0|P1|P2|P3",
  "category": "positive|negative|boundary|security",
  "preconditions": ["前置条件"],
  "base_url": "https://example.com",
  "automation_steps": [
    {{
      "action": "goto",
      "url": "https://example.com/login",
      "name": "打开登录页"
    }},
    {{
      "action": "fill",
      "selector": {{"by": "css", "selector": "#username"}},
      "value": "admin",
      "name": "输入用户名"
    }},
    {{
      "action": "click",
      "selector": {{"by": "text", "selector": "登录"}},
      "name": "点击登录"
    }},
    {{
      "action": "assert_text",
      "selector": {{"by": "css", "selector": ".welcome"}},
      "value": "欢迎",
      "name": "断言欢迎文案"
    }}
  ],
  "steps": [
    {{"step_number": 1, "action": "打开登录页", "expected_result": "页面加载成功", "test_data": ""}}
  ],
  "tags": ["登录"],
  "expected_result": "登录成功进入首页"
}}

Each case needs at least 4 automation_steps. Infer selectors from requirement. All text in Simplified Chinese."""

PROMPT_API = """Generate **API HTTP automation** test cases for the following requirement.

## Requirement Summary
- Title: {title}
- Platform: REST API (pytest-requests)
- Framework: {framework_hint}

## Requirement Content
{requirement_content}

## Output Format
Return a JSON array. Each item represents one API call:
{{
  "title": "用例标题",
  "description": "验证内容",
  "priority": "P0|P1|P2|P3",
  "category": "positive|negative|boundary|security",
  "preconditions": ["前置条件"],
  "method": "GET|POST|PUT|PATCH|DELETE",
  "path": "/api/v1/example",
  "headers": {{"Content-Type": "application/json"}},
  "body": {{}},
  "expected_status": 200,
  "assertion": "响应体 code 为 0",
  "automation_steps": [
    {{
      "action": "http_request",
      "method": "POST",
      "path": "/api/v1/login",
      "headers": {{"Content-Type": "application/json"}},
      "body": {{"username": "admin", "password": "123456"}},
      "expected_status": 200,
      "assertion": "响应体 code 为 0",
      "name": "登录接口-正常参数"
    }}
  ],
  "steps": [
    {{"step_number": 1, "action": "POST /api/v1/login", "expected_result": "返回 200", "test_data": "{{...}}"}}
  ],
  "tags": ["登录"],
  "expected_result": "登录成功"
}}

Generate at least 6 cases covering success, auth error, validation, and boundary. All text in Simplified Chinese."""

PROMPT_MOBILE = """Generate **Appium mobile automation** test cases for the following requirement.

## Requirement Summary
- Title: {title}
- Platform: Android/iOS (Appium)
- Framework: {framework_hint}

## Requirement Content
{requirement_content}

## automation_steps actions (use only these)
launch_app, tap, input, swipe, scroll, wait, assert, screenshot, back, long_press, find_element

## locator format
{{"locator_type": "id|xpath|accessibility_id|text|coordinates", "locator_value": "...", "x": 100, "y": 200}}

## Output Format
Return a JSON array. Each item:
{{
  "title": "用例标题",
  "description": "验证内容",
  "priority": "P0|P1|P2|P3",
  "category": "positive|negative|boundary",
  "preconditions": ["已安装应用"],
  "package_name": "com.example.app",
  "automation_steps": [
    {{
      "action": "launch_app",
      "value": "com.example.app",
      "name": "启动应用"
    }},
    {{
      "action": "tap",
      "locator": {{"locator_type": "id", "locator_value": "login_btn"}},
      "name": "点击登录"
    }},
    {{
      "action": "input",
      "locator": {{"locator_type": "id", "locator_value": "username"}},
      "value": "admin",
      "name": "输入用户名"
    }},
    {{
      "action": "assert",
      "locator": {{"locator_type": "id", "locator_value": "home_title"}},
      "value": "首页",
      "name": "断言进入首页"
    }}
  ],
  "steps": [
    {{"step_number": 1, "action": "启动应用", "expected_result": "应用启动", "test_data": ""}}
  ],
  "tags": ["冒烟"],
  "expected_result": "进入首页"
}}

Each case needs at least 4 automation_steps. All text in Simplified Chinese."""

PROMPT_HARMONYOS = """Generate **HarmonyOS Hypium** mobile automation test cases for the following requirement.

## Requirement Summary
- Title: {title}
- Platform: HarmonyOS (Hypium/ArkTS)
- Framework: {framework_hint}

## Requirement Content
{requirement_content}

Use the same JSON schema as Appium mobile cases (automation_steps with launch_app, tap, input, swipe, wait, assert).
Prefer accessibility_id and text locators suitable for HarmonyOS apps.
Return a JSON array with at least 6 cases. All text in Simplified Chinese."""

_PROMPT_BY_TYPE: dict[str, tuple[str, str]] = {
    "web": (SYSTEM_AUTOMATION, PROMPT_WEB),
    "api": (SYSTEM_AUTOMATION, PROMPT_API),
    "mobile": (SYSTEM_AUTOMATION, PROMPT_MOBILE),
    "harmonyos": (SYSTEM_AUTOMATION, PROMPT_HARMONYOS),
    "performance": (SYSTEM_MANUAL, PROMPT_MANUAL),
    "security": (SYSTEM_MANUAL, PROMPT_MANUAL),
}

AUTOMATION_TEST_TYPES = frozenset({"web", "api", "mobile", "harmonyos"})


def resolve_prompt_bundle(test_type: str) -> tuple[str, str, bool]:
    """返回 (system_prompt, user_prompt_template, is_automation)。"""
    system, template = _PROMPT_BY_TYPE.get(test_type, (SYSTEM_MANUAL, PROMPT_MANUAL))
    return system, template, test_type in AUTOMATION_TEST_TYPES
