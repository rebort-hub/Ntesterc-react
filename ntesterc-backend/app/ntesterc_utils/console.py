# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from datetime import datetime
from app.ntesterc_config.ntesterc_setting import settings


def _ready(flag: bool | None) -> str:
    if flag is True:
        return "ok"
    if flag is False:
        return "off"
    return "-"


def console_run(
    host: str,
    port: int,
    reload: bool,
    *,
    database_ready: bool | None = None,
    redis_ready: bool | None = None,
    scheduler_ready: bool | None = None,
    limiter_ready: bool | None = None,
) -> None:
    """
    在终端输出简洁启动信息。
    """
    url = f"http://{host}:{port}"
    base_url = f"{url}{settings.ROOT_PATH}"
    env = settings.ENVIRONMENT.value if hasattr(settings.ENVIRONMENT, "value") else settings.ENVIRONMENT

    lines = [
        f"[ntesterc] {settings.TITLE} v{settings.VERSION}",
        f"  url       {url}",
        f"  env       {env}",
        f"  reload    {_ready(reload)}",
        f"  debug     {_ready(settings.DEBUG)}",
        f"  database  {_ready(database_ready)} ({settings.DATABASE_TYPE})",
        f"  redis     {_ready(redis_ready)}",
        f"  scheduler {_ready(scheduler_ready)}",
        f"  limiter   {_ready(limiter_ready)}",
        f"  swagger   {base_url}{settings.DOCS_URL}",
        f"  redoc     {base_url}{settings.REDOC_URL}",
        f"  langjin   {base_url}{settings.LJDOC_URL}",
    ]
    print("\n".join(lines), flush=True)


def console_close() -> None:
    """在终端输出服务关闭提示。"""
    print(f"[ntesterc] shutdown at {datetime.now().strftime('%H:%M:%S')}", flush=True)
