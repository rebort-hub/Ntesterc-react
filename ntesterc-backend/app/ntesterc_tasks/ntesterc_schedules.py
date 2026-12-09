# -*- coding: utf-8 -*-
# @author: ntesterc

'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from __future__ import annotations

from typing import Any

# Example (disabled):
# BEAT_SCHEDULE: dict[str, dict[str, Any]] = {
#     "ntesterc-heartbeat": {
#         "task": "ntesterc.jobs.heartbeat",
#         "schedule": 60.0,
#     },
# }

BEAT_SCHEDULE: dict[str, dict[str, Any]] = {}


def apply_beat_schedule(celery_app: Any) -> None:
    celery_app.conf.beat_schedule = dict(BEAT_SCHEDULE)
