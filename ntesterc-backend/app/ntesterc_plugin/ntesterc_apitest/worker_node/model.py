# @author: ntesterc

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoWorkerNodeModel(ModelMixin, UserMixin):
    """分布式执行节点（Master-Slave）"""

    __tablename__: str = "apitest_worker_node"
    __table_args__ = ({"comment": "接口自动化分布式执行节点表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="节点名称")
    base_url: Mapped[str] = mapped_column(String(512), nullable=False, comment="节点 API 基址")
    node_token: Mapped[str] = mapped_column(String(128), nullable=False, comment="节点通信 Token")
    node_role: Mapped[str] = mapped_column(
        String(16), nullable=False, default="slave", comment="角色: master/slave"
    )
    node_status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="offline", comment="状态: online/offline/busy"
    )
    capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=10, comment="最大并发")
    last_heartbeat_at: Mapped[datetime | None] = mapped_column(
        DateTime, nullable=True, comment="最近心跳时间"
    )
    remark: Mapped[str | None] = mapped_column(Text, nullable=True, comment="备注")
