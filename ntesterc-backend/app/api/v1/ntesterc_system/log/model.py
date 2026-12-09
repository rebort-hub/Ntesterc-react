# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from sqlalchemy import Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.ntesterc_config.ntesterc_setting import settings
from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


def get_log_text_column_type():
    """
    根据数据库类型选择适合存储大文本的列类型。

    MySQL 使用 LONGTEXT，PostgreSQL 使用 TEXT，其它数据库回退到 SQLAlchemy 的 Text。

    返回:
    - type: SQLAlchemy 列类型（可用于 mapped_column）。
    """
    db_type = settings.DATABASE_TYPE
    if db_type == "mysql":
        from sqlalchemy.dialects.mysql import LONGTEXT

        return LONGTEXT
    elif db_type == "postgres":
        from sqlalchemy.dialects.postgresql import TEXT

        return TEXT
    else:
        return Text


class OperationLogModel(ModelMixin, UserMixin):
    """
    系统日志模型
    日志类型:
    - 1: 登录日志
    - 2: 操作日志
    """

    __tablename__: str = "sys_log"
    __table_args__: dict[str, str] = {"comment": "系统日志表"}
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    type: Mapped[int] = mapped_column(Integer, comment="日志类型(1登录日志 2操作日志)")
    request_path: Mapped[str] = mapped_column(String(255), comment="请求路径")
    request_method: Mapped[str] = mapped_column(String(10), comment="请求方式")
    request_payload: Mapped[str | None] = mapped_column(get_log_text_column_type(), comment="请求体")
    request_ip: Mapped[str | None] = mapped_column(String(50), comment="请求IP地址")
    login_location: Mapped[str | None] = mapped_column(String(255), comment="登录位置")
    request_os: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="操作系统")
    request_browser: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="浏览器")
    response_code: Mapped[int] = mapped_column(Integer, comment="响应状态码")
    response_json: Mapped[str | None] = mapped_column(get_log_text_column_type(), nullable=True, comment="响应体")
    process_time: Mapped[str | None] = mapped_column(String(20), nullable=True, comment="处理时间")
