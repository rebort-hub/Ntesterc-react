# @author: ntesterc

from sqlalchemy import JSON, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoTestCaseModel(ModelMixin, UserMixin):
    """接口用例表"""

    __tablename__: str = "apitest_test_case"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_apitest_test_case_code"),
        {"comment": "接口自动化用例表"},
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
    request_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("apitest_request.id", ondelete="SET NULL"),
        nullable=True,
        comment="关联接口ID",
    )
    name: Mapped[str] = mapped_column(String(256), nullable=False, comment="用例名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="用例编码")
    api_path: Mapped[str] = mapped_column(String(512), nullable=False, default="/", comment="接口路径")
    method: Mapped[str] = mapped_column(String(16), nullable=False, default="GET", comment="HTTP方法")
    priority: Mapped[str] = mapped_column(String(16), nullable=False, default="P2", comment="优先级")
    case_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="draft", comment="用例状态"
    )
    owner: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="负责人")
    tags: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="标签")
    remark: Mapped[str | None] = mapped_column(Text, nullable=True, comment="备注")
    case_config: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="用例扩展配置JSON")
