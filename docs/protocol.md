# WebSocket 通信协议 v2.0

## 版本说明

本文档定义了 **QRCode Automation** 项目中 Web 端与 Client 端之间的 WebSocket 通信协议 v2.0。

### 主要变更 (v1.1 → v2.0)

- ✅ 客户端注册时上报可用的 workflows 和 steps
- ✅ 服务端存储客户端能力信息
- ✅ 网页端可查询客户端能力
- ✅ 网页端可主动下发任务给客户端
- ✅ 客户端执行任务并返回结果
- ✅ 支持单独调用 steps（可复用的原子操作）

## 消息类型列表

| 消息类型 | 方向 | 说明 |
|---------|------|------|
| `register` | 客户端 → 服务端 | 客户端注册请求（包含 workflows 信息）|
| `register_ack` | 服务端 → 客户端 | 注册响应 |
| `heartbeat` | 客户端 → 服务端 | 心跳保活 |
| `task` | 服务端 → 客户端 | 下发任务 |
| `result` | 客户端 → 服务端 | 任务结果 |
| `qrcode_push` | 服务端 → 客户端 | 二维码推送（兼容 v1.x）|
| `ping` | 服务端 → 客户端 | Ping 检测 |
| `pong` | 客户端 → 服务端 | Pong 响应 |

---

## 1. 客户端注册 (register) - 扩展版

### 方向
客户端 → 服务端

### 消息格式

```json
{
  "type": "register",
  "client_id": "qrcode-helper-client-001",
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
            "params": [
              {
                "name": "image_index",
                "type": "int",
                "default": 0,
                "description": "选择第几张图片（从 0 开始）"
              }
            ]
          }
        ],
        "steps": [
          {
            "name": "open_app",
            "description": "启动向日葵应用",
            "params": []
          },
          {
            "name": "click_scan_button",
            "description": "点击扫码按钮",
            "params": []
          },
          {
            "name": "select_image",
            "description": "选择图片",
            "params": [
              {
                "name": "image_index",
                "type": "int",
                "default": 0
              }
            ]
          }
        ]
      },
      {
        "name": "wechat",
        "display_name": "微信",
        "workflows": [
          {
            "name": "scan_from_album",
            "description": "从相册扫描二维码",
            "params": [
              {
                "name": "image_index",
                "type": "int",
                "default": 0,
                "description": "选择第几张图片"
              }
            ]
          }
        ]
      }
    ]
  }
}
```

### 字段说明

| 字段 | 类型 | 必需 | 说明 |
|-----|------|------|------|
| `type` | string | ✅ | 固定值 `"register"` |
| `client_id` | string | ✅ | 客户端唯一标识 |
| `timestamp` | integer | ✅ | 注册时间戳（Unix 秒）|
| `device_info` | object | ✅ | 设备信息对象 |
| `capabilities` | object | ✅ | **新增**: 客户端能力信息 |
| `capabilities.apps` | array | ✅ | 可用的应用列表 |

#### capabilities.apps[].workflows[] 字段说明

| 字段 | 类型 | 必需 | 说明 |
|-----|------|------|------|
| `name` | string | ✅ | workflow 函数名 |
| `description` | string | ✅ | workflow 描述 |
| `params` | array | ❌ | 参数列表 |
| `params[].name` | string | ✅ | 参数名 |
| `params[].type` | string | ✅ | 参数类型（int, str, bool 等）|
| `params[].default` | any | ❌ | 默认值 |
| `params[].description` | string | ❌ | 参数描述 |

### 服务端响应

#### 响应格式（成功）

```json
{
  "type": "register_ack",
  "success": true,
  "message": "注册成功",
  "server_time": 1704067200
}
```

#### 响应格式（失败）

```json
{
  "type": "register_ack",
  "success": false,
  "error": "客户端ID已存在",
  "code": "CLIENT_ID_CONFLICT",
  "server_time": 1704067200
}
```

---

## 2. 心跳保活 (heartbeat)

### 方向
客户端 → 服务端

### 触发时机
客户端应每 30 秒发送一次；连接空闲超过 60 秒未收到心跳将被关闭。

### 消息格式

```json
{
  "type": "heartbeat",
  "client_id": "qrcode-helper-client-001",
  "timestamp": 1704067230
}
```

---

## 3. 任务下发 (task)

### 方向
服务端 → 客户端

### 触发时机
网页端通过 API 触发任务执行时

### 消息格式

```json
{
  "type": "task",
  "task_id": "550e8400-e29b-41d4-a716-446655440000",
  "app": "sunlogin",
  "workflow": "execute",
  "params": {
    "image_index": 0
  },
  "timeout": 30
}
```

### 字段说明

| 字段 | 类型 | 必需 | 说明 |
|-----|------|------|------|
| `type` | string | ✅ | 固定值 `"task"` |
| `task_id` | string | ✅ | 任务唯一标识（UUID v4）|
| `app` | string | ✅ | 应用名称 |
| `task_type` | string | ❌ | 任务类型：`"workflow"` 或 `"step"`，默认 `"workflow"` |
| `workflow` | string | ❌ | workflow 名称（当 task_type 为 workflow 时）|
| `step` | string | ❌ | step 名称（当 task_type 为 step 时）|
| `params` | object | ❌ | 任务参数 |
| `timeout` | integer | ❌ | 任务超时时间（秒），默认 30 |

**注意**：`workflow` 和 `step` 字段二选一，根据 `task_type` 决定使用哪个字段。

---

## 4. 任务结果 (result)

### 方向
客户端 → 服务端

### 触发时机
客户端执行任务完成后

### 消息格式（成功）

```json
{
  "type": "result",
  "task_id": "550e8400-e29b-41d4-a716-446655440000",
  "success": true,
  "app": "sunlogin",
  "workflow": "execute",
  "message": "已完成从相册扫码流程，选择了第 0 张图片",
  "duration": 8.5
}
```

### 消息格式（失败）

```json
{
  "type": "result",
  "task_id": "550e8400-e29b-41d4-a716-446655440000",
  "success": false,
  "error": "点击扫码按钮失败",
  "code": "EXECUTION_ERROR"
}
```

### 错误码列表

| 错误码 | 说明 |
|-------|------|
| `DEVICE_BUSY` | 设备正在执行其他任务 |
| `APP_NOT_FOUND` | 应用不存在 |
| `WORKFLOW_NOT_FOUND` | workflow 不存在 |
| `EXECUTION_ERROR` | 执行过程中出错 |
| `TIMEOUT` | 任务执行超时 |

---

## 5. 二维码推送 (qrcode_push)

### 方向
服务端 → 客户端

### 触发时机
服务端接收到新的二维码记录（例如通过 HTTP 接口）时，向所有已注册客户端广播。

### 消息格式

```json
{
  "type": "qrcode_push",
  "push_id": "550e8400-e29b-41d4-a716-446655440000",
  "data": {
    "id": "0f4dd4a7-7a18-4e92-8b7f-471b04e0a9c5",
    "content": "https://example.com/login",
    "timestamp": "2025-01-19T10:30:00.000Z",
    "type": "url"
  },
  "server_time": 1704067250
}
```

---

## 通信流程示例

### 场景：网页端触发客户端执行任务

```
网页端                    服务端                    客户端
  │                        │                          │
  │                        │    WebSocket 连接建立     │
  │                        │<─────────────────────────│
  │                        │                          │
  │                        │    register (带 capabilities) │
  │                        │<─────────────────────────│
  │                        │                          │
  │                        │    register_ack          │
  │                        │─────────────────────────>│
  │                        │                          │
  │                        │    heartbeat (每30秒)     │
  │                        │<─────────────────────────│
  │                        │                          │
  │  GET /api/clients      │                          │
  ├───────────────────────>│                          │
  │  (查询在线客户端)        │                          │
  │<───────────────────────┤                          │
  │  返回客户端列表及能力     │                          │
  │                        │                          │
  │  POST /api/execute     │                          │
  ├───────────────────────>│                          │
  │  (下发任务)             │                          │
  │                        │    task                  │
  │                        ├─────────────────────────>│
  │<───────────────────────┤                          │
  │  返回 task_id          │                          │
  │                        │                          │
  │                        │                          │
  │                        │    (客户端执行任务...)     │
  │                        │                          │
  │                        │    result                │
  │                        │<─────────────────────────┤
  │                        │                          │
  │  (收到执行结果)         │                          │
  │                        │                          │
```

---

## 实现要点

### 客户端 (client/)

1. **收集 workflows 信息**
   - 扫描 `apps/` 目录
   - 动态导入每个应用模块
   - 解析 workflow 函数的 docstring 获取描述和参数信息

2. **在 register 消息中包含 capabilities**
   - 格式化为标准 JSON 结构

3. **处理 task 消息**
   - 验证应用和 workflow 是否存在
   - 执行 workflow 并返回结果

### 服务端 (web/)

1. **存储客户端能力信息**
   - 在 `clients` Map 中添加 `capabilities` 字段

2. **提供 API 端点**
   - `GET /api/clients`: 返回所有客户端信息
   - `POST /api/execute`: 下发任务

3. **任务管理**
   - 使用 Map 存储待完成的任务
   - 超时处理
   - 结果缓存

---

## 向后兼容性

- ✅ 保持对 v1.x 协议的兼容
- ✅ `qrcode_push` 消息类型保留
- ✅ 旧版客户端仍可正常注册（capabilities 为可选）

---

## 版本历史

| 版本 | 日期 | 变更说明 |
|-----|------|---------|
| 2.0 | 2025-01-20 | 网页端主导架构：新增 capabilities 上报、task 下发、result 回传 |
| 1.1 | 2025-01-19 | 对齐 Android 自动化协议：新增注册流程、统一心跳与推送格式 |
| 1.0 | 2024-12-01 | 初始版本，提供基础二维码推送能力 |
