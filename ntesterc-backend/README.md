# Ntesterc Backend

FastAPI 后端（目录已按 `ntesterc-backend` 框架重组）。

## 目录概览

```
ntesterc-backend/
├── app/
│   ├── ntesterc_core/          # JWT、异常、错误码、日志、依赖、发现器
│   ├── api/                    # ntesterc_router + v1（auth/system/common/...）
│   ├── ntesterc_plugin/        # 业务插件（动态路由）
│   ├── ntesterc_common/
│   ├── ntesterc_config/
│   ├── ntesterc_tasks/         # Celery + APScheduler 桥
│   ├── integrations/           # redis / storage / llm / external_api
│   ├── ntesterc_websocket/
│   └── ntesterc_utils/
├── alembic/
├── ntesterc_scripts/           # 启动装配与种子数据
├── tests/
├── deploy/
└── docs/
```

## 快速开始

```bash
cd ntesterc-backend
cp env/.env.example env/.env   # 或使用根级 .env.example 作参考
uv sync
uv run main.py run
```

API 文档：`http://host:port/api/v1/docs`（以 `.env` 中 `SERVER_PORT` / `ROOT_PATH` 为准）。

## Celery Worker（可选）

```bash
celery -A app.ntesterc_tasks.ntesterc_celery_app.celery_app worker -l info
```

现有定时任务仍由 APScheduler（`app.ntesterc_tasks.ntesterc_jobs.apscheduler_bridge`）在 API 进程内驱动。

## Alembic

```bash
uv run main.py revision --message "msg"
uv run main.py upgrade
```

`script_location` 指向根目录 `alembic/`。

## 插件开发

在 `app/ntesterc_plugin/ntesterc_<name>/` 下新增模块，按约定放置 `controller.py`；动态发现器会注册为 `/<name>/...`。详见 [docs/PLUGIN_ARCHITECTURE.md](docs/PLUGIN_ARCHITECTURE.md)。

## Docker

```bash
docker compose up --build
```

含 `api`、`redis`、可选 `worker`（Celery）。
