# HTTP API 文档

QRCode Automation 提供了 HTTP REST API，用于查询客户端状态、下发任务等操作。

**基础路径：** `http://localhost:3000/api`

---

## API 端点

### GET /api/clients

获取所有已连接客户端及其能力信息

#### 响应示例

```json
{
  "clients": [
    {
      "client_id": "qrcode-helper-client-001",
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
                    "default": 0
                  }
                ]
              }
            ]
          }
        ]
      },
      "registered_at": 1704067200,
      "last_heartbeat": 1704067230,
      "status": "online",
      "is_busy": false
    }
  ],
  "summary": {
    "total": 1,
    "online": 1,
    "busy": 0
  }
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|-----|------|------|
| `clients` | array | 客户端列表 |
| `clients[].client_id` | string | 客户端唯一标识 |
| `clients[].device_info` | object | 设备信息 |
| `clients[].capabilities` | object | 客户端能力（apps 和 workflows）|
| `clients[].registered_at` | integer | 注册时间（Unix 秒）|
| `clients[].last_heartbeat` | integer | 最后心跳时间（Unix 秒）|
| `clients[].status` | string | 状态：`online` / `offline` |
| `clients[].is_busy` | boolean | 是否正在执行任务 |
| `summary` | object | 统计信息 |

---

### POST /api/execute

向指定客户端下发任务

#### 请求体

```json
{
  "client_id": "qrcode-helper-client-001",
  "app": "sunlogin",
  "workflow": "execute",
  "params": {
    "image_index": 0
  },
  "timeout": 30
}
```

#### 请求字段说明

| 字段 | 类型 | 必需 | 默认值 | 说明 |
|-----|------|------|--------|------|
| `client_id` | string | ✅ | - | 客户端唯一标识 |
| `app` | string | ✅ | - | 应用名称 |
| `workflow` | string | ✅ | - | workflow 名称 |
| `params` | object | ❌ | `{}` | workflow 参数 |
| `timeout` | integer | ❌ | `30` | 任务超时时间（秒）|

#### 响应示例（成功）

```json
{
  "success": true,
  "result": {
    "type": "result",
    "task_id": "550e8400-e29b-41d4-a716-446655440000",
    "success": true,
    "app": "sunlogin",
    "workflow": "execute",
    "message": "已完成从相册扫码流程，选择了第 0 张图片",
    "duration": 8.5
  }
}
```

#### 响应示例（失败）

```json
{
  "success": false,
  "error": "客户端连接已断开"
}
```

或

```json
{
  "success": false,
  "error": "任务执行失败: 点击扫码按钮失败",
  "code": "EXECUTION_ERROR"
}
```

#### 错误码

| 错误码 | 说明 |
|-------|------|
| `CLIENT_OFFLINE` | 客户端不在线 |
| `CLIENT_BUSY` | 客户端正在执行其他任务 |
| `APP_NOT_FOUND` | 应用不存在 |
| `WORKFLOW_NOT_FOUND` | workflow 不存在 |
| `EXECUTION_ERROR` | 执行过程中出错 |
| `TIMEOUT` | 任务执行超时 |

---

## 使用示例

### curl

#### 查询在线客户端

```bash
curl http://localhost:3000/api/clients
```

#### 执行扫码任务

```bash
curl -X POST http://localhost:3000/api/execute \
  -H "Content-Type: application/json" \
  -d '{
    "client_id": "qrcode-helper-client",
    "app": "sunlogin",
    "workflow": "execute",
    "params": {
      "image_index": 0
    },
    "timeout": 30
  }'
```

### JavaScript/TypeScript

```typescript
// 查询在线客户端
async function getClients() {
  const response = await fetch('/api/clients');
  const data = await response.json();
  return data.clients;
}

// 下发任务
async function executeTask(
  clientId: string,
  app: string,
  workflow: string,
  params: Record<string, any> = {},
  timeout: number = 30
) {
  const response = await fetch('/api/execute', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: clientId,
      app,
      workflow,
      params,
      timeout,
    }),
  });

  const result = await response.json();

  if (!result.success) {
    throw new Error(result.error);
  }

  return result.result;
}

// 示例：执行向日葵扫码
async function scanWithSunlogin() {
  const clients = await getClients();

  // 找到第一个在线且有向日葵应用的客户端
  const client = clients.find(c =>
    c.status === 'online' &&
    !c.is_busy &&
    c.capabilities?.apps?.some(app => app.name === 'sunlogin')
  );

  if (!client) {
    throw new Error('没有可用的客户端');
  }

  const result = await executeTask(
    client.client_id,
    'sunlogin',
    'execute',
    { image_index: 0 }
  );

  console.log('扫码完成:', result.message);
}
```

### Python

```python
import requests

BASE_URL = "http://localhost:3000/api"

# 查询在线客户端
def get_clients():
    response = requests.get(f"{BASE_URL}/clients")
    return response.json()["clients"]

# 下发任务
def execute_task(client_id, app, workflow, params=None, timeout=30):
    response = requests.post(
        f"{BASE_URL}/execute",
        json={
            "client_id": client_id,
            "app": app,
            "workflow": workflow,
            "params": params or {},
            "timeout": timeout,
        }
    )
    result = response.json()

    if not result["success"]:
        raise Exception(result["error"])

    return result["result"]

# 示例：执行向日葵扫码
def scan_with_sunlogin():
    clients = get_clients()

    # 找到第一个在线且有向日葵应用的客户端
    client = next(
        (c for c in clients
         if c["status"] == "online"
         and not c["is_busy"]
         and any(app["name"] == "sunlogin" for app in c.get("capabilities", {}).get("apps", []))),
        None
    )

    if not client:
        raise Exception("没有可用的客户端")

    result = execute_task(
        client["client_id"],
        "sunlogin",
        "execute",
        {"image_index": 0}
    )

    print(f"扫码完成: {result['message']}")
```

---

## 最佳实践

1. **始终检查客户端状态**
   - 在下发任务前，先调用 `/api/clients` 确认客户端在线且空闲
   - 检查 `status === 'online'` 且 `is_busy === false`

2. **合理设置超时**
   - 根据任务复杂度设置合理的 timeout 值（默认 30 秒）
   - 复杂任务可设置更长超时时间

3. **错误处理**
   - 始终处理可能的错误情况
   - 根据错误码提供友好的用户提示

4. **避免并发冲突**
   - 同一个客户端同时只能执行一个任务
   - 检查 `is_busy` 字段避免冲突

5. **日志监控**
   - 查看服务端和客户端日志来诊断问题
   - 日志位置：`logs/web.log` 和 `logs/client.log`
