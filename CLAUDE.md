# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

**QRCode Automation** 是一个二维码辅助工具的 monorepo，包含两个独立但相互配合的子项目：

1. **web**: 一个 Next.js 网页应用，提供二维码扫描功能、WebSocket 服务端和设备管理界面
2. **client**: 一个 Python 桌面客户端，通过 ADB 控制 Android 设备执行自动化操作

### 架构特点

**v2.0 网页端主导架构**：
- 客户端注册时上报所有可用的 workflows 和参数信息
- 网页端成为控制中心，主动向客户端下发任务
- 客户端只需执行任务并返回结果
- 支持可视化设备管理界面（`http://localhost:3000/devices`）

### 工作流程

```
网页端 (http://localhost:3000/devices)
    ↓
查询在线客户端及其 workflows
    ↓
选择设备和 workflow，填写参数
    ↓
通过 API 下发任务 (POST /api/execute)
    ↓
服务端通过 WebSocket 发送 task 消息给客户端
    ↓
客户端执行 workflow 并返回结果
    ↓
网页端显示执行结果
```

## 项目结构

```
qrcode-automation/
├── scripts/                  # 启动脚本
│   ├── setup.sh             # 环境初始化
│   ├── dev.sh               # 同时启动 web + client
│   ├── web.sh               # 只启动 web
│   └── client.sh            # 只启动 client
│
├── docs/                     # 统一文档
│   ├── protocol.md          # WebSocket 协议 v2.0
│   ├── api.md               # HTTP API 文档
│   ├── development.md       # 开发指南
│   └── apps.md              # Apps 开发指南
│
├── web/                      # Next.js 网页端 + WebSocket 服务
│   ├── server.js            # 自定义服务器 (Next.js + WebSocket)
│   ├── src/
│   │   ├── app/
│   │   │   ├── api/
│   │   │   │   ├── qrcode/  # 二维码数据 CRUD API
│   │   │   │   ├── clients/ # 客户端状态查询 API
│   │   │   │   └── execute/ # 任务下发 API
│   │   │   ├── scanner/     # 扫码页面
│   │   │   ├── history/     # 历史记录页面
│   │   │   └── devices/     # 设备管理页面（可视化控制）
│   │   └── components/
│   │       └── QRScanner.tsx # 二维码扫描组件
│   ├── data/                # 二维码数据存储 (JSON)
│   ├── .gitignore
│   └── package.json
│
├── client/                   # Python Android 自动化客户端
│   ├── main.py              # HTTP 服务入口 (可选)
│   ├── cli.py               # 交互式 CLI 工具
│   ├── ws_client.py         # WebSocket 客户端
│   ├── device.py            # 设备管理
│   ├── actions.py           # 通用操作封装
│   ├── apps/                # 应用自动化模块 (插件化)
│   │   ├── wechat/
│   │   ├── alipay/
│   │   └── sunlogin/
│   ├── .gitignore
│   ├── pyproject.toml
│   ├── README.md
│   └── CLAUDE.md            # Client 端开发指南
│
├── logs/                     # 运行日志（自动创建）
│   ├── web.log
│   └── client.log
│
├── .gitignore               # 项目级 gitignore
├── .env.example             # 环境变量模板
├── CLAUDE.md                # 本文件
└── README.md                # 项目主文档
```

## 快速开始

### 首次使用

运行环境初始化脚本：

```bash
./scripts/setup.sh
```

该脚本会自动：
- 检查系统依赖（Node.js、Python、uv）
- 安装 Web 端和 Client 端依赖
- 创建必要的目录

### 启动开发环境

#### 方式 1：一键启动（推荐）

同时启动 Web 端和 Client 端：

```bash
./scripts/dev.sh
```

服务信息：
- Web 端：`http://localhost:3000`
- WebSocket：`ws://localhost:3000/ws`
- 设备管理：`http://localhost:3000/devices`

日志位置：
- Web 端：`logs/web.log`
- Client 端：`logs/client.log`

#### 方式 2：分别启动

只启动 Web 端：
```bash
./scripts/web.sh
```

只启动 Client 端（需要 Web 端已启动）：
```bash
./scripts/client.sh
```

#### 方式 3：手动启动

**Web 端**:
```bash
cd web
npm install
npm run dev
```

**Client 端**:
```bash
cd client
uv sync
uv run ws_client.py
```

### Android 设备配置

使用 Client 端前需要：
1. Android 设备开启 USB 调试
2. 通过 `adb devices` 确认设备连接
3. 安装 UIAutomator2: `python -m uiautomator2 init`

## 核心架构

### WebSocket 通信协议 v2.0

sync-qrcode 和 qrcode-helper-adb 之间通过 WebSocket 进行通信。**v2.0 采用网页端主导架构**。

#### 客户端注册流程（包含 workflows 上报）

1. 客户端连接到 `ws://server:3000/ws`
2. 客户端收集所有可用的 workflows
3. 发送 `register` 消息（包含 capabilities）:
   ```json
   {
     "type": "register",
     "client_id": "desktop-client-001",
     "timestamp": 1704067200,
     "device_info": {
       "brand": "Xiaomi",
       "model": "Mi 10",
       "android_version": "11",
       "screen_size": "1080x2340"
     },
     "capabilities": {
       "apps": [
         {
           "name": "sunlogin",
           "display_name": "向日葵远程控制",
           "workflows": [
             {
               "name": "execute",
               "description": "从相册扫描二维码",
               "params": [...]
             }
           ]
         }
       ]
     }
   }
   ```
4. 服务端返回 `register_ack` 并存储客户端能力
5. 客户端每 30 秒发送 `heartbeat` 保活

#### 网页端主动下发任务流程（新增）

1. 网页端调用 `GET /api/clients` 查询在线客户端及其 workflows
2. 网页端调用 `POST /api/execute` 下发任务:
   ```json
   {
     "client_id": "desktop-client-001",
     "app": "sunlogin",
     "workflow": "execute",
     "params": {
       "image_index": 0
     }
   }
   ```
3. 服务端通过 WebSocket 发送 `task` 消息给客户端
4. 客户端执行 workflow 并返回 `result` 消息
5. 网页端可通过 `GET /api/tasks/:id` 查询任务结果

#### 二维码推送流程（兼容 v1.x）

1. 用户在网页扫描二维码
2. 调用 `POST /api/qrcode` 保存数据
3. 服务端调用 `broadcastQRCode()` 广播
4. 所有已注册客户端收到 `qrcode_push` 消息

详细协议请查看: `docs/protocol.md`

### Web 端关键模块

#### 自定义服务器 (server.js)

- 基于 Next.js 的自定义服务器
- 集成 WebSocket Server (ws 库)
- 管理客户端注册、心跳、广播
- 提供全局方法供 API 调用:
  - `globalThis.broadcastQRCode(data)`: 广播二维码
  - `globalThis.getConnectedClientsCount()`: 获取在线客户端数
  - `globalThis.getAllClients()`: 获取所有客户端信息

#### API 路由

- `GET/POST/DELETE /api/qrcode`: 二维码数据 CRUD
- `GET /api/clients`: 查询已连接的客户端状态及其 workflows 能力
- `POST /api/execute`: 下发任务给指定客户端
- `GET /api/tasks/:id`: 查询任务执行结果

#### 数据存储

- 使用 JSON 文件存储: `data/qrcode-data.json`
- 每次 POST 创建记录后自动广播给 WebSocket 客户端

### Client 端关键模块

详细信息请参考 `client/CLAUDE.md` 和 `docs/apps.md`，这里仅列出要点：

#### 工作流系统 (三层架构)

1. **Actions 层**: 基础 UI 操作 (点击、滑动、输入等)
2. **Steps 层**: 可复用的应用步骤 (可选)
3. **Workflows 层**: 完整业务流程

#### 应用插件结构

每个应用位于 `apps/{app_name}/`:
```
apps/wechat/
├── __init__.py       # 导出 WORKFLOWS
├── config.py         # 包名、文本常量、坐标
├── workflows.py      # 工作流定义
└── steps.py          # 可复用步骤 (可选)
```

#### WebSocket 客户端 (ws_client.py)

- 自动连接、注册、心跳保活
- 收到 `qrcode_push` 后自动解析并调用对应 workflow
- 支持自动重连和错误处理

## 常用开发命令

### 启动脚本

```bash
# 环境初始化
./scripts/setup.sh

# 同时启动 Web + Client
./scripts/dev.sh

# 只启动 Web
./scripts/web.sh

# 只启动 Client
./scripts/client.sh
```

### Web 端

```bash
cd web

# 开发模式
npm run dev

# 构建生产版本
npm run build

# 运行生产版本
npm run start

# 代码检查
npm run lint
```

### Client 端

```bash
cd client

# 运行 WebSocket 客户端
uv run ws_client.py

# 交互式测试工作流
uv run cli.py

# 运行 HTTP API 服务（可选）
uv run main.py

# 初始化 UIAutomator2
python -m uiautomator2 init

# 查看 UI 元素 (调试工具)
python -m weditor
```

### 日志查看

```bash
# Web 端日志
tail -f logs/web.log

# Client 端日志
tail -f logs/client.log
```

## 开发工作流

### 添加新的应用自动化

详细流程请参考 `docs/apps.md`，简要步骤：

1. 创建应用文件夹: `mkdir client/apps/{app_name}`
2. 使用 CLI 测试操作: `cd client && uv run cli.py`
3. 使用 weditor 查看元素: `python -m weditor`
4. 编写 config.py, workflows.py, steps.py
5. 在 `__init__.py` 导出 WORKFLOWS
6. 测试工作流并在网页端查看

### 修改 WebSocket 协议

1. 更新 `web/server.js` 的消息处理逻辑
2. 更新 `client/ws_client.py` 的对应处理
3. 同步更新 `docs/protocol.md` 文档

### 添加新的 API 端点

1. 在 `web/src/app/api/{endpoint}/route.ts` 创建路由
2. 如需与 WebSocket 交互，使用 `globalThis.sendTask` 等全局方法
3. 更新 `docs/api.md` 文档

## 重要注意事项

### Web 端

- **server.js 是入口**: 不要直接使用 `next dev`，必须用 `npm run dev`（调用 server.js）
- **全局方法**: API 中使用的全局方法都在 server.js 中定义：
  - `globalThis.broadcastQRCode()`: 广播二维码
  - `globalThis.sendTask()`: 下发任务给客户端
  - `globalThis.getAllClients()`: 获取所有客户端信息（包含 capabilities）
- **数据持久化**: 当前使用 JSON 文件，生产环境建议切换到数据库
- **WebSocket 路径**: 固定为 `/ws`，在 server.js 的 upgrade 事件中处理
- **任务管理**: 使用 Map 存储任务状态，支持 Promise 异步等待结果

### Client 端

- **使用 uv 而非 pip**: 本项目使用 uv 管理依赖
- **工作流返回格式**: 必须返回包含 `success` 字段的字典
- **元素定位优先级**: resource-id > text > 坐标
- **CLI 是最佳调试工具**: 逐步测试每个操作后再写入工作流代码

### 项目结构

- **统一文档**: 所有文档已整合到 `docs/` 目录
- **启动脚本**: 优先使用 `scripts/` 中的脚本启动服务
- **日志文件**: 开发环境日志统一存放在 `logs/` 目录

## 通信协议版本

当前使用的 WebSocket 协议版本: **2.0**

**v2.0 主要特性**:
- ✅ 客户端注册时上报 workflows 能力
- ✅ 网页端主动下发任务给客户端
- ✅ 客户端执行任务并返回结果
- ✅ 网页端成为控制中心

## 相关文档

- `docs/protocol.md`: WebSocket 通信协议 v2.0
- `docs/api.md`: HTTP API 文档
- `docs/development.md`: 开发指南和使用示例
- `docs/apps.md`: Apps 开发指南
- `client/CLAUDE.md`: Client 端详细开发指南
- `client/README.md`: Client 端使用说明

## 部署建议

### Web 端

- 使用 `npm run build && npm run start` 运行生产版本
- 建议使用 PM2 或 systemd 管理进程
- WebSocket 连接需要反向代理支持（Nginx/Caddy）
- 环境变量：参考 `.env.example`

### Client 端

- 桌面客户端通常在内网运行
- 使用 WebSocket 模式连接公网服务端
- 需要 ADB 和 UIAutomator2 正常工作
- 建议使用 systemd 或 cron 管理自动启动

## 术语说明

- **Web 端**: 原 sync-qrcode，提供网页界面和 WebSocket 服务
- **Client 端**: 原 qrcode-helper-adb，桌面客户端执行自动化任务