<div align="center">
     <p align="center">
          <img src="frontend/public/logo.ico" width="150" height="150" alt="logo" />
     </p>
     <h1>Ntesterc <sup style="background-color: #28a745; color: white; padding: 2px 6px; border-radius: 3px; font-size: 0.4em; vertical-align: super; margin-left: 5px;">v1.0.0</sup></h1>
     <h3>🚀 开箱即用，高效，纯洁，完整RBAC，5 分钟搭建</h3>
     <p>基于 <b>FastAPI + React19 + TypeScript</b> 的全栈平台，一站式交付，简单高效，开箱即用</p>
     <p align="center">
          <a href="https://github.com/rebort-hub/Ntesterc-react" target="_blank">
				<img src="https://img.shields.io/github/stars/rebort-hub/Ntesterc-react?style=social" alt="GitHub Stars">
		  </a>
          <a href="https://github.com/rebort-hub/Ntesterc-react/forks" target="_blank">
               <img src="https://img.shields.io/github/forks/Ntesterc-react/Ntesterc-react?style=social" alt="GitHub Forks">
          </a>
          <br>
          <a href="https://github.com/rebort-hub/Ntesterc-react/blob/master/LICENSE" target="_blank">
               <img src="https://img.shields.io/badge/License-MIT-orange" alt="License">
          </a>
          <img src="https://img.shields.io/badge/Python-≥3.10-blue">
          <img src="https://img.shields.io/badge/NodeJS-≥20.0-blue">
          <img src="https://img.shields.io/badge/MySQL-≥8.0-blue">
          <img src="https://img.shields.io/badge/Redis-≥7.0-blue">
     </p>


## 📘 项目介绍

**高度模块化、技术先进的企业级平台**，项目采用 **前后端分离架构**，融合 Python 后端框架 `FastAPI` 和前端主流框架 `React19` 实现多端统一开发，提供了一站式开箱即用的开发体验。

## 🍪 Vue3版本

https://github.com/rebort-hub/Ntesterc-vue3

## 🎯 核心优势

| 优势 | 描述 |
| ---- | ---- |
| 🔥 **现代化技术栈** | 基于 FastAPI + React + TypeScript 等前沿技术构建 |
| ⚡ **高性能异步** | 利用 FastAPI 异步特性和 Redis 缓存优化响应速度 |
| 🔐 **安全可靠** | JWT + OAuth2 认证机制，RBAC 权限控制模型 |
| 🧱 **模块化设计** | 高度解耦的系统架构，便于扩展和维护 |
| 🚀 **快速部署** | Docker 一键部署，支持生产环境快速上线 |
| 📖 **完善文档** | 详细的开发文档和教程，降低学习成本 |
| 🤖 **智能体框架** | 基于Agno的开发智能体 |

## 🍪 演示环境

- 💻 网页端：[http://www.ntesterc.com/](http://www.ntesterc.com/)
- 👤 登录账号：`admin` 密码：`123456`

## 💬 交流群

### 微信群
<img src="static/img/weixin.png" width="200" alt="微信群" />

### QQ 群
<img src="static/img/qq.png" width="200" alt="QQ群" />

### 打赏作者，可以请作者喝杯咖啡，你的鼓励将是更新最大的动力
<img src="static/img/wx.png" width="200" alt="wx" />

欢迎加入交流群，一起学习进步！

## 📦 工程结构概览

```sh
Ntesterc-react
├─ backend               # 后端工程 (FastAPI + Python)
├─ frontend              # 前端工程目录
└─ README.md             # 中文文档
```


## 🛠️ 技术栈概览

| 类型 | 技术选型 | 描述 |
|------|----------|------|
| **后端框架** | FastAPI / Uvicorn / Pydantic 2.0 / Alembic | 现代、高性能的异步框架，强制类型约束，数据迁移 |
| **ORM** | SQLAlchemy 2.0 | 强大的 ORM 库 |
| **定时任务** | APScheduler | 轻松实现定时任务 |
| **权限认证** | PyJWT | 实现 JWT 认证 |
| **前端框架** | React / Vite  / TypeScript | 快速开发 React 应用 |
| **Web UI** | Radix-UI | 企业级 UI 组件库 |
| **数据库** | MySQL / PostgreSQL / Sqlite | 关系型和文档型数据库支持 |
| **缓存** | Redis | 高性能缓存数据库 |
| **文档** | Swagger / Redoc | 自动生成 API 文档 |
| **智能体框架** | Agno | 基于Agno的智能体框架 |

## 前端技术栈

- 前端框架: React19 + Typescript
- 构建工具: [Vite](https://vite.dev/)
- UI组件库：[Ntestercui](https://github.com/ntestercui)(基于Radix-UI和tailwindcss v4)
- 状态管理: [Zustand](https://github.com/pmndrs/zustand)
- 路由: [React Router(v7)](https://reactrouter.com/)
- 国际化: [react-i18next](https://react.i18next.com/)
- 表单处理: [react-hook-form](https://react-hook-form.com/)
- 图表：[reaviz](https://github.com/reaviz/reaviz)
- 代码质量: Eslint + Prettier + Husky

## 环境文件

| 文件 | 用途 |
|------|------|
| `.env` | 公共默认 + 本地开发；云服务器 / 常规 Web 构建也会读到 |
| `.env.desktop` | **仅**桌面客户端构建（`--mode desktop`）时叠加，覆盖同名变量 |

Vite 规则：先读 `.env`，再读 `.env.[mode]`，后者覆盖前者。  
因此：

- 云部署：`pnpm build`（mode=`production`）→ 用 `.env`（及若存在的 `.env.production`）
- 桌面客户端：`pnpm build:desktop`（mode=`desktop`）→ `.env` + **`.env.desktop` 覆盖**（如 `VITE_BASE_URL=/web/`）

两条命令互不抢配置；产物都写到 `dist/`，**最后一次构建会覆盖 dist**，云包与桌面包需分开构建、分开取用。

## 快速开始

1. 安装依赖

```bash
pnpm install
```

2. 本地开发

```bash
pnpm run dev
```

3. 构建

```bash
# 云服务器 / 常规 Web 部署
pnpm run build

# Electron 桌面客户端（base=/web/，见 .env.desktop）
pnpm run build:desktop
```

桌面一键打包（含前端 desktop 构建）见仓库 `electron/scripts/build-win.bat` 或 `electron/DESKTOP.md`。


## 📌 内置功能模块

| 模块 | 功能 | 描述 |
|------|------|------|
| 📊 **首页 ** | Token使用统计 | Toekn使用趋势统计 |
| ⚙️ **系统管理** | 用户、角色、菜单、部门、岗位、字典、配置、公告 | 核心系统管理功能 |
| 📋 **任务管理** | 定时任务 | 异步任务调度管理 |
| 📝 **日志管理** | 操作日志 | 用户行为审计 |
| 📁 **文件管理** | 文件存储 | 统一文件管理 |


### 环境要求

| 类型 | 技术栈 | 版本 |
|------|--------|------|
| 后端 | Python | ≥ 3.10（推荐 3.12） |
| 后端 | FastAPI | 0.109+ |
| 前端 | Node.js | ≥ 20.0 |
| 前端 | React19 | 3.3+ |
| 数据库 | MySQL / PostgreSQL / SQLite | 见 `backend/env` 配置 |
| 缓存 | Redis | 建议 6.x / 7.x（与 `.env` 一致） |

### 获取代码

```bash
# 克隆代码到本地
git clone 
```

> **后端注意**：克隆后复制 `backend/env/.env.example` 为 `backend/env/.env`，按实际情况修改数据库、Redis 等连接信息。

> **前端注意**：克隆后复制 `frontend/.env.example` 为 `frontend/.env`，按实际情况修改接口地址等。

### 后端启动

#### 使用 uv（推荐，与 `backend/pyproject.toml` 一致）

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
uv sync
# 启动：请先保证已创建空数据库、Redis 已启动且与 backend/env/.env 一致
# 首次启动会自动初始化表与基础数据，无需先执行 upgrade
uv run main.py run
```


### 启动后访问

与 **`backend/env/.env.example` / `frontend/.env.example`** 对齐时：

| 服务 | 地址（示例） |
|------|----------------|
| Web前端 (Vite) | `http://127.0.0.1:5173` |
| 后端 API 根 | `http://127.0.0.1:8001` |
| Swagger | `http://127.0.0.1:8001/docs` |
| 业务接口前缀 | `http://127.0.0.1:8001/api/v1`（与 `ROOT_PATH` 一致） |

### 常见问题

#### Q：如何添加新功能模块？
A：按照二次开发步骤，在 `backend/app/plugin/` 目录下创建新的模块目录，编写相关代码即可。

#### Q：如何配置数据库？
A：在 `backend/env/.env` 文件中配置数据库连接信息。

#### Q：如何配置Redis？
A：在 `backend/env/.env` 文件中配置Redis连接信息。

#### Q：如何生成数据库迁移文件？
A：使用 `uv run main.py revision` 命令生成迁移文件。

#### Q：如何应用数据库迁移？
A：在**需要执行 Alembic 迁移**时使用 `uv run main.py upgrade`。**首次启动一般不必先执行**，由应用自动初始化。

#### Q：如何启动开发服务器？
A：在 `backend` 目录执行 `uv run main.py run`。**首次启动会自动初始化数据库与基础数据**，无需先手动执行 `upgrade`。

#### Q：首次启动要先做数据库迁移吗？
A：**一般不需要**。首次启动后端会自动完成库表与初始数据；仅在你**自行修改模型**并需用 Alembic 时再使用 `revision` / `upgrade`。

#### Q：如何构建前端生产版本？
A：使用 `pnpm run build` 命令构建前端生产版本。

#### Q：如何部署到生产环境？
A：使用 `./deploy.sh` 脚本一键部署到生产环境。