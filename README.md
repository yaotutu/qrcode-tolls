# QRCode Automation

一个强大的二维码辅助自动化工具，采用网页端主导的分布式架构，让你通过浏览器远程控制 Android 设备执行自动化操作。

## 特性

- 🎯 **网页端主导架构** - 通过可视化界面控制所有设备和工作流
- 📱 **设备管理** - 实时查看在线设备、工作流和执行状态
- 🔌 **WebSocket 通信** - 服务端主动下发任务，支持分布式部署
- 🎨 **可视化操作** - 在网页端选择设备、配置参数、执行任务
- 📦 **插件化架构** - 轻松扩展新的应用和工作流
- 🚀 **一键启动** - 提供便捷的启动脚本，快速开发

## 项目结构

```
qrcode-automation/
├── scripts/          # 启动脚本
│   ├── setup.sh     # 环境初始化
│   ├── dev.sh       # 开发环境启动
│   ├── web.sh       # Web 端启动
│   └── client.sh    # Client 端启动
│
├── docs/            # 文档
│   ├── protocol.md  # WebSocket 协议 v2.0
│   ├── api.md       # HTTP API 文档
│   ├── development.md # 开发指南
│   └── apps.md      # Apps 开发指南
│
├── web/             # Next.js 网页端
├── client/          # Python 客户端
└── logs/            # 运行日志
```

## 快速开始

### 环境要求

- Node.js 18+
- Python 3.11+
- [uv](https://github.com/astral-sh/uv) (Python 包管理器)
- Android 设备（开启 USB 调试）
- ADB 工具

### 1. 环境初始化

```bash
./scripts/setup.sh
```

该脚本会自动：
- 检查系统依赖
- 安装 Web 和 Client 端依赖
- 创建必要的目录

### 2. 启动开发环境

```bash
./scripts/dev.sh
```

服务信息：
- **Web 端**: http://localhost:3000
- **WebSocket**: ws://localhost:3000/ws
- **设备管理**: http://localhost:3000/devices

日志位置：
- Web 端：`logs/web.log`
- Client 端：`logs/client.log`

### 3. Android 设备配置

确保：
1. Android 设备已开启 USB 调试
2. 通过 `adb devices` 确认设备连接
3. 安装 UIAutomator2: `python -m uiautomator2 init`

## 使用示例

### 通过设备管理界面控制设备

1. 访问 http://localhost:3000/devices
2. 查看所有在线设备及其可用 workflows
3. 点击设备，选择要执行的 workflow
4. 配置参数（如需要）
5. 点击"执行"按钮
6. 查看实时执行结果

### 通过 API 控制

```bash
# 查询在线设备
curl http://localhost:3000/api/clients

# 执行 workflow
curl -X POST http://localhost:3000/api/execute \
  -H "Content-Type: application/json" \
  -d '{
    "client_id": "qrcode-helper-client",
    "app": "sunlogin",
    "workflow": "execute",
    "params": {
      "image_index": 0
    }
  }'
```

## 架构说明

### v2.0 网页端主导架构

```
┌─────────────┐         ┌─────────────┐         ┌─────────────┐
│   浏览器     │         │  Web 服务端  │         │  Client 端   │
│             │         │  (Next.js)  │         │  (Python)   │
└──────┬──────┘         └──────┬──────┘         └──────┬──────┘
       │                       │                       │
       │  1. GET /api/clients  │                       │
       │──────────────────────>│                       │
       │<──────────────────────│                       │
       │   返回设备列表+能力     │                       │
       │                       │                       │
       │  2. POST /api/execute │                       │
       │──────────────────────>│                       │
       │                       │  3. WebSocket task    │
       │                       │──────────────────────>│
       │                       │                       │
       │                       │                       │  4. 执行 workflow
       │                       │                       │─ ─ ─ ─ ─ ─ ─
       │                       │  5. WebSocket result  │
       │                       │<──────────────────────│
       │<──────────────────────│                       │
       │   返回执行结果          │                       │
       │                       │                       │
```

**工作流程**：
1. Client 端注册时上报所有可用的 workflows 和参数
2. Web 端成为控制中心，通过 API 查询设备能力
3. 用户在网页上选择设备和 workflow，填写参数
4. Web 端下发任务给指定 Client
5. Client 执行任务并返回结果
6. 网页显示执行结果

## 开发指南

### 添加新的应用自动化

详见 [docs/apps.md](docs/apps.md)

简要步骤：
1. 在 `client/apps/` 创建应用目录
2. 使用 CLI 工具测试操作
3. 编写 config.py 和 workflows.py
4. 重启 Client 端，自动上报新 workflow
5. 在网页端查看并使用

### 项目脚本

```bash
# 环境初始化
./scripts/setup.sh

# 同时启动 Web + Client（推荐）
./scripts/dev.sh

# 只启动 Web 端
./scripts/web.sh

# 只启动 Client 端
./scripts/client.sh
```

### 查看日志

```bash
# 实时查看 Web 端日志
tail -f logs/web.log

# 实时查看 Client 端日志
tail -f logs/client.log
```

## 文档

- [WebSocket 协议 v2.0](docs/protocol.md) - WebSocket 通信协议说明
- [HTTP API 文档](docs/api.md) - REST API 接口说明
- [开发指南](docs/development.md) - 使用示例和最佳实践
- [Apps 开发指南](docs/apps.md) - 如何添加新的应用自动化
- [Client 端开发指南](client/CLAUDE.md) - Client 端详细开发说明

## 技术栈

### Web 端
- Next.js 15 (React 服务端渲染)
- TypeScript
- Tailwind CSS
- WebSocket (ws)

### Client 端
- Python 3.13+
- UIAutomator2 (Android 自动化)
- websockets (WebSocket 客户端)
- uv (包管理器)

## 支持的应用

当前支持的应用（可通过 `/api/clients` 查看所有客户端支持的 workflows）：

- 向日葵远程控制 (sunlogin)
- 微信 (wechat)
- 支付宝 (alipay)

更多应用可通过插件化架构轻松扩展。

## 部署

### Web 端

```bash
cd web
npm run build
npm run start

# 或使用 PM2
pm2 start npm --name "qrcode-web" -- start
```

### Client 端

```bash
cd client
uv sync
uv run ws_client.py --server ws://your-server.com:3000/ws

# 或使用 systemd / cron 管理自动启动
```

详见 [CLAUDE.md](CLAUDE.md) 部署建议部分。

## 常见问题

### 1. 设备连接不上？

检查：
- USB 调试是否开启
- `adb devices` 能否看到设备
- UIAutomator2 是否已安装: `python -m uiautomator2 init`

### 2. Client 端连接不上 Web 端？

检查：
- Web 端是否已启动
- WebSocket 地址是否正确 (默认 ws://localhost:3000/ws)
- 防火墙是否允许连接

### 3. 如何在网页端看到设备？

确保：
- Client 端已启动并成功连接
- 在设备管理页面 (http://localhost:3000/devices) 查看
- 检查 Client 端日志确认注册成功

### 4. 如何调试 Workflow？

使用 Client 端的 CLI 工具：
```bash
cd client
uv run cli.py
```

逐步测试每个操作，确认无误后再编写 workflow 代码。

## 贡献

欢迎贡献新的应用支持、功能改进和 Bug 修复！

## 许可证

MIT

## 注意事项

- 本工具仅用于学习和个人使用
- 请遵守相关应用的使用条款
- 自动化操作可能触发应用的安全机制，请谨慎使用
