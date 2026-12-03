## 技术栈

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
