# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
import os
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal
from urllib.parse import quote_plus
from pydantic_settings import BaseSettings, SettingsConfigDict
from app.ntesterc_common.ntesterc_enums import EnvironmentEnum
from app.ntesterc_config.ntesterc_path_conf import BASE_DIR, ENV_DIR, ENV_FILE


class Settings(BaseSettings):
    """系统配置类"""

    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,  # 区分大小写
    )

    @classmethod
    def settings_customise_sources(
        cls,
        settings_cls,
        init_settings,
        env_settings,
        dotenv_settings,
        file_secret_settings,
    ):
        """优先读取项目 env 文件，避免被系统同名环境变量污染。"""
        return init_settings, dotenv_settings, env_settings, file_secret_settings

    # ================================================= #
    # ******************* 项目环境 ****************** #
    # ================================================= #
    ENVIRONMENT: EnvironmentEnum = EnvironmentEnum.DEV

    # ================================================= #
    # ******************* 服务器配置 ****************** #
    # ================================================= #
    SERVER_HOST: str = "0.0.0.0"  # 允许访问的IP地址
    SERVER_PORT: int = 8001  # 服务端口

    # ================================================= #
    # ******************* API文档配置 ****************** #
    # ================================================= #
    DEBUG: bool = True  # 调试模式
    TITLE: str = "🎉 Ntesterc 🎉 "  # 文档标题
    VERSION: str = "2.1.0"  # 版本号
    DESCRIPTION: str = (
        "基于fastapi和sqlalchemy实现的企业平台。"  # 文档描述
    )
    SUMMARY: str = "接口汇总"  # 文档概述
    DOCS_URL: str = "/docs"  # Swagger UI路径
    REDOC_URL: str = "/redoc"  # ReDoc路径
    LJDOC_URL: str = "/ljdoc"   # LangJin UI路径
    ROOT_PATH: str = "/api/v1"  # API路由前缀

    # ================================================= #
    # ******************** 日志配置 ******************** #
    # ================================================= #
    LOGGER_LEVEL: str = "DEBUG"  # 日志级别

    # ================================================= #
    # ******************** 跨域配置 ******************** #
    # ================================================= #
    CORS_ORIGIN_ENABLE: bool = True  # 是否启用跨域
    ALLOW_ORIGINS: list[str] = ["*"]  # 允许的域名列表
    ALLOW_METHODS: list[str] = ["*"]  # 允许的HTTP方法
    ALLOW_HEADERS: list[str] = ["*"]  # 允许的请求头
    ALLOW_CREDENTIALS: bool = True  # 是否允许携带cookie
    CORS_EXPOSE_HEADERS: list[str] = ["X-Request-ID"]

    # ================================================= #
    # ******************* 登录认证配置 ****************** #
    # ================================================= #
    SECRET_KEY: str = "vgb0tnl9d58+6n-6h-ea&u^1#s0ccp!794=krylxcjq75vzps$"  # JWT密钥
    ALGORITHM: str = "HS256"  # JWT算法
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 30  # access_token过期时间(秒)30 分钟
    REFRESH_TOKEN_EXPIRE_MINUTES: int = 60 * 30 # refresh_token过期时间(秒)30 分钟
    TOKEN_TYPE: str = "bearer"  # token类型
    TOKEN_REQUEST_PATH_EXCLUDE: list[str] = ["api/v1/auth/login"]  # JWT / RBAC 路由白名单
    TOKEN_SLIDING_EXPIRE: bool = True  # 是否启用滑动过期(用户操作时自动续期)
    SSO_KEY: str = "DGM12345dgm12345"
    SSO_CODE_EXPIRE_MINUTES: int = 60 * 60 * 24 * 90
    SIGNATURE_KEY: str = "DGM_2025"
    WECHAT_MP_ENABLE: bool = False  # 是否启用微信公众号扫码登录
    WECHAT_MP_APP_ID: str = ""  # 微信公众号AppID
    WECHAT_MP_APP_SECRET: str = ""  # 微信公众号AppSecret
    WECHAT_MP_TOKEN: str = ""  # 微信公众号服务器配置Token
    WECHAT_MP_AES_KEY: str = ""  # 微信公众号消息加解密Key（可选）
    WECHAT_MP_QRCODE_EXPIRE_SECONDS: int = 300  # 扫码二维码过期时间(秒)
    WECHAT_MP_LOGIN_POLL_EXPIRE_SECONDS: int = 300  # 扫码登录状态过期时间(秒)
    WECHAT_MP_LOGIN_TYPE: str = "微信公众号扫码"  # 登录类型标识

    # ================================================= #
    # ******************** 数据库配置 ******************* #
    # ================================================= #
    SQL_DB_ENABLE: bool = True  # 是否启用数据库
    DATABASE_ECHO: bool | Literal["debug"] = False  # 是否显示SQL日志
    ECHO_POOL: bool | Literal["debug"] = False  # 是否显示连接池日志
    POOL_SIZE: int = 10  # 连接池大小
    MAX_OVERFLOW: int = 20  # 最大溢出连接数
    POOL_TIMEOUT: int = 30  # 连接超时时间(秒)
    POOL_RECYCLE: int = 1800  # 连接回收时间(秒)
    POOL_USE_LIFO: bool = True  # 是否使用LIFO连接池
    POOL_PRE_PING: bool = True  # 是否开启连接预检
    FUTURE: bool = True  # 是否使用SQLAlchemy 2.0特性
    AUTOCOMMIT: bool = False  # 是否自动提交
    AUTOFETCH: bool = False  # 是否自动刷新
    EXPIRE_ON_COMMIT: bool = False  # 是否在提交时过期

    # MySQL/PostgreSQL数据库连接
    DATABASE_TYPE: Literal["mysql", "postgres", "sqlite", "sqlserver"] = "mysql"
    DATABASE_DRIVER: str = "SQL+Server+Native+Client+10.0"
    DATABASE_HOST: str = "localhost"
    DATABASE_PORT: int = 3306
    DATABASE_USER: str = "root"
    DATABASE_PASSWORD: str = "ServBay.dev"
    DATABASE_NAME: str = "ntesterc"

    # ================================================= #
    # ******************** Redis配置 ******************* #
    # ================================================= #
    REDIS_ENABLE: bool = True  # 是否启用Redis
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_DB_NAME: int = 1
    REDIS_USER: str = ""
    REDIS_PASSWORD: str = ""

    # ================================================= #
    # ******************** 验证码配置 ******************* #
    # ================================================= #
    CAPTCHA_ENABLE: bool = True  # 是否启用验证码
    CAPTCHA_EXPIRE_SECONDS: int = 60 * 1  # 验证码过期时间(秒) 1分钟
    CAPTCHA_FONT_SIZE: int = 25  # 字体大小
    CAPTCHA_FONT_PATH: str = "static/assets/font/Arial.ttf"  # 字体路径

    # ================================================= #
    # ******************** 邮件配置 ******************* #
    # ================================================= #
    EMAIL_ENABLE: bool = False  # 是否启用邮件发送（关闭时验证码仅写入日志，便于本地开发）
    EMAIL_SMTP_HOST: str = ""
    EMAIL_SMTP_PORT: int = 465
    EMAIL_SMTP_USER: str = ""
    EMAIL_SMTP_PASSWORD: str = ""
    EMAIL_SMTP_USE_SSL: bool = True
    EMAIL_FROM: str = ""
    FORGET_PASSWORD_CODE_EXPIRE_SECONDS: int = 60 * 10  # 邮箱验证码有效期（秒）
    FORGET_PASSWORD_SEND_INTERVAL_SECONDS: int = 60  # 同一邮箱发码间隔（秒）
    FORGET_PASSWORD_RESET_TOKEN_EXPIRE_SECONDS: int = 60 * 15  # 重置令牌有效期（秒）

    # ================================================= #
    # ***************** 第三方 OAuth 登录（可选）********* #
    # ================================================= #
    # 自动注册用户的默认角色 ID 列表（须与库中角色主键一致）
    OAUTH_DEFAULT_ROLE_IDS: list[int] = [2]
    # 回调异常时回跳的前端地址（与前端实际 /login 一致，含协议与端口）
    OAUTH_FRONTEND_FALLBACK: str = "http://127.0.0.1:5173/login"
    OAUTH_GITHUB_CLIENT_ID: str = ""
    OAUTH_GITHUB_CLIENT_SECRET: str = ""
    OAUTH_GITEE_CLIENT_ID: str = ""
    OAUTH_GITEE_CLIENT_SECRET: str = ""
    OAUTH_WECHAT_OPEN_APP_ID: str = ""
    OAUTH_WECHAT_OPEN_APP_SECRET: str = ""
    OAUTH_QQ_APP_ID: str = ""
    OAUTH_QQ_APP_SECRET: str = ""

    # ================================================= #
    # ******************* 外部 HTTP（httpx）******************* #
    # ================================================= #
    HTTPX_DEFAULT_TIMEOUT: float = 10.0  # 对外请求默认超时（秒），见 app/common/httpx_defaults.py
    IP_LOCATION_ENABLE: bool = True  # 是否启用 IP 归属地查询
    IP2REGION_XDB_PATH: str = ""  # ip2region xdb 路径，为空则自动查找
    IP9_FALLBACK_ENABLE: bool = True  # ip2region 无结果时是否回退 ip9 外网 API

    # ================================================= #
    # ********************* 日志配置 ******************* #
    # ================================================= #
    # 是否额外写入 JSON Lines（loguru ``serialize=True``，与控制台/info.log 同源，便于日志平台采集）
    LOG_JSON_FILE_ENABLE: bool = False
    LOG_JSON_FILE_NAME: str = "app.jsonl"  # 相对 LOG_DIR
    LOG_JSON_RETENTION_DAYS: int = 7  # JSON 文件保留天数（通常比文本日志短）

    OPERATION_LOG_RECORD: bool = True  # 是否记录操作日志
    IGNORE_OPERATION_FUNCTION: list[str] = ["get_captcha_for_login"]  # 忽略记录的函数
    OPERATION_RECORD_METHOD: list[str] = [
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "HEAD",
        "OPTIONS",
    ]  # 需要记录的请求方法

    # ================================================= #
    # ******************* Gzip压缩配置 ******************* #
    # ================================================= #
    GZIP_ENABLE: bool = True  # 是否启用Gzip
    GZIP_MIN_SIZE: int = 1000  # 最小压缩大小(字节)
    GZIP_COMPRESS_LEVEL: int = 9  # 压缩级别(1-9)
    GZIP_EXCLUDE_PATHS: list[str] = [
        "/mcp",
        "/sse",
        "/chat/completions",
        "/messages/stream",
    ]  # 跳过对指定路由的压缩

    # ================================================= #
    # ******************* MCP配置 ******************* #
    # ================================================= #
    MCP_ENABLE: bool = True  # 是否启用MCP
    MCP_INCLUDE_OPERATIONS: list[str] = ["retrieve_agent_knowledge_chunks"]  # MCP开放接口

    # ================================================= #
    # ***************** 静态文件配置 ***************** #
    # ================================================= #
    STATIC_ENABLE: bool = True  # 是否启用静态文件
    STATIC_URL: str = "/static"  # 访问路由
    STATIC_DIR: str = "static"  # 目录名
    STATIC_ROOT: Path = BASE_DIR.joinpath(STATIC_DIR)  # 绝对路径

    # ================================================= #
    # ***************** 动态文件配置 ***************** #
    # ================================================= #
    UPLOAD_FILE_PATH: Path = Path("static/upload")  # 上传目录
    UPLOAD_MACHINE: str = "A"  # 上传机器标识
    ALLOWED_EXTENSIONS: list[str] = [  # 允许的文件类型
        ".gif",
        ".jpg",
        ".jpeg",
        ".png",
        ".ico",
        ".svg",
        ".webp",
        ".xls",
        ".xlsx",
        ".mp4",
        ".webm",
        ".mov",
    ]
    MAX_FILE_SIZE: int = 10 * 1024 * 1024  # 最大文件大小(10MB)；评论录屏走独立更大限额

    # ================================================= #
    # ***************** Swagger配置 ***************** #
    # ================================================= #
    SWAGGER_CSS_URL: str = "static/swagger/swagger-ui/swagger-ui.css"
    SWAGGER_JS_URL: str = "static/swagger/swagger-ui/swagger-ui-bundle.js"
    REDOC_JS_URL: str = "static/swagger/redoc/bundles/redoc.standalone.js"
    CUSTOM_CSS_URL: str = "static/swagger/custom-ui/styles.css"
    CUSTOM_JS_URL: str = "static/swagger/custom-ui/scripts.js"
    FAVICON_URL: str = "static/swagger/favicon.png"

    # ================================================= #
    # ******************* ChromaDB配置 ****************** #
    # ================================================= #
    CHROMA_PERSIST_DIR: str = str(BASE_DIR / "data" / "chroma")  # ChromaDB 持久化目录
    CHROMA_COLLECTION_NAME: str = "knowledge_base"  # ChromaDB 集合名称

    # UI 模型配置 API Key 解密（与前端 VITE_SAAS_SECRET_KEY 一致；代码默认值生效，env 中 SAAS_SECRET_KEY 为历史占位可忽略）
    SASS_SECRET_KEY: str = "a2946e69b8"

    # RAGFlow
    RAGFLOW_API_KEY: str = ""
    RAGFLOW_API_BASE: str = ""
    RAGFLOW_TIMEOUT: int = 30

    # ================================================= #
    # ******************* AI聊天上传配置 ****************** #
    # ================================================= #
    AI_CHAT_UPLOAD_MAX_FILE_COUNT: int = 10
    AI_CHAT_UPLOAD_MAX_FILE_SIZE: int = 10 * 1024 * 1024
    AI_CHAT_UPLOAD_ALLOWED_EXTENSIONS: list[str] = [
        ".pdf",
        ".ppt",
        ".pptx",
        ".doc",
        ".docx",
        ".xls",
        ".xlsx",
        ".jpg",
        ".jpeg",
        ".png",
        ".gif",
        ".bmp",
        ".webp",
        ".tif",
        ".tiff",
        ".mp3",
        ".wav",
        ".m4a",
        ".aac",
        ".ogg",
        ".flac",
        ".html",
        ".htm",
        ".csv",
        ".json",
        ".xml",
        ".txt",
        ".md",
        ".markdown",
        ".zip",
        ".epub",
    ]
    AI_CHAT_UPLOAD_ALLOWED_CONTENT_TYPES: list[str] = [
        "application/pdf",
        "application/vnd.ms-powerpoint",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "image/jpeg",
        "image/png",
        "image/gif",
        "image/bmp",
        "image/webp",
        "image/tiff",
        "audio/mpeg",
        "audio/wav",
        "audio/x-wav",
        "audio/mp4",
        "audio/aac",
        "audio/ogg",
        "audio/flac",
        "text/html",
        "text/csv",
        "application/json",
        "application/xml",
        "text/xml",
        "text/plain",
        "text/markdown",
        "application/zip",
        "application/x-zip-compressed",
        "multipart/x-zip",
        "application/epub+zip",
    ]

    # ================================================= #
    # ******************* 请求限制配置 ****************** #
    # ================================================= #
    REQUEST_LIMITER_REDIS_PREFIX: str = "ntesterc:request_limiter:"
    # HTTP 接口：每个客户端 IP 在 seconds 窗口内最多 times 次（system/common 等路由组共享计数）
    REQUEST_LIMITER_TIMES: int = 100
    REQUEST_LIMITER_SECONDS: int = 10
    # WebSocket 连接限流
    REQUEST_LIMITER_WS_TIMES: int = 10
    REQUEST_LIMITER_WS_SECONDS: int = 5

    # ================================================= #
    # ******************* 重构配置 ******************* #
    # ================================================= #
    @property
    def MIDDLEWARE_LIST(self) -> list[str | None]:
        """
        根据开关组装的中间件类路径列表（未启用的项为 None）。

        返回:
        - list[str | None]: 中间件 import 路径或 None。
        """
        # 中间件列表（注册时逆序叠加：下列第一项在列表中最前，最终位于最外层，优先生效）
        MIDDLEWARES: list[str | None] = [
            "app.ntesterc_core.ntesterc_middlewares.CustomCORSMiddleware" if self.CORS_ORIGIN_ENABLE else None,
            "app.ntesterc_core.ntesterc_middlewares.RequestLogMiddleware" if self.OPERATION_LOG_RECORD else None,
            "app.ntesterc_core.ntesterc_middlewares.CustomGZipMiddleware" if self.GZIP_ENABLE else None,
        ]
        return MIDDLEWARES

    @property
    def EVENT_LIST(self) -> list[str | None]:
        """
        应用启动时加载的全局异步事件模块路径列表。

        返回:
        - list[str | None]: 事件模块路径或 None。
        """
        EVENTS: list[str | None] = [
            "app.integrations.redis.client.redis_connect" if self.REDIS_ENABLE else None,
        ]
        return EVENTS

    @property
    def ASYNC_DB_URI(self) -> str:
        """
        异步 SQLAlchemy 数据库 URL。

        返回:
        - str: 异步驱动连接串。

        异常:
        - ValueError: 数据库类型不支持时抛出。
        """
        if self.DATABASE_TYPE not in ("mysql", "postgres", "sqlite", "sqlserver"):
            raise ValueError(
                f"数据库驱动不支持: {self.DATABASE_TYPE}, 异步数据库请选择 mysql、postgres、sqlite、sqlserver"
            )
        db_connect: str = ""
        if self.DATABASE_TYPE == "mysql":
            db_connect = f"mysql+asyncmy://{self.DATABASE_USER}:{quote_plus(self.DATABASE_PASSWORD)}@{self.DATABASE_HOST}:{self.DATABASE_PORT}/{self.DATABASE_NAME}?charset=utf8mb4"
        elif self.DATABASE_TYPE == "postgres":
            db_connect = f"postgresql+asyncpg://{self.DATABASE_USER}:{quote_plus(self.DATABASE_PASSWORD)}@{self.DATABASE_HOST}:{self.DATABASE_PORT}/{self.DATABASE_NAME}"
        elif self.DATABASE_TYPE == "sqlserver":
            db_connect = f"mssql+aioodbc://{self.DATABASE_USER}:{quote_plus(self.DATABASE_PASSWORD)}@{self.DATABASE_HOST}:{self.DATABASE_PORT}/{self.DATABASE_NAME}?driver={self.DATABASE_DRIVER}"
        else:
            db_connect = self._sqlite_url(async_=True)
        return db_connect

    @property
    def DB_URI(self) -> str:
        """
        同步 SQLAlchemy 数据库 URL。

        返回:
        - str: 同步驱动连接串。

        异常:
        - ValueError: 数据库类型不支持时抛出。
        """
        if self.DATABASE_TYPE not in ("mysql", "postgres", "sqlite", "sqlserver"):
            raise ValueError(
                f"数据库驱动不支持: {self.DATABASE_TYPE}, 同步数据库请选择 mysql、postgres、sqlite、sqlserver"
            )
        db_connect: str = ""
        if self.DATABASE_TYPE == "mysql":
            db_connect = f"mysql+pymysql://{self.DATABASE_USER}:{quote_plus(self.DATABASE_PASSWORD)}@{self.DATABASE_HOST}:{self.DATABASE_PORT}/{self.DATABASE_NAME}?charset=utf8mb4"
        elif self.DATABASE_TYPE == "postgres":
            db_connect = f"postgresql+psycopg://{self.DATABASE_USER}:{quote_plus(self.DATABASE_PASSWORD)}@{self.DATABASE_HOST}:{self.DATABASE_PORT}/{self.DATABASE_NAME}"
        elif self.DATABASE_TYPE == "sqlserver":
            db_connect = f"mssql+pymssql://{self.DATABASE_USER}:{quote_plus(self.DATABASE_PASSWORD)}@{self.DATABASE_HOST}:{self.DATABASE_PORT}/{self.DATABASE_NAME}"
        else:
            db_connect = self._sqlite_url(async_=False)
        return db_connect

    def _sqlite_url(self, async_: bool = True) -> str:
        """构建 SQLite URL；支持绝对路径-桌面版"""
        name = (self.DATABASE_NAME or "ntesterc").strip()
        path = name.replace("\\", "/")
        has_ext = path.endswith(".db") or path.endswith(".sqlite") or path.endswith(".sqlite3")
        if not has_ext:
            path = f"{path}.db"
        scheme = "sqlite+aiosqlite" if async_ else "sqlite"
        return f"{scheme}:///{path}"

    @property
    def REDIS_URI(self) -> str:
        """
        Redis 连接 URL。

        返回:
        - str: redis:// 连接串。
        """
        return f"redis://{self.REDIS_USER}:{self.REDIS_PASSWORD}@{self.REDIS_HOST}:{self.REDIS_PORT}/{self.REDIS_DB_NAME}"

    @property
    def FASTAPI_CONFIG(self) -> dict[str, Any]:
        """
        创建 FastAPI 应用实例时使用的关键字参数子集。

        返回:
        - dict[str, Any]: debug、title、responses 等配置。
        """
        return {
            "debug": self.DEBUG,
            "title": self.TITLE,
            "version": self.VERSION,
            "description": self.DESCRIPTION,
            "summary": self.SUMMARY,
            "docs_url": None,
            "redoc_url": None,
            "root_path": self.ROOT_PATH,
            "responses": {
                200: {"description": "成功"},
                400: {"description": "请求参数错误"},
                401: {"description": "未认证"},
                403: {"description": "未授权"},
                404: {"description": "资源不存在"},
                422: {"description": "请求参数验证错误"},
                500: {"description": "服务器内部错误"},
            },
        }


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """
    获取全局 Settings 单例（lru_cache 缓存）。

    返回:
    - Settings: 配置实例。
    """
    return Settings()


settings = get_settings()
