# Plugin Architecture

业务能力以独立插件形式放在 `app/ntesterc_plugin/` 下。

## 约定

1. 顶级目录名必须以 `ntesterc_` 开头，例如 `ntesterc_project`。
2. HTTP 前缀由发现器推导：`ntesterc_project` → `/project`。
3. 每个可暴露 API 的子包提供顶层 `controller.py`，并导出 `APIRouter` 实例。
4. 推荐分层：`controller` / `service` / `crud` / `model` / `schema`。
5. 可选 `plugin.toml` 描述元数据。

