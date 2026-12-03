# -*- coding: utf-8 -*-
"""UI 自动化步骤组件目录 — 分类、类型 ID、运行时归属。"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

StepRuntime = Literal["web", "desktop", "visual", "network", "excel", "common"]


@dataclass(frozen=True)
class StepDef:
    name: str
    type_id: int
    runtime: StepRuntime
    implemented: bool
    aliases: tuple[str, ...] = ()
    pc_action: str = ""
    label: str = ""


def _cat(key: str, label: str, items: list[StepDef]) -> dict:
    return {"key": key, "label": label, "items": items}



_CORE_WEB: list[StepDef] = [
    StepDef("打开网址", 0, "web", True, ("打开页面",)),
    StepDef("点击元素", 1, "web", True, ("点击(B)", "点击")),
    StepDef("双击", 2, "web", True),
    StepDef("长按", 3, "web", True),
    StepDef("拖拽", 4, "web", True),
    StepDef("输入文本", 5, "web", True, ("赋值(B)",)),
    StepDef("追加输入", 6, "web", True),
    StepDef("清空文本", 7, "web", True),
    StepDef("向上滑动", 8, "web", True, ("向下滑动",)),
    StepDef("向左滑动", 9, "web", True, ("向右滑动",)),
    StepDef("IF条件", 10, "common", True),
    StepDef("ForEach循环", 11, "common", True, ("While循环",)),
    StepDef("等待时间", 12, "web", True, ("睡眠",)),
    StepDef("新窗口", 13, "web", True),
    StepDef("切换上一页", 14, "web", True),
    StepDef("切换下一页", 15, "web", True),
    StepDef("右键点击", 16, "web", True),
    StepDef("执行JS", 17, "web", True, ("脚本编辑",)),
    StepDef("上传文件", 18, "web", True),
    StepDef("AI操作", 19, "web", False, ("AI提取关键信息",)),
    StepDef("刷新页面", 20, "web", True),
    StepDef("关闭页面", 21, "web", True, ("关闭标签页",)),
    StepDef("断言元素存在", 1, "web", True, ("断言元素可见",)),
    StepDef("断言元素不可见", 1, "web", True),
    StepDef("断言文本包含", 1, "web", True),
]

STEP_CATEGORIES: list[dict] = [
    _cat(
        "browser",
        "浏览器类",
        _CORE_WEB
        + [
            StepDef("xpath查找", 100, "web", True),
            StepDef("下拉框选择", 101, "web", True),
            StepDef("选中状态", 102, "web", True),
            StepDef("判断存在", 103, "web", True),
            StepDef("弹出框", 104, "web", False),
            StepDef("网页表格", 105, "web", False),
            StepDef("复用标签页", 106, "web", False),
            StepDef("验证码操作", 107, "web", False),
            StepDef("获取控件内容", 108, "web", True),
            StepDef("是否被选择", 109, "web", True),
            StepDef("属性校验", 110, "web", False),
            StepDef("获取属性值", 111, "web", True),
            StepDef("鼠标移动", 112, "web", False),
            StepDef("xpath操作", 113, "web", True),
            StepDef("设置浏览器参数", 114, "web", False),
            StepDef("获取当前URL", 116, "web", True),
            StepDef("Frame切换", 117, "web", True),
            StepDef("退出Frame", 118, "web", True),
            StepDef("截图", 119, "web", True),
        ],
    ),
    _cat(
        "visual",
        "视觉操作类",
        [
            StepDef("点击(V)", 200, "visual", False),
            StepDef("赋值(V)", 201, "visual", False),
            StepDef("下拉列表", 202, "visual", False),
            StepDef("表格操作", 203, "visual", False),
            StepDef("获取字符", 204, "visual", False),
            StepDef("全屏判断文字是否存在", 205, "visual", False),
            StepDef("等待字符", 206, "visual", False),
            StepDef("全屏等待", 207, "visual", False),
            StepDef("获取屏幕分辨率", 208, "visual", False),
            StepDef("窗体判断", 209, "visual", False),
            StepDef("Action开始", 210, "visual", False),
            StepDef("调用Action", 211, "visual", False),
            StepDef("获取窗口标题", 212, "visual", False),
            StepDef("图片表格识别", 213, "visual", False),
        ],
    ),
    _cat(
        "desktop",
        "桌面应用程序类",
        [
            StepDef("点击(W)", 300, "desktop", False),
            StepDef("赋值(W)", 301, "desktop", False),
            StepDef("选择", 302, "desktop", False),
            StepDef("校验消息框", 303, "desktop", False),
            StepDef("命令间隔", 304, "desktop", False),
            StepDef("获取命令间隔", 305, "desktop", False),
            StepDef("设置状态", 306, "desktop", False),
            StepDef("节点处理", 307, "desktop", False),
            StepDef("鼠标拖拉", 308, "desktop", False),
            StepDef("获取文本", 309, "desktop", False),
            StepDef("获取属性值(W)", 310, "desktop", False),
            StepDef("判断存在(W)", 311, "desktop", False),
            StepDef("pc_launch", 312, "desktop", False, ("launch",), "launch", "启动应用"),
            StepDef("pc_tap", 313, "desktop", False, ("tap",), "tap", "点击"),
            StepDef("pc_input", 314, "desktop", False, ("input",), "input", "输入文本"),
            StepDef("pc_select_text", 315, "desktop", False, ("select_text",), "select_text", "选择文本"),
            StepDef("pc_key", 316, "desktop", False, ("key",), "key", "发送按键"),
            StepDef("pc_menu_select", 317, "desktop", False, ("menu_select",), "menu_select", "选择菜单"),
            StepDef("pc_assert", 318, "desktop", False, ("assert",), "assert", "断言"),
            StepDef("pc_wait", 319, "desktop", False, ("wait",), "wait", "等待"),
            StepDef("pc_screenshot", 320, "desktop", False, ("screenshot",), "screenshot", "截图"),
            StepDef("pc_maximize", 321, "desktop", False, ("maximize",), "maximize", "最大化"),
            StepDef("pc_minimize", 322, "desktop", False, ("minimize",), "minimize", "最小化"),
            StepDef("pc_restore", 323, "desktop", False, ("restore",), "restore", "还原窗口"),
            StepDef("pc_scroll", 324, "desktop", False, ("scroll",), "scroll", "滚动"),
            StepDef("pc_close", 325, "desktop", False, ("close",), "close", "关闭窗口"),
            StepDef("启动应用", 902, "desktop", False),
            StepDef("激活窗口", 910, "desktop", False),
        ],
    ),
    _cat(
        "condition",
        "条件判断类",
        [
            StepDef("如果", 400, "common", True),
            StepDef("又如果", 401, "common", False),
            StepDef("否则", 402, "common", False),
            StepDef("判断结束", 403, "common", False),
            StepDef("如果(多条件)", 404, "common", False),
            StepDef("又如果(多条件)", 405, "common", False),
        ],
    ),
    _cat(
        "loop",
        "循环类",
        [
            StepDef("开始循环", 500, "common", True),
            StepDef("循环结束", 501, "common", False),
            StepDef("跳出当前循环", 502, "common", False),
            StepDef("跳出循环", 503, "common", False),
            StepDef("字符串数组循环", 504, "common", False),
        ],
    ),
    _cat(
        "exception",
        "异常处理类",
        [
            StepDef("开始捕获异常", 600, "common", False),
            StepDef("捕获异常", 601, "common", False),
            StepDef("抛出异常", 602, "common", False),
            StepDef("结束捕获异常", 603, "common", False),
            StepDef("最终", 604, "common", False),
        ],
    ),
    _cat(
        "verify",
        "检验类",
        [
            StepDef("校验数据库", 700, "common", False),
            StepDef("校验文本文件", 701, "common", False),
            StepDef("校验文件", 702, "common", False),
            StepDef("校验图片", 703, "common", False),
        ],
    ),
    _cat(
        "getinfo",
        "获取信息类",
        [
            StepDef("获取值", 800, "common", False),
            StepDef("获取文本", 801, "common", False),
            StepDef("查询数据库", 802, "common", False),
        ],
    ),
    _cat(
        "excel",
        "Excel表格类",
        [
            StepDef("获取Excel数据", 1000, "excel", False),
            StepDef("写入Excel数据", 1001, "excel", False),
            StepDef("打开/新建Excel", 1002, "excel", False),
            StepDef("关闭Excel", 1003, "excel", False),
            StepDef("读取Excel总行数", 1004, "excel", False),
            StepDef("删除Excel行", 1005, "excel", False),
            StepDef("删除重复行", 1006, "excel", False),
            StepDef("校验Excel", 1007, "excel", False),
        ],
    ),
    _cat(
        "network",
        "网络类型",
        [
            StepDef("Http请求", 1100, "network", True),
            StepDef("发送邮件", 1101, "network", False),
            StepDef("获取邮件", 1102, "network", False),
            StepDef("发送钉钉", 1103, "network", False),
        ],
    ),
    _cat(
        "other",
        "其他类型",
        [
            StepDef("执行类型切换", 900, "common", False),
            StepDef("修改数据库", 901, "common", False),
            StepDef("启动应用", 902, "desktop", False),
            StepDef("导入脚本", 903, "common", False),
            StepDef("导入包", 904, "common", False),
            StepDef("变量", 905, "common", False),
            StepDef("数值传递", 906, "common", False),
            StepDef("打印", 907, "common", False),
            StepDef("模拟键盘点击", 908, "desktop", False),
            StepDef("模拟键盘输入", 909, "desktop", False),
            StepDef("激活窗口", 910, "desktop", False),
            StepDef("操作鼠标", 911, "desktop", False),
            StepDef("赋值", 912, "common", False),
            StepDef("判定流程是否存在", 913, "common", False),
            StepDef("调用流程脚本", 914, "common", False),
            StepDef("退出流程执行", 915, "common", False),
            StepDef("根据jsonPath取值", 916, "common", False),
            StepDef("修改对象属性", 917, "common", False),
        ],
    ),
    _cat(
        "custom",
        "自定义函数类",
        [
            StepDef("调用自定义函数", 1200, "common", False),
            StepDef("调用公共函数", 1201, "common", False),
        ],
    ),
]


def _build_maps() -> tuple[dict[str, int], dict[int, str], dict[str, StepDef]]:
    name_to_type: dict[str, int] = {}
    type_to_name: dict[int, str] = {}
    defs: dict[str, StepDef] = {}
    for category in STEP_CATEGORIES:
        for item in category["items"]:
            step: StepDef = item
            names = (step.name,) + step.aliases
            for name in names:
                name_to_type[name] = step.type_id
                defs[name] = step
            if step.type_id not in type_to_name:
                type_to_name[step.type_id] = step.name
    return name_to_type, type_to_name, defs


COMPONENT_TYPE_MAP, TYPE_TO_COMPONENT, STEP_DEFS = _build_maps()


def get_step_catalog() -> list[dict]:
    out: list[dict] = []
    for category in STEP_CATEGORIES:
        out.append(
            {
                "key": category["key"],
                "label": category["label"],
                "items": [
                    {
                        "name": step.name,
                        "label": step.label or step.name,
                        "type": step.type_id,
                        "runtime": step.runtime,
                        "implemented": step.implemented,
                        "pc_action": step.pc_action or None,
                    }
                    for step in category["items"]
                ],
            }
        )
    return out


def is_extended_type(step_type: int) -> bool:
    return step_type >= 100


def runtime_label(runtime: StepRuntime) -> str:
    return {
        "web": "浏览器",
        "desktop": "桌面客户端",
        "visual": "视觉识别",
        "network": "网络",
        "excel": "Excel",
        "common": "通用",
    }.get(runtime, runtime)
