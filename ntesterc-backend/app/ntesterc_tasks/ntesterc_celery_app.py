# -*- coding: utf-8 -*-
# @author: ntesterc

'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from __future__ import annotations
from celery import Celery
from app.ntesterc_config.ntesterc_setting import settings

celery_app = Celery("ntesterc")

celery_app.conf.update(
    broker_url=settings.REDIS_URI,
    result_backend=settings.REDIS_URI,
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Shanghai",
    enable_utc=False,
    imports=(
        "app.ntesterc_tasks.ntesterc_jobs.sample_tasks",
    ),
)


celery_app.conf.beat_schedule = {}


@celery_app.task(name="ntesterc.ping")
def ping() -> str:
    return "pong"
