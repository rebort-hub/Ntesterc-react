# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from sqlalchemy import Boolean, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.ntesterc_core.ntesterc_base_model import ModelMixin


class ParamsModel(ModelMixin):
    """
    参数配置表
    """

    __tablename__: str = "sys_param"
    __table_args__: dict[str, str] = {"comment": "系统参数表"}
    __loader_options__: list[str] = []

    config_name: Mapped[str] = mapped_column(String(64), nullable=False, comment="参数名称")
    config_key: Mapped[str] = mapped_column(String(500), nullable=False, comment="参数键名")
    config_value: Mapped[str | None] = mapped_column(Text, comment="参数键值")
    config_type: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=True,
        comment="系统内置(True:是 False:否)",
    )
