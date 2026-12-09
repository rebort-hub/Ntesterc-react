# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
import os
import sys
from pathlib import Path


def _resolve_base_dir() -> Path:
    """开发态为 ntesterc-backend/；PyInstaller 目录包为 NtestercBackend.exe 所在目录。"""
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
ALEMBIC_VERSION_DIR = BASE_DIR / "alembic" / "versions"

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
SCRIPT_DIR: Path = BASE_DIR / "ntesterc_scripts" / "data"

# 模版文件配置
TEMPLATE_DIR: Path = (
    BASE_DIR / "app" / "ntesterc_plugin" / "ntesterc_generator" / "gencode" / "templates"
)

# banner.txt 文件路径
BANNER_FILE = BASE_DIR / "banner.txt"
