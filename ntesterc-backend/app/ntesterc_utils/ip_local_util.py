# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
import asyncio
import re
import httpx
from app.ntesterc_config.ntesterc_setting import settings
from app.ntesterc_core.ntesterc_logging import log


class IpLocalUtil:
    """
    获取 IP 归属地工具类

    优先使用本地 ip2region xdb（无网络延时），失败或无结果时回退 ip9 外网 API。
    """

    _LOCAL_MISS_RESULTS = {"未知", "无效IP", "暂不支持IPv6"}

    @classmethod
    def is_valid_ip(cls, ip: str) -> bool:
        """
        校验IP格式是否合法。

        参数:
        - ip (str): IP地址。

        返回:
        - bool: 是否合法。
        """
        ip_pattern = (
            r"^((25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$"
        )
        return bool(re.match(ip_pattern, ip))

    @classmethod
    def is_private_ip(cls, ip: str) -> bool:
        """
        判断是否为内网IP。

        参数:
        - ip (str): IP地址。

        返回:
        - bool: 是否为内网IP。
        """
        priv_pattern = r"^(127\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.)"
        return bool(re.match(priv_pattern, ip))

    @classmethod
    async def resolve_location_for_log(cls, ip: str | None) -> str | None:
        """
        登录与操作日志写入 ``login_location`` 时的统一解析入口。

        参数:
        - ip (str | None): 客户端 IP，可为空。

        返回:
        - str | None: 展示用归属地文案；无需解析时可能为 ``None``。
        """
        if not ip:
            return None
        if cls.is_private_ip(ip):
            return "内网IP"
        if not settings.IP_LOCATION_ENABLE:
            return "未解析(已关闭归属地查询)"
        return await cls.get_ip_location(ip)

    @classmethod
    async def get_ip_location(cls, ip: str) -> str | None:
        """
        获取IP归属地信息。

        参数:
        - ip (str): IP地址。

        返回:
        - str | None: IP归属地信息，失败时返回"未知"或None。
        """
        if not cls.is_valid_ip(ip):
            log.error(f"IP格式不合法: {ip}")
            return "未知"

        if cls.is_private_ip(ip):
            return "内网IP"

        local_result = await cls._get_ip_location_from_xdb(ip)
        if local_result and local_result not in cls._LOCAL_MISS_RESULTS:
            return local_result

        if settings.IP9_FALLBACK_ENABLE:
            remote_result = await cls._get_ip_location_from_ip9(ip)
            if remote_result:
                return remote_result

        return local_result or "未知"

    @classmethod
    async def _get_ip_location_from_xdb(cls, ip: str) -> str | None:
        """通过本地 ip2region xdb 解析 IP 归属地。"""
        try:
            from app.ntesterc_utils.ip2region_util import get_ip_location

            return await asyncio.to_thread(get_ip_location, ip)
        except Exception as exc:
            log.warning(f"ip2region 本地解析不可用: {exc}")
            return None

    @classmethod
    async def _get_ip_location_from_ip9(cls, ip: str) -> str | None:
        """通过 ip9 外网 API 解析 IP 归属地（备选）。"""
        try:
            async with httpx.AsyncClient(timeout=settings.HTTPX_DEFAULT_TIMEOUT) as client:
                url = f"https://ip9.com.cn/get?ip={ip}"
                response = await cls._make_api_request(client, url)
                if response and response.json().get("ret") == 200:
                    result = response.json().get("data", {})
                    parts = [
                        result.get("country", ""),
                        result.get("prov", ""),
                        result.get("city", ""),
                        result.get("area", ""),
                        result.get("isp", ""),
                    ]
                    location = "-".join(part for part in parts if part)
                    return location or "未知"
        except Exception as exc:
            log.error(f"ip9 获取IP归属地失败: {exc}")
        return None

    @classmethod
    async def _make_api_request(cls, client: httpx.AsyncClient, url: str):
        """
        单独的 API 请求方法。

        参数:
        - client (AsyncClient): httpx 异步客户端。
        - url (str): 请求 URL。

        返回:
        - Response | None: 响应对象，失败时返回None。
        """
        try:
            response = await client.get(url)
            if response.status_code == 200:
                return response
        except Exception as exc:
            log.error(f"IP 归属地 API 请求失败: {url} - {exc}")
        return None
