# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from typing import TYPE_CHECKING
from sqlalchemy import Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin

if TYPE_CHECKING:
    from app.api.v1.ntesterc_system.user.model import UserModel


class PositionModel(ModelMixin, UserMixin):
    """
    岗位模型
    """

    __tablename__: str = "sys_position"
    __table_args__: dict[str, str] = {"comment": "岗位表"}
    __loader_options__: list[str] = ["users", "created_by", "updated_by", "deleted_by"]

    name: Mapped[str] = mapped_column(String(64), nullable=False, comment="岗位名称")
    order: Mapped[int] = mapped_column(Integer, nullable=False, default=1, comment="显示排序")

    # 关联关系
    users: Mapped[list["UserModel"]] = relationship(
        secondary="sys_user_positions",
        back_populates="positions",
        lazy="selectin",
    )
