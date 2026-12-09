# @author: ntesterc

from sqlalchemy import JSON, Boolean, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoRequestModel(ModelMixin, UserMixin):
    """多协议接口定义表"""

    __tablename__: str = "apitest_request"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_apitest_request_code"),
        {"comment": "接口自动化请求定义表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    folder_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("apitest_folder.id", ondelete="SET NULL"),
        nullable=True,
        comment="目录ID",
    )
    name: Mapped[str] = mapped_column(String(256), nullable=False, comment="接口名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="接口编码")
    protocol: Mapped[str] = mapped_column(
        String(32), nullable=False, default="http", comment="协议: http/https/dubbo/tcp/websocket/sql"
    )
    method: Mapped[str] = mapped_column(String(16), nullable=False, default="GET", comment="HTTP方法")
    path: Mapped[str] = mapped_column(String(512), nullable=False, default="", comment="请求路径")
    base_url_override: Mapped[str | None] = mapped_column(
        String(512), nullable=True, comment="自定义基础地址"
    )
    headers: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="请求头JSON")
    query_params: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="Query参数JSON")
    body_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default="none", comment="请求体类型"
    )
    body_content: Mapped[str | None] = mapped_column(Text, nullable=True, comment="请求体内容")
    extracts: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="变量提取规则JSON")
    asserts: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="断言规则JSON")
    extra_config: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="协议扩展配置JSON")
    pre_script: Mapped[str | None] = mapped_column(Text, nullable=True, comment="前置脚本")
    post_script: Mapped[str | None] = mapped_column(Text, nullable=True, comment="后置脚本")
    timeout_sec: Mapped[int] = mapped_column(Integer, nullable=False, default=30, comment="超时秒数")
    follow_redirects: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, comment="是否跟随重定向"
    )
    request_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="draft", comment="状态: draft/active/deprecated"
    )
    priority: Mapped[str] = mapped_column(String(16), nullable=False, default="P2", comment="优先级")
