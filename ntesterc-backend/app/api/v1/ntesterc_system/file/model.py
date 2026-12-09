# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from sqlalchemy import BigInteger, String
from sqlalchemy.orm import Mapped, mapped_column
from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class FileType:
    """文件类型常量"""

    IMAGE = "image"
    DOCUMENT = "document"
    VIDEO = "video"
    AUDIO = "audio"
    ARCHIVE = "archive"
    OTHER = "other"


FILE_TYPE_MAP = {
    "jpg": FileType.IMAGE,
    "jpeg": FileType.IMAGE,
    "png": FileType.IMAGE,
    "gif": FileType.IMAGE,
    "bmp": FileType.IMAGE,
    "webp": FileType.IMAGE,
    "svg": FileType.IMAGE,
    "ico": FileType.IMAGE,
    "doc": FileType.DOCUMENT,
    "docx": FileType.DOCUMENT,
    "xls": FileType.DOCUMENT,
    "xlsx": FileType.DOCUMENT,
    "ppt": FileType.DOCUMENT,
    "pptx": FileType.DOCUMENT,
    "pdf": FileType.DOCUMENT,
    "txt": FileType.DOCUMENT,
    "md": FileType.DOCUMENT,
    "csv": FileType.DOCUMENT,
    "mp4": FileType.VIDEO,
    "avi": FileType.VIDEO,
    "mov": FileType.VIDEO,
    "wmv": FileType.VIDEO,
    "flv": FileType.VIDEO,
    "mkv": FileType.VIDEO,
    "mp3": FileType.AUDIO,
    "wav": FileType.AUDIO,
    "flac": FileType.AUDIO,
    "aac": FileType.AUDIO,
    "ogg": FileType.AUDIO,
    "zip": FileType.ARCHIVE,
    "rar": FileType.ARCHIVE,
    "7z": FileType.ARCHIVE,
    "tar": FileType.ARCHIVE,
    "gz": FileType.ARCHIVE,
}


def get_file_type(filename: str) -> str:
    """根据文件名获取文件类型"""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    return FILE_TYPE_MAP.get(ext, FileType.OTHER)


class SystemFileModel(ModelMixin, UserMixin):
    """系统文件表"""

    __tablename__: str = "sys_file"
    __table_args__: dict[str, str] = {"comment": "系统文件表"}
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    name: Mapped[str] = mapped_column(String(255), nullable=False, comment="原始文件名")
    storage_key: Mapped[str] = mapped_column(String(500), nullable=False, comment="存储 key")
    url: Mapped[str] = mapped_column(String(1000), nullable=False, comment="访问 URL")
    size: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False, comment="文件大小(字节)")
    file_type: Mapped[str] = mapped_column(
        String(20), default=FileType.OTHER, nullable=False, comment="文件类型"
    )
    mime_type: Mapped[str | None] = mapped_column(String(100), nullable=True, comment="MIME 类型")
    extension: Mapped[str | None] = mapped_column(String(20), nullable=True, comment="文件扩展名")
    file_hash: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="文件 MD5")
    storage_type: Mapped[str] = mapped_column(
        String(20), default="local", nullable=False, comment="存储类型"
    )
    folder: Mapped[str] = mapped_column(String(255), default="", nullable=False, comment="文件夹路径")
    uploader_name: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="上传者名称")
