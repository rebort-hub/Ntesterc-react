# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
import json
import os
import re
import shutil
from fastapi import UploadFile
from redis.asyncio.client import Redis
from sqlalchemy import func, select
from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.api.v1.ntesterc_system.params.crud import ParamsCRUD
from app.api.v1.ntesterc_system.params.schema import ParamsOutSchema
from app.ntesterc_common.ntesterc_enums import RedisInitKeyConfig
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_logging import log
from app.integrations.redis import RedisCURD
from app.ntesterc_utils.excel_util import ExcelUtil
from app.integrations.storage.storage import LocalStorage, StorageFactory, StorageType
from app.integrations.storage.storage_config import StorageConfigProvider
from .crud import FileCRUD
from .model import SystemFileModel, get_file_type
from .schema import (
    BatchUploadOutSchema,
    FileCreateDirSchema,
    FileMoveSchema,
    FileOutSchema,
    FileQueryParam,
    FileStatisticsSchema,
    FileUploadOutSchema,
    StorageConfigOutSchema,
    StorageConfigUpdateSchema,
    resolve_display_folder,
)

STORAGE_CONFIG_KEYS = {
    "storage_type": "upload_storage_type",
    "max_size": "upload_max_size",
    "allowed_extensions": "upload_allowed_extensions",
    "upload_local_path": "upload_local_path",
    "upload_url_prefix": "upload_url_prefix",
    "aliyun_oss_access_key": "aliyun_oss_access_key",
    "aliyun_oss_secret_key": "aliyun_oss_secret_key",
    "aliyun_oss_bucket": "aliyun_oss_bucket",
    "aliyun_oss_endpoint": "aliyun_oss_endpoint",
    "aliyun_oss_domain": "aliyun_oss_domain",
    "tencent_cos_secret_id": "tencent_cos_secret_id",
    "tencent_cos_secret_key": "tencent_cos_secret_key",
    "tencent_cos_bucket": "tencent_cos_bucket",
    "tencent_cos_region": "tencent_cos_region",
    "tencent_cos_domain": "tencent_cos_domain",
    "qiniu_access_key": "qiniu_access_key",
    "qiniu_secret_key": "qiniu_secret_key",
    "qiniu_bucket": "qiniu_bucket",
    "qiniu_domain": "qiniu_domain",
    "minio_endpoint": "minio_endpoint",
    "minio_access_key": "minio_access_key",
    "minio_secret_key": "minio_secret_key",
    "minio_bucket": "minio_bucket",
    "minio_secure": "minio_secure",
}


class FileService:
    """文件管理模块服务层"""

    @classmethod
    async def get_file_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        file_obj = await FileCRUD(auth).get_by_id_crud(id=id)
        if not file_obj:
            raise CustomException(msg="文件不存在")
        return FileOutSchema.model_validate(file_obj).model_dump()

    @classmethod
    async def get_file_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: FileQueryParam | None = None,
        order_by: list[dict] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        return await FileCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order_by or [{"id": "desc"}],
            search=search.__dict__ if search else {},
            out_schema=FileOutSchema,
        )

    @classmethod
    async def _validate_upload_file(
        cls, file: UploadFile, config: StorageConfigProvider
    ) -> tuple[str, bytes]:
        if not file.filename:
            raise CustomException(msg="文件名不能为空")

        content = await file.read()
        await file.seek(0)

        max_size = await config.get_int("upload_max_size", 100)
        if len(content) > max_size * 1024 * 1024:
            raise CustomException(msg=f"文件大小超过限制（最大 {max_size}MB）")

        ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
        allowed_extensions = await config.get_list("upload_allowed_extensions")
        if allowed_extensions and ext not in allowed_extensions:
            raise CustomException(msg=f"不支持的文件类型: {ext}")

        return ext, content

    @classmethod
    async def _create_file_record(
        cls,
        auth: AuthSchema,
        file: UploadFile,
        result: dict,
        storage_type: str,
        folder: str,
        ext: str,
    ) -> SystemFileModel:
        uploader_name = auth.user.name if auth.user else None
        record = await FileCRUD(auth).create_record_crud(
            {
                "name": file.filename,
                "storage_key": result["key"],
                "url": result["url"],
                "size": result["size"],
                "file_type": get_file_type(file.filename or ""),
                "mime_type": file.content_type,
                "extension": ext or None,
                "file_hash": result.get("hash"),
                "storage_type": storage_type,
                "folder": folder,
                "uploader_name": uploader_name,
            }
        )
        if not record:
            raise CustomException(msg="保存文件记录失败")
        return record

    @classmethod
    async def upload_service(
        cls,
        auth: AuthSchema,
        redis: Redis,
        file: UploadFile,
        folder: str = "",
    ) -> dict:
        config = StorageConfigProvider(redis)
        ext, _ = await cls._validate_upload_file(file, config)

        storage_type = await config.get("upload_storage_type", StorageType.LOCAL)
        storage = await StorageFactory.create(config)

        try:
            result = await storage.upload(file, folder)
        except Exception as e:
            log.error(f"文件上传失败: {e}")
            raise CustomException(msg=f"上传失败: {e!s}") from e

        record = await cls._create_file_record(
            auth, file, result, storage_type, folder, ext
        )
        return FileUploadOutSchema(
            id=record.id,
            name=record.name,
            url=record.url,
            storage_key=record.storage_key,
            size=record.size,
            file_type=record.file_type,
        ).model_dump()

    @classmethod
    async def batch_upload_service(
        cls,
        auth: AuthSchema,
        redis: Redis,
        files: list[UploadFile],
        folder: str = "",
    ) -> dict:
        config = StorageConfigProvider(redis)
        storage_type = await config.get("upload_storage_type", StorageType.LOCAL)
        storage = await StorageFactory.create(config)

        success: list[dict] = []
        errors: list[dict] = []

        for file in files:
            try:
                ext, _ = await cls._validate_upload_file(file, config)
                result = await storage.upload(file, folder)
                record = await cls._create_file_record(
                    auth, file, result, storage_type, folder, ext
                )
                success.append(
                    FileUploadOutSchema(
                        id=record.id,
                        name=record.name,
                        url=record.url,
                        storage_key=record.storage_key,
                        size=record.size,
                        file_type=record.file_type,
                    ).model_dump()
                )
            except Exception as e:
                errors.append({"name": file.filename or "unknown", "error": str(e)})

        return BatchUploadOutSchema(success=success, errors=errors).model_dump()

    @classmethod
    async def delete_service(cls, auth: AuthSchema, redis: Redis, id: int) -> None:
        file_obj = await FileCRUD(auth).get_by_id_crud(id=id)
        if not file_obj:
            raise CustomException(msg="文件不存在")

        await FileCRUD(auth).delete_crud(ids=[id])

        config = StorageConfigProvider(redis)
        try:
            storage = await StorageFactory.create(config, storage_type=file_obj.storage_type)
            await storage.delete(file_obj.storage_key)
        except Exception as e:
            log.warning(f"删除存储文件失败 id={id}: {e}")

    @classmethod
    async def batch_delete_service(
        cls, auth: AuthSchema, redis: Redis, ids: list[int]
    ) -> None:
        if not ids:
            raise CustomException(msg="删除失败，删除对象不能为空")

        file_objs: list[SystemFileModel] = []
        for file_id in ids:
            file_obj = await FileCRUD(auth).get_by_id_crud(id=file_id)
            if file_obj:
                file_objs.append(file_obj)

        await FileCRUD(auth).delete_crud(ids=ids)

        config = StorageConfigProvider(redis)
        for file_obj in file_objs:
            try:
                storage = await StorageFactory.create(
                    config, storage_type=file_obj.storage_type
                )
                await storage.delete(file_obj.storage_key)
            except Exception as e:
                log.warning(f"删除存储文件失败 id={file_obj.id}: {e}")

    @classmethod
    async def get_statistics_service(cls, auth: AuthSchema) -> dict:
        db = auth.db

        total_count_result = await db.execute(
            select(func.count(SystemFileModel.id)).where(SystemFileModel.is_deleted.is_(False))
        )
        total_count = total_count_result.scalar() or 0

        total_size_result = await db.execute(
            select(func.coalesce(func.sum(SystemFileModel.size), 0)).where(
                SystemFileModel.is_deleted.is_(False)
            )
        )
        total_size = total_size_result.scalar() or 0

        type_stats_result = await db.execute(
            select(SystemFileModel.file_type, func.count(SystemFileModel.id))
            .where(SystemFileModel.is_deleted.is_(False))
            .group_by(SystemFileModel.file_type)
        )
        type_stats = [
            {"file_type": row[0], "count": row[1]} for row in type_stats_result.all()
        ]

        storage_stats_result = await db.execute(
            select(SystemFileModel.storage_type, func.count(SystemFileModel.id))
            .where(SystemFileModel.is_deleted.is_(False))
            .group_by(SystemFileModel.storage_type)
        )
        storage_stats = [
            {"storage_type": row[0], "count": row[1]} for row in storage_stats_result.all()
        ]

        return FileStatisticsSchema(
            total_count=total_count,
            total_size=total_size,
            type_stats=type_stats,
            storage_stats=storage_stats,
        ).model_dump()

    @classmethod
    def _sanitize_dir_name(cls, dir_name: str) -> str:
        safe_name = re.sub(r'[<>:"|?*\x00-\x1f]', "", dir_name.strip())
        safe_name = re.sub(r"\.{2,}", ".", safe_name).strip(". ")
        if not safe_name or ".." in safe_name or "/" in safe_name or "\\" in safe_name:
            raise CustomException(msg="目录名称包含非法字符")
        return safe_name

    @classmethod
    def _normalize_folder_path(cls, folder: str) -> str:
        return folder.strip().strip("/").replace("\\", "/")

    @classmethod
    async def get_file_list_service(
        cls, auth: AuthSchema, search: FileQueryParam | None = None
    ) -> list[dict]:
        objs = await FileCRUD(auth).get_list_crud(
            search=search.__dict__ if search else {},
            order_by=[{"id": "desc"}],
        )
        return [FileOutSchema.model_validate(obj).model_dump() for obj in objs]

    @classmethod
    async def download_file_service(
        cls, auth: AuthSchema, redis: Redis, id: int
    ) -> dict:
        file_obj = await FileCRUD(auth).get_by_id_crud(id=id)
        if not file_obj:
            raise CustomException(msg="文件不存在")

        if file_obj.storage_type == StorageType.LOCAL:
            config = StorageConfigProvider(redis)
            storage = await StorageFactory.create(config, storage_type=StorageType.LOCAL)
            if not isinstance(storage, LocalStorage):
                raise CustomException(msg="本地存储未正确配置")
            file_path = storage.get_file_path(file_obj.storage_key)
            if not file_path.exists():
                raise CustomException(msg="文件不存在")
            return {
                "mode": "file",
                "path": str(file_path),
                "filename": file_obj.name,
            }

        return {
            "mode": "redirect",
            "url": file_obj.url,
            "filename": file_obj.name,
        }

    @classmethod
    async def export_file_service(cls, file_list: list[dict]) -> bytes:
        mapping_dict = {
            "name": "文件名",
            "file_type": "文件类型",
            "size": "文件大小",
            "storage_type": "存储类型",
            "folder": "文件夹",
            "uploader_name": "上传者",
            "created_time": "上传时间",
            "url": "访问地址",
        }
        export_data = []
        for item in file_list:
            row = item.copy()
            size = row.get("size") or 0
            if size >= 1024 * 1024:
                row["size"] = f"{size / (1024 * 1024):.2f} MB"
            elif size >= 1024:
                row["size"] = f"{size / 1024:.2f} KB"
            else:
                row["size"] = f"{size} B"
            row["folder"] = resolve_display_folder(
                row.get("folder") or "", row.get("storage_key") or ""
            )
            export_data.append(row)
        return ExcelUtil.export_list2excel(list_data=export_data, mapping_dict=mapping_dict)

    @classmethod
    async def create_directory_service(
        cls, redis: Redis, data: FileCreateDirSchema
    ) -> None:
        config = StorageConfigProvider(redis)
        storage_type = await config.get("upload_storage_type", StorageType.LOCAL)
        if storage_type != StorageType.LOCAL:
            raise CustomException(msg="仅本地存储支持创建文件夹")

        storage = await StorageFactory.create(config, storage_type=StorageType.LOCAL)
        if not isinstance(storage, LocalStorage):
            raise CustomException(msg="本地存储未正确配置")

        safe_dir_name = cls._sanitize_dir_name(data.dir_name)
        parent_path = cls._normalize_folder_path(data.parent_path)
        target_dir = (
            storage.base_path / parent_path / safe_dir_name
            if parent_path
            else storage.base_path / safe_dir_name
        )
        target_dir_abs = os.path.normpath(os.path.abspath(target_dir))
        base_abs = os.path.normpath(os.path.abspath(storage.base_path))
        if not target_dir_abs.startswith(base_abs + os.sep) and target_dir_abs != base_abs:
            raise CustomException(msg="目标路径不在允许范围内")
        if target_dir.exists():
            raise CustomException(msg="目录已存在")
        target_dir.mkdir(parents=True, exist_ok=False)

    @classmethod
    async def move_file_service(
        cls, auth: AuthSchema, redis: Redis, data: FileMoveSchema
    ) -> None:
        file_obj = await FileCRUD(auth).get_by_id_crud(id=data.id)
        if not file_obj:
            raise CustomException(msg="文件不存在")

        target_folder = cls._normalize_folder_path(data.target_folder)
        filename = os.path.basename(file_obj.storage_key.replace("\\", "/"))
        new_key = f"{target_folder}/{filename}" if target_folder else filename

        if file_obj.storage_type != StorageType.LOCAL:
            raise CustomException(msg="当前仅支持移动本地存储文件")

        config = StorageConfigProvider(redis)
        storage = await StorageFactory.create(config, storage_type=StorageType.LOCAL)
        if not isinstance(storage, LocalStorage):
            raise CustomException(msg="本地存储未正确配置")

        old_path = storage.get_file_path(file_obj.storage_key)
        new_path = storage.get_file_path(new_key)
        if not old_path.exists():
            raise CustomException(msg="源文件不存在")
        if new_path.exists():
            raise CustomException(msg="目标路径已存在同名文件")

        new_path.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(old_path), str(new_path))

        new_url = await storage.get_url(new_key)
        await FileCRUD(auth).update_record_crud(
            id=file_obj.id,
            data={
                "storage_key": new_key,
                "url": new_url,
                "folder": target_folder,
            },
        )

    @classmethod
    async def get_storage_config_service(cls, redis: Redis) -> dict:
        config = StorageConfigProvider(redis)
        return StorageConfigOutSchema(
            storage_type=await config.get("upload_storage_type", StorageType.LOCAL),
            max_size=await config.get_int("upload_max_size", 100),
            allowed_extensions=await config.get_list("upload_allowed_extensions"),
        ).model_dump()

    @classmethod
    async def get_storage_config_detail_service(cls, redis: Redis) -> dict:
        config = StorageConfigProvider(redis)
        detail: dict[str, str | int | bool | list[str]] = {
            "storage_type": await config.get("upload_storage_type", StorageType.LOCAL),
            "max_size": await config.get_int("upload_max_size", 100),
            "allowed_extensions": ",".join(
                await config.get_list("upload_allowed_extensions")
            ),
        }
        for field, config_key in STORAGE_CONFIG_KEYS.items():
            if field in detail:
                continue
            if field == "minio_secure":
                detail[field] = await config.get("minio_secure", "false")
            else:
                detail[field] = await config.get(config_key, "")
        return detail

    @classmethod
    async def _sync_param_to_redis(cls, redis: Redis, config_obj) -> None:
        redis_key = f"{RedisInitKeyConfig.SYSTEM_CONFIG.key}:{config_obj.config_key}"
        out = ParamsOutSchema.model_validate(config_obj)
        value = json.dumps(out.model_dump(mode="json"), ensure_ascii=False)
        result = await RedisCURD(redis).set(key=redis_key, value=value, expire=None)
        if not result:
            raise CustomException(msg="同步配置到缓存失败")

    @classmethod
    async def update_storage_config_service(
        cls,
        auth: AuthSchema,
        redis: Redis,
        data: StorageConfigUpdateSchema,
    ) -> dict:
        payload = data.model_dump(exclude_none=True)
        if not payload:
            raise CustomException(msg="未提供需要更新的配置")

        params_crud = ParamsCRUD(auth)
        for field, value in payload.items():
            config_key = STORAGE_CONFIG_KEYS.get(field)
            if not config_key:
                continue
            config_obj = await params_crud.get_obj_by_key_crud(key=config_key)
            if not config_obj:
                raise CustomException(msg=f"配置键 {config_key} 不存在")
            updated = await params_crud.update(
                id=config_obj.id,
                data={"config_value": str(value)},
            )
            if updated:
                await cls._sync_param_to_redis(redis, updated)

        return await cls.get_storage_config_detail_service(redis)
