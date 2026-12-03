# -*- coding: utf-8 -*-
# @author: ntesterc

import os
import sys
from pathlib import Path


def _resolve_base_dir() -> Path:
    """开发态为 backend/；PyInstaller 目录包为 NtestercBackend.exe 所在目录。"""
    override = os.environ.get("NTESTERC_BACKEND_ROOT", "").strip()
    if override:
        return Path(override)
    if getattr(sys, "frozen", False):
        meipass = getattr(sys, "_MEIPASS", None)
        if meipass:
            return Path(meipass)
        return Path(sys.executable).resolve().parent
    return Path(__file__).parent.parent.parent


# 项目根目录
BASE_DIR = _resolve_base_dir()

# alembic 迁移文件存放路径
ALEMBIC_VERSION_DIR = BASE_DIR / "app" / "alembic" / "versions"

# 日志文件路径
LOG_DIR = BASE_DIR / "logs"

# 静态资源目录
STATIC_DIR = BASE_DIR / "static"

# 上传文件目录
UPLOAD_DIR = STATIC_DIR / "upload"

# 下载文件目录
DOWNLOAD_DIR = STATIC_DIR / "download"

# AI对话文件目录
AI_FILE_DIR = STATIC_DIR / "ai_files"

# AI技能目录
AI_SKILLS_DIR = STATIC_DIR / "ai_skills" / "skills"

# 静态资源与 IP 库
ASSETS_DIR = BASE_DIR / "assets"
IP2REGION_XDB_FILE = ASSETS_DIR / "ip2region_v4.xdb"

# 环境配置目录与文件
ENV_DIR = BASE_DIR / "env"
_env_file_override = os.environ.get("ENV_FILE", "").strip()
ENV_FILE = Path(_env_file_override) if _env_file_override else ENV_DIR / ".env"

# 初始化脚本
SCRIPT_DIR: Path = BASE_DIR / "app" / "scripts" / "data"

# 模版文件配置
TEMPLATE_DIR: Path = BASE_DIR / "app" / "plugin" / "ntesterc_generator" / "gencode" / "templates"

# banner.txt 文件路径
BANNER_FILE = BASE_DIR / "banner.txt"
