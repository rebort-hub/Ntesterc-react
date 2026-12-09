# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr
from app.ntesterc_utils.xss_util import sanitize_html

MAX_ATTACHMENTS = 20
MAX_CONTENT_LENGTH = 20000


class CommentAttachmentSchema(BaseModel):
    """评论附件"""

    model_config = ConfigDict(extra="ignore")

    name: str = Field(..., max_length=255, description="存储文件名")
    origin_name: str = Field(..., max_length=255, description="原始文件名")
    url: str = Field(..., max_length=1024, description="访问地址")
    path: str | None = Field(default=None, max_length=1024, description="相对存储路径")
    size: int | None = Field(default=None, ge=0, description="文件大小(字节)")
    content_type: str | None = Field(default=None, max_length=128, description="MIME类型")


class CommentAuthorSchema(BaseModel):
    """评论作者摘要"""

    model_config = ConfigDict(from_attributes=True)

    id: int | None = Field(default=None, description="用户ID")
    name: str | None = Field(default=None, description="昵称")
    username: str | None = Field(default=None, description="用户名")
    avatar: str | None = Field(default=None, description="头像URL")


class CommentCreateSchema(BaseModel):
    """创建评论 / 回复"""

    entity_type: str = Field(..., max_length=64, description="业务实体类型")
    entity_id: int = Field(..., ge=1, description="业务实体ID")
    parent_id: int | None = Field(default=None, description="父评论ID")
    content: str = Field(..., description="评论内容")
    attachments: list[CommentAttachmentSchema] = Field(
        default_factory=list, description="附件列表"
    )
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="备注")

    @field_validator("entity_type")
    @classmethod
    def _normalize_entity_type(cls, value: str) -> str:
        value = (value or "").strip().lower()
        if not value:
            raise ValueError("业务实体类型不能为空")
        if not value.replace("_", "").isalnum():
            raise ValueError("业务实体类型仅支持字母、数字与下划线")
        return value

    @field_validator("content")
    @classmethod
    def _sanitize_content(cls, value: str) -> str:
        cleaned = sanitize_html(value or "")
        if len(cleaned) > MAX_CONTENT_LENGTH:
            raise ValueError(f"评论内容过长，最多 {MAX_CONTENT_LENGTH} 字符")
        return cleaned

    @field_validator("attachments")
    @classmethod
    def _validate_attachments(
        cls, value: list[CommentAttachmentSchema]
    ) -> list[CommentAttachmentSchema]:
        if len(value) > MAX_ATTACHMENTS:
            raise ValueError(f"附件数量不能超过 {MAX_ATTACHMENTS} 个")
        return value

    @model_validator(mode="after")
    def _require_content_or_attachments(self):
        plain = (self.content or "").replace("&nbsp;", " ").strip()
        empty = (not plain) or plain in {"<p></p>", "<p><br></p>", "<br>", "<br/>"}
        if empty and not self.attachments:
            raise ValueError("请输入评论内容或上传附件")
        if empty and self.attachments:
            self.content = "<p>（见附件）</p>"
        return self


class CommentUpdateSchema(BaseModel):
    """更新评论"""

    content: str = Field(..., description="评论内容")
    attachments: list[CommentAttachmentSchema] = Field(
        default_factory=list, description="附件列表"
    )
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="备注")

    @field_validator("content")
    @classmethod
    def _sanitize_content(cls, value: str) -> str:
        cleaned = sanitize_html(value or "")
        if len(cleaned) > MAX_CONTENT_LENGTH:
            raise ValueError(f"评论内容过长，最多 {MAX_CONTENT_LENGTH} 字符")
        return cleaned

    @field_validator("attachments")
    @classmethod
    def _validate_attachments(
        cls, value: list[CommentAttachmentSchema]
    ) -> list[CommentAttachmentSchema]:
        if len(value) > MAX_ATTACHMENTS:
            raise ValueError(f"附件数量不能超过 {MAX_ATTACHMENTS} 个")
        return value

    @model_validator(mode="after")
    def _require_content_or_attachments(self):
        plain = (self.content or "").replace("&nbsp;", " ").strip()
        empty = (not plain) or plain in {"<p></p>", "<p><br></p>", "<br>", "<br/>"}
        if empty and not self.attachments:
            raise ValueError("请输入评论内容或上传附件")
        if empty and self.attachments:
            self.content = "<p>（见附件）</p>"
        return self


class CommentOutSchema(BaseSchema, UserBySchema):
    """评论输出"""

    model_config = ConfigDict(from_attributes=True)

    entity_type: str = Field(..., description="业务实体类型")
    entity_id: int = Field(..., description="业务实体ID")
    parent_id: int | None = Field(default=None, description="父评论ID")
    root_id: int | None = Field(default=None, description="根评论ID")
    content: str = Field(..., description="评论内容")
    attachments: list[CommentAttachmentSchema] = Field(
        default_factory=list, description="附件列表"
    )
    author: CommentAuthorSchema | None = Field(default=None, description="作者信息")
    reply_to: CommentAuthorSchema | None = Field(default=None, description="被回复人")
    replies: list["CommentOutSchema"] = Field(default_factory=list, description="子回复")
    can_edit: bool = Field(default=False, description="当前用户是否可编辑")
    can_delete: bool = Field(default=False, description="当前用户是否可删除")


class CommentTreeOutSchema(BaseModel):
    """实体评论树"""

    model_config = ConfigDict(from_attributes=True)

    entity_type: str
    entity_id: int
    total: int = 0
    items: list[CommentOutSchema] = Field(default_factory=list)


class CommentUploadOutSchema(BaseModel):
    """评论附件上传结果"""

    name: str
    origin_name: str
    url: str
    path: str | None = None
    size: int | None = None
    content_type: str | None = None


class CommentQueryParam:
    """评论查询参数"""

    def __init__(
        self,
        entity_type: str | None = Query(None, description="业务实体类型"),
        entity_id: int | None = Query(None, description="业务实体ID"),
        parent_id: int | None = Query(None, description="父评论ID"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.entity_type = (QueueEnum.eq.value, entity_type)
        self.entity_id = (QueueEnum.eq.value, entity_id)
        self.parent_id = (QueueEnum.eq.value, parent_id)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))


class CommentListQuery(BaseModel):
    """按实体拉取评论树的查询"""

    entity_type: str = Field(..., description="业务实体类型")
    entity_id: int = Field(..., ge=1, description="业务实体ID")

    @model_validator(mode="after")
    def _normalize(self):
        self.entity_type = self.entity_type.strip().lower()
        if not self.entity_type:
            raise ValueError("业务实体类型不能为空")
        return self
