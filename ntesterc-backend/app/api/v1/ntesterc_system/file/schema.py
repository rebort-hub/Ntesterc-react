# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
import os
from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


def resolve_display_folder(folder: str, storage_key: str) -> str:
    """根据 folder 或 storage_key 推导展示用目录路径"""
    if folder:
        return folder
    if not storage_key:
        return ""
    parent = os.path.dirname(storage_key.replace("\\", "/"))
    return parent if parent != "." else ""


class FileOutSchema(BaseSchema, UserBySchema):
    """文件响应模型"""

    name: str = Field(..., description="原始文件名")
    storage_key: str = Field(..., description="存储 key")
    url: str = Field(..., description="访问 URL")
    size: int = Field(default=0, description="文件大小(字节)")
    file_type: str = Field(default="other", description="文件类型")
    mime_type: str | None = Field(default=None, description="MIME 类型")
    extension: str | None = Field(default=None, description="文件扩展名")
    file_hash: str | None = Field(default=None, description="文件 MD5")
    storage_type: str = Field(default="local", description="存储类型")
    folder: str = Field(default="", description="文件夹路径")
    uploader_name: str | None = Field(default=None, description="上传者名称")

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="after")
    def fill_display_folder(self) -> "FileOutSchema":
        self.folder = resolve_display_folder(self.folder, self.storage_key)
        return self


class FileUploadOutSchema(BaseModel):
    """上传响应模型"""

    id: int = Field(..., description="文件 ID")
    name: str = Field(..., description="原始文件名")
    url: str = Field(..., description="访问 URL")
    storage_key: str = Field(..., description="存储 key")
    size: int = Field(..., description="文件大小")
    file_type: str = Field(..., description="文件类型")


class BatchUploadOutSchema(BaseModel):
    """批量上传响应模型"""

    success: list[FileUploadOutSchema] = Field(default_factory=list, description="成功列表")
    errors: list[dict] = Field(default_factory=list, description="失败列表")


class FileDeleteBatchSchema(BaseModel):
    """批量删除文件模型"""

    ids: list[int] = Field(..., min_length=1, description="文件 ID 列表")


class FileCreateDirSchema(BaseModel):
    """创建文件夹模型"""

    parent_path: str = Field(default="", description="父目录路径（相对存储根目录）")
    dir_name: str = Field(..., description="目录名称", max_length=255)


class FileMoveSchema(BaseModel):
    """移动文件模型"""

    id: int = Field(..., description="文件 ID")
    target_folder: str = Field(..., description="目标文件夹路径")


class FileStatisticsSchema(BaseModel):
    """文件统计模型"""

    total_count: int = Field(default=0, description="文件总数")
    total_size: int = Field(default=0, description="文件总大小")
    type_stats: list[dict] = Field(default_factory=list, description="按类型统计")
    storage_stats: list[dict] = Field(default_factory=list, description="按存储类型统计")


class StorageConfigOutSchema(BaseModel):
    """存储配置响应模型"""

    storage_type: str = Field(default="local", description="当前存储类型")
    max_size: int = Field(default=100, description="单文件大小限制(MB)")
    allowed_extensions: list[str] = Field(default_factory=list, description="允许的扩展名")


class StorageConfigUpdateSchema(BaseModel):
    """存储配置更新模型"""

    storage_type: str | None = Field(default=None, description="存储类型")
    max_size: int | None = Field(default=None, description="单文件大小限制(MB)")
    allowed_extensions: str | None = Field(default=None, description="允许的扩展名，逗号分隔")
    upload_local_path: str | None = Field(default=None, description="本地存储路径")
    upload_url_prefix: str | None = Field(default=None, description="访问 URL 前缀")
    aliyun_oss_access_key: str | None = Field(default=None, description="阿里云 AccessKey")
    aliyun_oss_secret_key: str | None = Field(default=None, description="阿里云 SecretKey")
    aliyun_oss_bucket: str | None = Field(default=None, description="阿里云 Bucket")
    aliyun_oss_endpoint: str | None = Field(default=None, description="阿里云 Endpoint")
    aliyun_oss_domain: str | None = Field(default=None, description="阿里云自定义域名")
    tencent_cos_secret_id: str | None = Field(default=None, description="腾讯云 SecretId")
    tencent_cos_secret_key: str | None = Field(default=None, description="腾讯云 SecretKey")
    tencent_cos_bucket: str | None = Field(default=None, description="腾讯云 Bucket")
    tencent_cos_region: str | None = Field(default=None, description="腾讯云 Region")
    tencent_cos_domain: str | None = Field(default=None, description="腾讯云自定义域名")
    qiniu_access_key: str | None = Field(default=None, description="七牛云 AccessKey")
    qiniu_secret_key: str | None = Field(default=None, description="七牛云 SecretKey")
    qiniu_bucket: str | None = Field(default=None, description="七牛云 Bucket")
    qiniu_domain: str | None = Field(default=None, description="七牛云域名")
    minio_endpoint: str | None = Field(default=None, description="MinIO 地址")
    minio_access_key: str | None = Field(default=None, description="MinIO AccessKey")
    minio_secret_key: str | None = Field(default=None, description="MinIO SecretKey")
    minio_bucket: str | None = Field(default=None, description="MinIO Bucket")
    minio_secure: str | None = Field(default=None, description="MinIO 是否启用 HTTPS")


class FileQueryParam:
    """文件查询参数"""

    def __init__(
        self,
        name: str | None = Query(None, description="文件名"),
        file_type: str | None = Query(None, description="文件类型"),
        folder: str | None = Query(None, description="文件夹"),
        storage_type: str | None = Query(None, description="存储类型"),
        created_time: list[DateTimeStr] | None = Query(
            None,
            description="创建时间范围",
            examples=["2025-01-01 00:00:00", "2025-12-31 23:59:59"],
        ),
    ) -> None:
        if name:
            self.name = (QueueEnum.like.value, name)
        if file_type:
            self.file_type = file_type
        if folder is not None:
            self.folder = folder
        if storage_type:
            self.storage_type = storage_type
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
