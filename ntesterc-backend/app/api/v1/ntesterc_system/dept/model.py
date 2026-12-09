# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from typing import TYPE_CHECKING
from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.ntesterc_common.ntesterc_enums import PermissionFilterStrategy
from app.ntesterc_core.ntesterc_base_model import ModelMixin
if TYPE_CHECKING:
    from app.api.v1.ntesterc_system.role.model import RoleModel
    from app.api.v1.ntesterc_system.user.model import UserModel


class DeptModel(ModelMixin):
    """
    部门模型
    """

    __tablename__: str = "sys_dept"
    __table_args__: dict[str, str] = {"comment": "部门表"}
    __loader_options__: list[str] = []
    __permission_strategy__: PermissionFilterStrategy = PermissionFilterStrategy.DEPT_BASED

    name: Mapped[str] = mapped_column(String(64), nullable=False, comment="部门名称")
    order: Mapped[int] = mapped_column(Integer, nullable=False, default=999, comment="显示排序")
    code: Mapped[str] = mapped_column(
        String(16), nullable=False, unique=True, comment="部门编码"
    )
    leader: Mapped[str | None] = mapped_column(String(32), default=None, comment="部门负责人")
    phone: Mapped[str | None] = mapped_column(String(11), default=None, comment="手机")
    email: Mapped[str | None] = mapped_column(String(64), default=None, comment="邮箱")

    # 树形结构字段
    parent_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("sys_dept.id", ondelete="SET NULL", onupdate="CASCADE"),
        default=None,
        index=True,
        comment="父级部门ID",
    )
    # 关联关系
    parent: Mapped["DeptModel | None"] = relationship(
        back_populates="children",
        remote_side="DeptModel.id",
        foreign_keys=[parent_id],
        uselist=False,
    )
    children: Mapped[list["DeptModel"]] = relationship(
        back_populates="parent", foreign_keys=[parent_id], lazy="selectin"
    )
    roles: Mapped[list["RoleModel"]] = relationship(
        secondary="sys_role_depts", back_populates="depts", lazy="selectin"
    )
    users: Mapped[list["UserModel"]] = relationship(
        back_populates="dept",
        foreign_keys="UserModel.dept_id",
        lazy="selectin",
    )
