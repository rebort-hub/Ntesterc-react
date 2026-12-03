# -*- coding: utf-8 -*-
# @author: ntesterc

"""
动态路由发现与注册
桌面客户端版本需要特殊处理
"""

from __future__ import annotations

import importlib
import pkgutil
import sys
from pathlib import Path

from fastapi import APIRouter

from app.core.logger import log


def _import_failure_hint(exc: BaseException) -> str:
    """根据异常类型给出简短排查提示"""
    if isinstance(exc, ModuleNotFoundError):
        missing = getattr(exc, "name", None) or str(exc)
        return (
            f"无法解析模块（ModuleNotFoundError: {missing}）。"
            "常见原因：① 从 app.plugin 到 controller 的某级目录缺少 __init__.py；"
            "② 目录名不是合法 Python 标识符（禁用连字符、空格、中文等）；"
            "③ 磁盘路径与 import 路径不一致（大小写、子目录名拼写）。"
        )
    if isinstance(exc, ImportError):
        return (
            "导入失败（ImportError）。常见原因：controller 或其依赖模块循环导入、"
            "第三方依赖未安装、或相对导入路径错误。"
        )
    if isinstance(exc, SyntaxError):
        return f"controller.py 存在语法错误：{exc.msg}（约第 {exc.lineno} 行）。"
    if isinstance(exc, PermissionError):
        return (
            "权限错误（PermissionError）。多见于受限环境（沙箱、部分 CI）："
            "import 链上某模块初始化时调用了被禁止的系统能力（如进程池），与目录命名无关。"
            "在完整操作系统下重试；若仍失败再结合堆栈排查。"
        )
    return (
        f"未分类异常（{type(exc).__name__}）。请查看下方堆栈；"
        "若与命名/包结构无关，可能是 controller 顶层 import 的依赖在加载时失败。"
    )


def _controller_module_names_from_fs(base_dir: Path) -> list[str]:
    """开发态：从磁盘扫描 ntesterc_*/**/controller.py。"""
    names: list[str] = []
    if not base_dir.is_dir():
        return names
    for file in base_dir.glob("ntesterc_*/**/controller.py"):
        rel = file.relative_to(base_dir)
        parts = rel.parts[:-1]
        if not parts:
            continue
        names.append("app.plugin." + ".".join(parts) + ".controller")
    return names


def _controller_module_names_from_pkg() -> list[str]:
    """冻结态：遍历已打包的 app.plugin 子模块，收集 *.controller。"""
    names: list[str] = []
    try:
        base_package = importlib.import_module("app.plugin")
    except Exception as e:
        log.warning(f"无法导入 app.plugin 以遍历子模块: {e}")
        return names

    prefix = "app.plugin."
    for mod in pkgutil.walk_packages(base_package.__path__, prefix=prefix):
        name = mod.name
        if not name.endswith(".controller"):
            continue
        rest = name[len(prefix) :]
        top = rest.split(".", 1)[0]
        if top.startswith("ntesterc_"):
            names.append(name)
    return names


def _discover_controller_modules() -> list[tuple[str, str]]:
    """
    返回 [(module_path, container_prefix), ...]。
    container_prefix 形如 /project（由 ntesterc_project 推导）。
    """
    found: list[str] = []
    try:
        base_package = importlib.import_module("app.plugin")
        for entry in list(getattr(base_package, "__path__", []) or []):
            found.extend(_controller_module_names_from_fs(Path(entry)))
    except Exception as e:
        log.warning(f"磁盘扫描 app.plugin 失败（冻结环境可忽略）: {e}")

    if not found:
        found = _controller_module_names_from_pkg()
        if found:
            log.info(
                f"使用 pkgutil 发现 controller（冻结/无源码树）: {len(found)} 个"
                f"{'；sys.frozen=' + str(getattr(sys, 'frozen', False))}"
            )
        else:
            log.error(
                "未发现任何 app.plugin.*.controller："
                "磁盘 glob 与 pkgutil 均为空。请检查 PyInstaller hiddenimports / collect_submodules。"
            )

    result: list[tuple[str, str]] = []
    seen: set[str] = set()
    for module_path in sorted(set(found)):
        if module_path in seen:
            continue
        seen.add(module_path)
        rest = module_path[len("app.plugin.") :]
        top = rest.split(".", 1)[0]
        if not top.startswith("ntesterc_") or len(top) <= 9:
            log.error(f"❌ 跳过异常顶级模块名: {top!r} ← {module_path}")
            continue
        suffix = top[9:]
        result.append((module_path, f"/{suffix}"))
    return result


def get_dynamic_router() -> APIRouter:
    """
    执行动态路由发现与注册，返回包含所有动态路由的根路由实例

    返回:
    - APIRouter: 包含所有动态路由的根路由实例
    """
    log.info("🚀 开始动态路由发现与注册")

    root_router = APIRouter()
    seen_router_ids: set[int] = set()

    try:
        container_routers: dict[str, APIRouter] = {}
        modules = _discover_controller_modules()
        log.info(f"待注册 controller 模块数: {len(modules)}")

        for module_path, prefix in modules:
            if prefix not in container_routers:
                container_routers[prefix] = APIRouter(prefix=prefix)
            container_router = container_routers[prefix]

            try:
                module = importlib.import_module(module_path)
                registered_here = 0
                for attr_name in dir(module):
                    attr_value = getattr(module, attr_name, None)
                    if isinstance(attr_value, APIRouter):
                        router_id = id(attr_value)
                        if router_id not in seen_router_ids:
                            seen_router_ids.add(router_id)
                            container_router.include_router(attr_value)
                            registered_here += 1
                            log.debug(f"  ↳ 注册 APIRouter 变量 `{attr_name}` ← {module_path}")

                if registered_here == 0:
                    log.warning(
                        f"⚠️ 模块已加载但未注册任何路由: {module_path}\n"
                        f"   原因：该文件中未找到**顶层** APIRouter 实例。\n"
                        f"   规范：在 controller.py 模块顶层定义，例如 "
                        f"`XxxRouter = APIRouter(route_class=..., prefix=..., tags=[...])`，"
                        f"不要仅在函数内创建 APIRouter。"
                    )

            except Exception as e:
                hint = _import_failure_hint(e)
                log.exception(
                    f"❌ 处理模块失败: {module_path}\n   {hint}\n   异常: {e!s}"
                )

        for prefix, container_router in sorted(container_routers.items()):
            route_count = len(container_router.routes)
            root_router.include_router(container_router)
            if route_count == 0:
                log.warning(
                    f"⚠️ 业务模块容器前缀 {prefix} 下未挂载任何子路由"
                    f"（可能该 module 下所有 controller 均未导出 APIRouter）"
                )
            log.info(f"✅️ 扫描业务模块路由: {prefix} (子路由数: {route_count})")

        log.info(f"✅️ 动态业务路由发现完成: 共 {len(container_routers)} 个业务模块前缀")
        return root_router

    except Exception as e:
        log.exception(f"❌ 动态业务路由发现整体失败: {e!s}")
        return root_router


__all__ = ["get_dynamic_router"]
