# @author: ntesterc
"""服务环境连接：DB / Redis（凭据加密存储，执行时在引擎层解密）。"""

from __future__ import annotations

import json
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .secret import decrypt_secret


async def _load_profile_config(auth: AuthSchema, profile_id: int, project_id: int) -> dict[str, Any]:
    from ..service_profile.crud import ApiAutoServiceProfileCRUD

    row = await ApiAutoServiceProfileCRUD(auth).get_obj_by_id_crud(profile_id)
    if not row or row.project_id != project_id:
        raise CustomException(msg="服务环境配置不存在")
    if row.profile_status != "active":
        raise CustomException(msg="服务环境配置未启用")
    raw = decrypt_secret(row.config_encrypted or "")
    data = json.loads(raw) if raw else {}
    if not isinstance(data, dict):
        raise CustomException(msg="服务环境配置格式错误")
    return data


async def query_db(
    auth: AuthSchema,
    *,
    project_id: int,
    profile_id: int,
    sql: str,
    fetch: str = "one",
) -> dict[str, Any]:
    config = await _load_profile_config(auth, profile_id, project_id)
    profile_type = str(config.get("profile_type") or "mysql").lower()
    statement = (sql or "").strip()
    if not statement.lower().startswith("select"):
        raise CustomException(msg="query_db 仅允许 SELECT 语句")

    if profile_type in {"mysql", "postgres", "postgresql", "sqlite"}:
        from sqlalchemy import text
        from sqlalchemy.ext.asyncio import create_async_engine

        url = _build_sqlalchemy_url(profile_type, config)
        engine = create_async_engine(url, pool_pre_ping=True)
        try:
            async with engine.connect() as conn:
                result = await conn.execute(text(statement))
                if fetch == "all":
                    rows = [dict(row._mapping) for row in result.mappings().all()]
                    return {"rows": rows, "count": len(rows)}
                row = result.mappings().first()
                return {"row": dict(row) if row else None}
        finally:
            await engine.dispose()

    raise CustomException(msg=f"不支持的 DB 类型: {profile_type}")


async def exec_redis(
    auth: AuthSchema,
    *,
    project_id: int,
    profile_id: int,
    command: str,
) -> dict[str, Any]:
    config = await _load_profile_config(auth, profile_id, project_id)
    if str(config.get("profile_type") or "").lower() != "redis":
        raise CustomException(msg="服务配置不是 Redis 类型")
    try:
        from redis.asyncio import Redis
    except ImportError as exc:
        raise CustomException(msg="Redis 客户端未安装") from exc

    parts = (command or "").strip().split()
    if not parts:
        raise CustomException(msg="Redis 命令不能为空")
    cmd = parts[0].upper()
    args = parts[1:]
    client = Redis(
        host=str(config.get("host") or "127.0.0.1"),
        port=int(config.get("port") or 6379),
        password=config.get("password") or None,
        db=int(config.get("db") or 0),
        decode_responses=True,
    )
    try:
        result = await client.execute_command(cmd, *args)
        return {"result": result}
    finally:
        await client.aclose()


def _build_sqlalchemy_url(profile_type: str, config: dict[str, Any]) -> str:
    host = config.get("host") or "127.0.0.1"
    port = int(config.get("port") or (5432 if profile_type.startswith("post") else 3306))
    user = config.get("username") or config.get("user") or ""
    password = config.get("password") or ""
    database = config.get("database") or config.get("db") or ""
    if profile_type == "sqlite":
        path = config.get("path") or database or ":memory:"
        return f"sqlite+aiosqlite:///{path}"
    if profile_type.startswith("post"):
        return f"postgresql+asyncpg://{user}:{password}@{host}:{port}/{database}"
    return f"mysql+aiomysql://{user}:{password}@{host}:{port}/{database}"
