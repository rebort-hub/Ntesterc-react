# -*- coding: utf-8 -*-
# @author: ntesterc

'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
import atexit
import ipaddress
from pathlib import Path
import ip2region.searcher as xdb
import ip2region.util as util
from app.ntesterc_config.ntesterc_path_conf import BASE_DIR, IP2REGION_XDB_FILE
from app.ntesterc_config.ntesterc_setting import settings
from app.ntesterc_core.ntesterc_logging import log

_searcher = None
_c_buffer = None


def _resolve_xdb_path() -> Path:
    """按配置、backend/assets、monorepo server/assets 顺序查找 xdb 文件。"""
    candidates: list[Path] = []
    if settings.IP2REGION_XDB_PATH:
        candidates.append(Path(settings.IP2REGION_XDB_PATH))
    candidates.append(IP2REGION_XDB_FILE)
    candidates.append(BASE_DIR.parent / "frontend" / "server" / "assets" / "ip2region_v4.xdb")

    for path in candidates:
        if path.is_file():
            return path

    searched = ", ".join(str(item) for item in candidates)
    raise FileNotFoundError(f"未找到 ip2region xdb 文件，已尝试: {searched}")


def _init_searcher() -> None:
    """初始化 ip2region searcher，使用内存缓存模式以支持并发。"""
    global _searcher, _c_buffer
    if _searcher is not None:
        return

    db_path = str(_resolve_xdb_path())
    try:
        util.verify_from_file(db_path)
        _c_buffer = util.load_content_from_file(db_path)
        _searcher = xdb.new_with_buffer(util.IPv4, _c_buffer)
        log.info(f"ip2region 初始化成功: {db_path}")
    except Exception as exc:
        raise RuntimeError(f"ip2region 初始化失败: {exc}") from exc

    atexit.register(_close_searcher)


def _close_searcher() -> None:
    """关闭 searcher 资源。"""
    global _searcher, _c_buffer
    if _searcher is not None:
        _searcher.close()
        _searcher = None
        _c_buffer = None


def _parse_region(region: str) -> str:
    """解析 ip2region 返回的 region 字符串。"""
    if not region:
        return "未知"

    parts = region.split("|")
    valid_parts = [part for part in parts if part and part != "0"]
    if not valid_parts:
        return "未知"

    return "|".join(valid_parts)


def get_ip_location(ip: str) -> str:
    """
    获取 IP 对应的地理位置信息。

    参数:
    - ip (str): 需要查询的 IP 地址。

    返回:
    - str: 地理位置信息字符串，格式：国家|省份|城市|运营商。
    """
    if not isinstance(ip, str):
        return "无效IP"

    ip = ip.strip()
    if not ip:
        return "无效IP"

    try:
        ip_obj = ipaddress.ip_address(ip)
    except ValueError:
        return "无效IP"

    if ip_obj.is_private:
        return "内网IP"

    if ip_obj.version != 4:
        return "暂不支持IPv6"

    _init_searcher()

    try:
        region = _searcher.search(ip)
        if not region:
            return "未知"
        return _parse_region(region)
    except Exception as exc:
        log.warning(f"ip2region 查询失败 ip={ip}: {exc}")
        return "未知"


def get_ip_location_detail(ip: str) -> dict:
    """获取 IP 对应的详细地理位置信息。"""
    result = {
        "country": "",
        "province": "",
        "city": "",
        "isp": "",
        "raw": "",
    }

    if not isinstance(ip, str):
        return result

    ip = ip.strip()
    if not ip:
        return result

    try:
        ip_obj = ipaddress.ip_address(ip)
    except ValueError:
        return result

    if ip_obj.is_private:
        result["country"] = "内网"
        return result

    if ip_obj.version != 4:
        return result

    _init_searcher()

    try:
        region = _searcher.search(ip)
        if not region:
            return result

        result["raw"] = region
        parts = region.split("|")

        if len(parts) >= 1 and parts[0] and parts[0] != "0":
            result["country"] = parts[0]
        if len(parts) >= 2 and parts[1] and parts[1] != "0":
            result["province"] = parts[1]
        if len(parts) >= 3 and parts[2] and parts[2] != "0":
            result["city"] = parts[2]
        if len(parts) >= 4 and parts[3] and parts[3] != "0":
            result["isp"] = parts[3]

        return result
    except Exception as exc:
        log.warning(f"ip2region 详情查询失败 ip={ip}: {exc}")
        return result
