# -*- coding: utf-8 -*-
# @author: ntesterc

'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''

from __future__ import annotations
import importlib
import sys
from pathlib import Path
from typing import Any


def _loads_toml(raw: bytes) -> dict[str, Any]:
    text = raw.decode("utf-8")
    if sys.version_info >= (3, 11):
        import tomllib

        return tomllib.loads(text)
    import tomli as tomllib

    return tomllib.loads(text)


def plugin_root_dir() -> Path:
    pkg = importlib.import_module("app.ntesterc_plugin")
    return Path(next(iter(pkg.__path__)))


def iter_module_plugin_dirs() -> list[Path]:
    root = plugin_root_dir()
    out: list[Path] = []
    for p in sorted(root.iterdir()):
        if p.is_dir() and p.name.startswith("ntesterc_") and not p.name.startswith("module__"):
            out.append(p)
    return out


def parse_plugin_toml(path: Path) -> dict[str, Any]:
    return _loads_toml(path.read_bytes())


def build_plugin_info(module_dir: Path) -> dict[str, Any]:
    name = module_dir.name
    segment = name[9:] if name.startswith("ntesterc_") else ""
    route_prefix = f"/{segment}" if segment else "/"

    info: dict[str, Any] = {
        "module_dir": name,
        "route_prefix": route_prefix,
        "has_manifest": False,
        "name": None,
        "title": None,
        "version": None,
        "description": None,
        "optional": None,
        "tags": None,
        "manifest_name_mismatch": None,
    }

    manifest_path = module_dir / "plugin.toml"
    if not manifest_path.is_file():
        return info

    info["has_manifest"] = True
    data = parse_plugin_toml(manifest_path)
    info["name"] = data.get("name")
    info["title"] = data.get("title")
    info["version"] = data.get("version")
    info["description"] = data.get("description")
    info["optional"] = data.get("optional")
    tags = data.get("tags")
    info["tags"] = tags if isinstance(tags, list) else None

    declared = info["name"]
    if isinstance(declared, str) and declared and declared != segment:
        info["manifest_name_mismatch"] = True
    else:
        info["manifest_name_mismatch"] = False

    return info


def list_plugin_infos() -> list[dict[str, Any]]:
    return [build_plugin_info(d) for d in iter_module_plugin_dirs()]
