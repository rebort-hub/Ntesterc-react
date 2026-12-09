# -*- coding: utf-8 -*-
from pathlib import Path


def _static_root() -> Path:
    try:
        from app.ntesterc_config.ntesterc_setting import settings

        return Path(settings.STATIC_ROOT)
    except ImportError:
        return Path(__file__).resolve().parents[4] / "static"


def _static_url_prefix() -> str:
    try:
        from app.ntesterc_config.ntesterc_setting import settings

        return settings.STATIC_URL.rstrip("/")
    except ImportError:
        return "/static"


def server_root() -> Path:
    return Path(__file__).resolve().parents[4]


def playwright_media_dir() -> Path:
    """Playwright 截图/录屏/trace 根目录。"""
    base = _static_root() / "upload" / "uitest" / "playwright"
    base.mkdir(parents=True, exist_ok=True)
    return base


def playwright_media_url_prefix() -> str:
    return f"{_static_url_prefix()}/upload/uitest/playwright"
