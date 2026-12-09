# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from app.ntesterc_config.ntesterc_path_conf import BANNER_FILE
from app.ntesterc_core.ntesterc_logging import log


def worship(env: str) -> None:
    if BANNER_FILE.exists():
        banner = BANNER_FILE.read_text(encoding="utf-8").rstrip()
        log.info(f"env={env}\n{banner}" if banner else f"env={env}")
    else:
        log.info(f"env={env}")
