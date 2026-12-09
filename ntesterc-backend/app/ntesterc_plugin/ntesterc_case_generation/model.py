# @author: ntesterc

from sqlalchemy import JSON, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class CaseGenerationTaskModel(ModelMixin, UserMixin):
    """用例生成任务"""

    __tablename__: str = "case_generation_task"
    __table_args__ = ({"comment": "用例生成任务表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("project_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    requirement_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_requirement.id", ondelete="SET NULL"),
        nullable=True,
        comment="关联需求ID",
    )
    module_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_test_case_module.id", ondelete="SET NULL"),
        nullable=True,
        comment="采纳目标模块ID",
    )
    title: Mapped[str] = mapped_column(String(256), nullable=False, comment="任务标题")
    test_type: Mapped[str] = mapped_column(String(32), nullable=False, default="web", comment="测试类型")
    source_type: Mapped[str] = mapped_column(String(32), nullable=False, default="text", comment="来源类型")
    source_text: Mapped[str | None] = mapped_column(Text, nullable=True, comment="需求文本")
    source_file_name: Mapped[str | None] = mapped_column(String(256), nullable=True, comment="源文件名")
    source_file_path: Mapped[str | None] = mapped_column(String(512), nullable=True, comment="源文件路径")
    task_status: Mapped[str] = mapped_column(String(32), nullable=False, default="pending", comment="任务状态")
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True, comment="失败原因")
    ai_model: Mapped[str | None] = mapped_column(String(128), nullable=True, comment="使用的AI模型")
    knowledge_dataset_ids: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="知识库数据集ID")
    case_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="生成用例数")
    adopted_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="已采纳数")


class CaseGenerationDraftModel(ModelMixin, UserMixin):
    """用例生成草稿（待审核）"""

    __tablename__: str = "case_generation_draft"
    __table_args__ = ({"comment": "用例生成草稿表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    task_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("case_generation_task.id", ondelete="CASCADE"),
        nullable=False,
        comment="任务ID",
    )
    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("project_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    title: Mapped[str] = mapped_column(String(256), nullable=False, comment="用例标题")
    code_suggestion: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="建议编码")
    priority: Mapped[str] = mapped_column(String(16), nullable=False, default="P2", comment="优先级")
    category: Mapped[str] = mapped_column(String(32), nullable=False, default="positive", comment="用例类别")
    test_type: Mapped[str] = mapped_column(String(32), nullable=False, default="web", comment="测试类型")
    preconditions: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="前置条件JSON")
    steps: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="步骤JSON")
    expected_result: Mapped[str | None] = mapped_column(Text, nullable=True, comment="预期结果")
    tags: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="标签JSON")
    content: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="完整内容JSON")
    draft_status: Mapped[str] = mapped_column(String(32), nullable=False, default="pending", comment="草稿状态")
    adopted_case_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_test_case.id", ondelete="SET NULL"),
        nullable=True,
        comment="采纳后的项目用例ID",
    )
    adopted_target: Mapped[str | None] = mapped_column(String(32), nullable=True, comment="采纳目标")
    adopted_ref_id: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="采纳目标用例ID")
