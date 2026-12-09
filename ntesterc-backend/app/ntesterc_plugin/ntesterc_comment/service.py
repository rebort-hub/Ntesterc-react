# @author: ntesterc

from datetime import datetime
from pathlib import Path
from typing import Any
import aiofiles
from fastapi import UploadFile
from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_config.ntesterc_setting import settings
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_logging import log
from app.integrations.storage import UploadUtil
from .crud import CommentCRUD
from .model import CommentModel
from .schema import (
    CommentAttachmentSchema,
    CommentAuthorSchema,
    CommentCreateSchema,
    CommentOutSchema,
    CommentTreeOutSchema,
    CommentUpdateSchema,
    CommentUploadOutSchema,
)

# 评论附件白名单
COMMENT_ALLOWED_EXTENSIONS = {
    ".gif",
    ".jpg",
    ".jpeg",
    ".png",
    ".ico",
    ".svg",
    ".webp",
    ".bmp",
    ".xls",
    ".xlsx",
    ".doc",
    ".docx",
    ".pdf",
    ".txt",
    ".csv",
    ".zip",
    ".mp4",
    ".webm",
    ".mov",
}
COMMENT_MAX_FILE_SIZE = 200 * 1024 * 1024  # 录屏允许更大体积
COMMENT_VIDEO_EXTENSIONS = {".mp4", ".webm", ".mov"}


class CommentService:
    """平台评论服务层"""

    @classmethod
    def _author_from_user(cls, user: Any | None) -> CommentAuthorSchema | None:
        if not user:
            return None
        return CommentAuthorSchema(
            id=getattr(user, "id", None),
            name=getattr(user, "name", None),
            username=getattr(user, "username", None),
            avatar=getattr(user, "avatar", None),
        )

    @classmethod
    def _normalize_attachment_url(cls, url: str | None, path: str | None = None) -> str:
        """修复历史错误"""
        candidates = [url or "", path or ""]
        for raw in candidates:
            if not raw:
                continue
            normalized = raw.replace("\\", "/")
            while "//" in normalized:
                normalized = normalized.replace("//", "/")
            lower = normalized.lower()
            marker = "/static/"
            idx = lower.find(marker)
            if idx >= 0:
                return normalized[idx:]
            idx = lower.find("static/")
            if idx >= 0:
                return "/" + normalized[idx:]
        fallback = (url or path or "").replace("\\", "/")
        while "//" in fallback:
            fallback = fallback.replace("//", "/")
        return fallback

    @classmethod
    def _attachments_of(cls, obj: CommentModel) -> list[CommentAttachmentSchema]:
        raw = obj.attachments or []
        if not isinstance(raw, list):
            return []
        result: list[CommentAttachmentSchema] = []
        for item in raw:
            if isinstance(item, dict):
                try:
                    data = dict(item)
                    data["url"] = cls._normalize_attachment_url(
                        data.get("url"), data.get("path")
                    )
                    if data.get("path"):
                        data["path"] = str(data["path"]).replace("\\", "/")
                    result.append(CommentAttachmentSchema.model_validate(data))
                except Exception:
                    continue
        return result

    @classmethod
    def _can_mutate(cls, auth: AuthSchema, obj: CommentModel) -> bool:
        if not auth.user:
            return False
        if getattr(auth.user, "is_superuser", False):
            return True
        return obj.created_id == auth.user.id

    @classmethod
    def _out(
        cls,
        obj: CommentModel,
        auth: AuthSchema,
        *,
        reply_to: CommentAuthorSchema | None = None,
        replies: list[CommentOutSchema] | None = None,
    ) -> CommentOutSchema:
        can = cls._can_mutate(auth, obj)
        return CommentOutSchema(
            id=obj.id,
            uuid=obj.uuid,
            status=obj.status,
            description=obj.description,
            created_time=obj.created_time,
            updated_time=obj.updated_time,
            is_deleted=obj.is_deleted,
            deleted_time=obj.deleted_time,
            created_id=obj.created_id,
            updated_id=obj.updated_id,
            deleted_id=obj.deleted_id,
            created_by=None,
            updated_by=None,
            deleted_by=None,
            entity_type=obj.entity_type,
            entity_id=obj.entity_id,
            parent_id=obj.parent_id,
            root_id=obj.root_id,
            content=obj.content or "",
            attachments=cls._attachments_of(obj),
            author=cls._author_from_user(obj.created_by),
            reply_to=reply_to,
            replies=replies or [],
            can_edit=can,
            can_delete=can,
        )

    @classmethod
    async def get_tree_service(
        cls, auth: AuthSchema, entity_type: str, entity_id: int
    ) -> dict:
        entity_type = (entity_type or "").strip().lower()
        if not entity_type or entity_id < 1:
            raise CustomException(msg="实体参数无效")

        rows = await CommentCRUD(auth).get_obj_list_crud(
            search={
                "entity_type": ("eq", entity_type),
                "entity_id": ("eq", entity_id),
            },
            order_by=[{"created_time": "asc"}, {"id": "asc"}],
        )
        by_id: dict[int, CommentModel] = {row.id: row for row in rows}
        children_map: dict[int | None, list[CommentModel]] = {}
        for row in rows:
            children_map.setdefault(row.parent_id, []).append(row)

        def build_node(node: CommentModel) -> CommentOutSchema:
            parent = by_id.get(node.parent_id) if node.parent_id else None
            reply_to = cls._author_from_user(parent.created_by) if parent else None
            child_outs = [build_node(child) for child in children_map.get(node.id, [])]
            return cls._out(node, auth, reply_to=reply_to, replies=child_outs)

        roots = children_map.get(None, [])
        items = [build_node(root) for root in roots]
        return CommentTreeOutSchema(
            entity_type=entity_type,
            entity_id=entity_id,
            total=len(rows),
            items=items,
        ).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await CommentCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="评论不存在")
        parent = None
        if obj.parent_id:
            parent = await CommentCRUD(auth).get_obj_by_id_crud(id=obj.parent_id)
        reply_to = cls._author_from_user(parent.created_by) if parent else None
        return cls._out(obj, auth, reply_to=reply_to).model_dump()

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: CommentCreateSchema) -> dict:
        root_id: int | None = None
        parent_id = data.parent_id
        if parent_id is not None:
            parent = await CommentCRUD(auth).get_obj_by_id_crud(id=parent_id)
            if not parent:
                raise CustomException(msg="被回复的评论不存在")
            if parent.entity_type != data.entity_type or parent.entity_id != data.entity_id:
                raise CustomException(msg="回复目标与当前业务实体不匹配")
            root_id = parent.root_id or parent.id

        payload = {
            "entity_type": data.entity_type,
            "entity_id": data.entity_id,
            "parent_id": parent_id,
            "root_id": root_id,
            "content": data.content,
            "attachments": [item.model_dump() for item in data.attachments],
            "status": data.status,
            "description": data.description,
        }
        obj = await CommentCRUD(auth).create_obj_crud(data=payload)
        if not obj:
            raise CustomException(msg="发表评论失败")
        # 根评论 root_id 指向自身，便于后续归并
        if obj.parent_id is None and obj.root_id is None:
            obj = await CommentCRUD(auth).update_obj_crud(
                id=obj.id, data={"root_id": obj.id}
            )
        refreshed = await CommentCRUD(auth).get_obj_by_id_crud(id=obj.id)
        if not refreshed:
            raise CustomException(msg="发表评论失败")
        parent = None
        if refreshed.parent_id:
            parent = await CommentCRUD(auth).get_obj_by_id_crud(id=refreshed.parent_id)
        reply_to = cls._author_from_user(parent.created_by) if parent else None
        return cls._out(refreshed, auth, reply_to=reply_to).model_dump()

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: CommentUpdateSchema) -> dict:
        exist = await CommentCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="评论不存在")
        if not cls._can_mutate(auth, exist):
            raise CustomException(msg="仅作者或管理员可编辑该评论", code=10403, status_code=403)

        obj = await CommentCRUD(auth).update_obj_crud(
            id=id,
            data={
                "content": data.content,
                "attachments": [item.model_dump() for item in data.attachments],
                "status": data.status,
                "description": data.description,
            },
        )
        if not obj:
            raise CustomException(msg="更新评论失败")
        refreshed = await CommentCRUD(auth).get_obj_by_id_crud(id=id)
        if not refreshed:
            raise CustomException(msg="更新评论失败")
        parent = None
        if refreshed.parent_id:
            parent = await CommentCRUD(auth).get_obj_by_id_crud(id=refreshed.parent_id)
        reply_to = cls._author_from_user(parent.created_by) if parent else None
        return cls._out(refreshed, auth, reply_to=reply_to).model_dump()

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        crud = CommentCRUD(auth)
        delete_ids: set[int] = set()

        for cid in ids:
            obj = await crud.get_obj_by_id_crud(id=cid)
            if not obj:
                continue
            if not cls._can_mutate(auth, obj):
                raise CustomException(
                    msg="仅作者或管理员可删除该评论", code=10403, status_code=403
                )

            all_entity = await crud.get_obj_list_crud(
                search={
                    "entity_type": ("eq", obj.entity_type),
                    "entity_id": ("eq", obj.entity_id),
                }
            )
            by_parent: dict[int | None, list[CommentModel]] = {}
            for row in all_entity:
                by_parent.setdefault(row.parent_id, []).append(row)

            stack = [obj.id]
            while stack:
                current_id = stack.pop()
                if current_id in delete_ids:
                    continue
                delete_ids.add(current_id)
                for child in by_parent.get(current_id, []):
                    stack.append(child.id)

        if delete_ids:
            await crud.delete_obj_crud(ids=list(delete_ids))

    @classmethod
    def _to_static_url(cls, filepath: Path) -> str:
        """将本地路径转为前端"""
        try:
            rel = filepath.resolve().relative_to(settings.STATIC_ROOT.resolve())
            return f"{settings.STATIC_URL.rstrip('/')}/{rel.as_posix()}"
        except Exception:
            # 兼容 UPLOAD_FILE_PATH 相对 static 的布局
            parts = filepath.as_posix().replace("\\", "/").split("static/", 1)
            if len(parts) == 2:
                return f"{settings.STATIC_URL.rstrip('/')}/{parts[1].lstrip('/')}"
            return f"{settings.STATIC_URL.rstrip('/')}/upload/{filepath.name}"

    @classmethod
    async def upload_service(
        cls, auth: AuthSchema, base_url: str, file: UploadFile
    ) -> dict:
        """
        评论附件上传。
        """
        _ = auth, base_url
        if not file or not file.filename:
            raise CustomException(msg="请选择要上传的文件")

        original_filename = file.filename
        if not UploadUtil.check_path_traversal(original_filename):
            raise CustomException(msg="文件名包含非法字符")

        extension = UploadUtil.get_extension_from_filename(original_filename)
        if not extension:
            raise CustomException(msg="无法识别文件类型")
        ext_lower = extension.lower()
        if UploadUtil.is_dangerous_extension(ext_lower):
            raise CustomException(msg=f"不允许上传此类型的文件: {extension}")
        if ext_lower not in COMMENT_ALLOWED_EXTENSIONS:
            raise CustomException(
                msg=f"文件类型不支持，允许的类型: {', '.join(sorted(COMMENT_ALLOWED_EXTENSIONS))}"
            )

        content = await file.read()
        await file.seek(0)
        size = len(content)
        max_size = COMMENT_MAX_FILE_SIZE if ext_lower in COMMENT_VIDEO_EXTENSIONS else max(
            settings.MAX_FILE_SIZE, 20 * 1024 * 1024
        )
        if size > max_size:
            raise CustomException(
                msg=f"文件大小超过限制，最大允许 {max_size // (1024 * 1024)}MB"
            )

        UploadUtil.validate_file_content_type(content, extension)
        safe_filename = UploadUtil.generate_safe_filename(original_filename, extension)

        dir_path = settings.STATIC_ROOT.joinpath(
            "upload", "comment", datetime.now().strftime("%Y/%m/%d")
        )
        dir_path.mkdir(parents=True, exist_ok=True)
        filepath = dir_path.joinpath(safe_filename)
        if not filepath.resolve().is_relative_to(settings.STATIC_ROOT.resolve()):
            raise CustomException(msg="非法的文件路径")

        async with aiofiles.open(filepath, "wb") as f:
            await f.write(content)

        file_url = cls._to_static_url(filepath)

        rel_path = filepath.resolve().relative_to(settings.STATIC_ROOT.resolve()).as_posix()
        log.info(f"评论附件上传成功: {safe_filename} -> {file_url}")
        return CommentUploadOutSchema(
            name=safe_filename,
            origin_name=original_filename,
            url=file_url,
            path=f"static/{rel_path}",
            size=size,
            content_type=file.content_type
            or (
                "video/mp4"
                if ext_lower == ".mp4"
                else "video/webm"
                if ext_lower == ".webm"
                else None
            ),
        ).model_dump()
