# @author: ntesterc

from sqlalchemy import JSON, Boolean, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoEnvironmentModel(ModelMixin, UserMixin):
    """接口自动化运行环境表"""

    __tablename__: str = "apitest_environment"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_apitest_environment_code"),
        {"comment": "接口自动化运行环境表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="环境名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="环境编码")
    base_url: Mapped[str] = mapped_column(String(512), nullable=False, default="", comment="基础请求地址")
    verify_ssl: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, comment="是否校验SSL证书")
    variables: Mapped[list | dict | None] = mapped_column(JSON, nullable=True, comment="环境变量JSON")
    env_group: Mapped[str] = mapped_column(
        String(32), nullable=False, default="test", comment="环境分组: test/staging/prod"
    )
    is_current: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, comment="是否当前环境")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="排序")
