# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class NoticeModel(ModelMixin, UserMixin):
    """
    通知公告表
    """

    __tablename__: str = "sys_notice"
    __table_args__: dict[str, str] = {"comment": "通知公告表"}
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    notice_title: Mapped[str] = mapped_column(String(64), nullable=False, comment="公告标题")
    notice_type: Mapped[str] = mapped_column(
        String(1), nullable=False, comment="公告类型(1通知 2公告)"
    )
    notice_content: Mapped[str | None] = mapped_column(Text, nullable=True, comment="公告内容")
