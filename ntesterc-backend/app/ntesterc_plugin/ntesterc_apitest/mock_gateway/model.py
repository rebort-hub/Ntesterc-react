# @author: ntesterc

from sqlalchemy import JSON, Boolean, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoMockRuleModel(ModelMixin, UserMixin):
    """集合 Mock 规则表"""

    __tablename__: str = "apitest_mock_rule"
    __table_args__ = (
        UniqueConstraint("collection_id", "rule_key", name="uq_apitest_mock_rule_key"),
        {"comment": "接口自动化Mock规则表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    collection_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_collection.id", ondelete="CASCADE"),
        nullable=False,
        comment="集合ID",
    )
    request_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("apitest_request.id", ondelete="SET NULL"),
        nullable=True,
        comment="关联接口ID",
    )
    rule_key: Mapped[str] = mapped_column(String(64), nullable=False, comment="规则唯一键")
    name: Mapped[str] = mapped_column(String(256), nullable=False, default="", comment="规则名称")
    method: Mapped[str] = mapped_column(String(16), nullable=False, default="GET", comment="HTTP方法")
    path_pattern: Mapped[str] = mapped_column(String(512), nullable=False, default="/", comment="路径匹配")
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, comment="是否启用")
    status_code: Mapped[int] = mapped_column(Integer, nullable=False, default=200, comment="响应状态码")
    delay_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="延迟毫秒")
    response_headers: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="响应头JSON")
    response_body: Mapped[str | None] = mapped_column(Text, nullable=True, comment="响应体")
    response_mode: Mapped[str] = mapped_column(
        String(16), nullable=False, default="static", comment="响应模式: static/python"
    )
    response_script: Mapped[str | None] = mapped_column(Text, nullable=True, comment="Python动态响应脚本")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="排序")
