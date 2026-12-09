# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
import os
from fastapi import UploadFile
from redis.asyncio.client import Redis
from app.ntesterc_config.ntesterc_setting import settings
from app.ntesterc_core.ntesterc_base_schema import DownloadFileSchema, UploadResponseSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_logging import log
from app.integrations.storage.storage import StorageFactory
from app.integrations.storage.storage_config import StorageConfigProvider
from app.integrations.storage import UploadUtil


class FileService:
    """
    通用文件管理服务层
    """

    @classmethod
    async def upload_service(
        cls,
        base_url: str,
        file: UploadFile,
        redis: Redis | None = None,
        upload_type: str = "local",
    ) -> dict:
        """
        上传文件（支持本地及云存储）。

        参数:
        - base_url (str): 基础访问 URL。
        - file (UploadFile): 上传文件对象。
        - redis (Redis | None): Redis 连接，用于读取存储配置。
        - upload_type (str): 兼容旧参数，当 redis 可用时忽略。

        返回:
        - dict: 上传响应字典。
        """
        if redis is not None:
            config = StorageConfigProvider(redis)
            storage = await StorageFactory.create(config)
            result = await storage.upload(file)

            filename = file.filename or result["key"].rsplit("/", 1)[-1]
            file_url = result["url"]
            if file_url.startswith("/"):
                file_url = f"{base_url.rstrip('/')}{file_url}"

            return UploadResponseSchema(
                file_path=result["key"],
                file_name=filename,
                origin_name=file.filename,
                file_url=file_url,
            ).model_dump()

        if upload_type == "local":
            filename, filepath, file_url = await UploadUtil.upload_file(
                file=file, base_url=base_url
            )
        else:
            raise CustomException(msg="上传类型错误，请配置 Redis 以启用云存储")

        return UploadResponseSchema(
            file_path=f"{filepath}",
            file_name=filename,
            origin_name=file.filename,
            file_url=f"{file_url}",
        ).model_dump()

    @staticmethod
    def _validate_download_path(file_path: str) -> str:
        """
        验证下载路径是否安全。

        参数:
        - file_path (str): 文件路径。

        返回:
        - str: 安全的绝对路径。

        异常:
        - CustomException: 当路径不安全时抛出。
        """
        if not file_path:
            raise CustomException(msg="请选择要下载的文件")

        dangerous_patterns = ["../", "..\\", "\0"]
        for pattern in dangerous_patterns:
            if pattern in file_path:
                log.error(f"检测到路径穿越攻击: {file_path}")
                raise CustomException(msg="非法的文件路径")

        upload_root = settings.UPLOAD_FILE_PATH.resolve()
        abs_path = os.path.normpath(os.path.abspath(file_path))

        if not abs_path.startswith(str(upload_root)):
            log.error(f"路径不在上传目录内: {file_path}")
            raise CustomException(msg="非法的文件路径")

        return abs_path

    @classmethod
    async def download_service(cls, file_path: str) -> DownloadFileSchema:
        """
        下载文件。

        参数:
        - file_path (str): 文件路径。

        返回:
        - DownloadFileSchema: 下载文件响应对象。

        异常:
        - CustomException: 当未选择文件或文件不存在时抛出。
        """
        safe_path = cls._validate_download_path(file_path)

        if not UploadUtil.check_file_exists(safe_path):
            raise CustomException(msg="文件不存在")

        file_name = UploadUtil.download_file(safe_path)

        return DownloadFileSchema(
            file_path=safe_path,
            file_name=str(file_name),
        )
