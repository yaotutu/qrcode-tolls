# 开发指南

本文档介绍 QRCode Automation 项目的开发和使用方法。

## 快速开始

### 1. 环境初始化

首次使用需要初始化开发环境：

```bash
./scripts/setup.sh
```

该脚本会自动：
- 检查系统依赖（Node.js、Python、uv）
- 安装 Web 端依赖
- 安装 Client 端依赖
- 创建必要的目录

### 2. 启动服务

#### 启动完整开发环境（推荐）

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

#### 只启动 Web 端

```bash
./scripts/web.sh
```

#### 只启动 Client 端

确保 Web 端已经启动后：

```bash
./scripts/client.sh
```

---

## 使用示例

### 场景：网页端调用客户端执行扫码任务

#### 1. 查询在线客户端及其能力

```bash
curl http://localhost:3000/api/clients
```

响应示例：

```json
{
  "summary": {
    "total": 1,
    "registered": 1,
    "unregistered": 0
  },
  "clients": [
    {
      "client_id": "qrcode-helper-client",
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
      "status": "online",
      "is_busy": false
    }
  ]
}
```

#### 2. 下发任务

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

**成功响应**:

```json
{
  "success": true,
  "result": {
    "task_id": "550e8400-e29b-41d4-a716-446655440000",
    "success": true,
    "app": "sunlogin",
    "workflow": "execute",
    "message": "已完成从相册扫码流程，选择了第 0 张图片",
    "duration": 8.5
  }
}
```

#### 3. 在客户端查看执行日志

```bash
tail -f logs/client.log
```

客户端会显示任务执行过程：

```
============================================================
📥 收到任务: 550e8400-e29b-41d4-a716-446655440000
   应用: sunlogin
   工作流: execute
   参数: {'image_index': 0}
============================================================

============================================================
🚀 向日葵工作流：从相册扫描二维码
============================================================

步骤 1: 启动应用 ✅
步骤 2: 切换到"我的"页面 ✅
步骤 3: 点击扫码按钮 ✅
步骤 4: 等待扫码页面加载 ✅
步骤 5: 点击相册按钮 ✅
步骤 6: 选择第 0 张图片 ✅

✅ 任务执行成功: 550e8400-e29b-41d4-a716-446655440000
   耗时: 8.5 秒
```

---

## 使用 JavaScript/TypeScript 调用

在网页前端中调用：

```typescript
// 查询在线客户端
async function getClients() {
  const response = await fetch('/api/clients');
  const data = await response.json();
  return data.clients;
}

// 下发任务
async function executeTask(clientId: string, app: string, workflow: string, params: any) {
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
      timeout: 30,
    }),
  });

  const result = await response.json();

  if (result.success) {
    console.log('任务执行成功:', result.result);
    return result.result;
  } else {
    console.error('任务执行失败:', result.error);
    throw new Error(result.error);
  }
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

---

## 高级用法

### 1. 带超时的任务执行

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
    "timeout": 60
  }'
```

### 2. 动态选择图片

```bash
# 选择相册中第 5 张图片
curl -X POST http://localhost:3000/api/execute \
  -H "Content-Type: application/json" \
  -d '{
    "client_id": "qrcode-helper-client",
    "app": "sunlogin",
    "workflow": "execute",
    "params": {
      "image_index": 4
    }
  }'
```

### 3. 并发执行多个任务（需要多个客户端）

```typescript
async function executeParallel() {
  const clients = await getClients();
  const onlineClients = clients.filter(c => c.status === 'online' && !c.is_busy);

  // 并发执行
  const promises = onlineClients.map(client =>
    executeTask(client.client_id, 'sunlogin', 'execute', { image_index: 0 })
  );

  const results = await Promise.allSettled(promises);

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      console.log(`客户端 ${index + 1} 执行成功`);
    } else {
      console.error(`客户端 ${index + 1} 执行失败:`, result.reason);
    }
  });
}
```

---

## 错误处理

### 常见错误及解决方案

#### 1. 客户端不在线

```json
{
  "success": false,
  "error": "客户端连接已断开"
}
```

**解决方案**: 检查客户端是否正在运行，查看 WebSocket 连接状态

#### 2. 客户端忙碌

```json
{
  "type": "result",
  "task_id": "...",
  "success": false,
  "error": "设备忙碌，正在执行其他任务",
  "code": "DEVICE_BUSY"
}
```

**解决方案**: 等待当前任务完成后再次尝试

#### 3. 应用或 workflow 不存在

```json
{
  "type": "result",
  "task_id": "...",
  "success": false,
  "error": "应用 'xxx' 不存在",
  "code": "APP_NOT_FOUND"
}
```

**解决方案**: 检查应用名称和 workflow 名称是否正确，使用 `GET /api/clients` 查看可用的 workflows

#### 4. 任务执行超时

```json
{
  "success": false,
  "error": "任务执行超时"
}
```

**解决方案**: 增加 timeout 参数，或检查客户端设备是否正常

---

## 最佳实践

1. **始终检查客户端状态**: 在下发任务前，先调用 `/api/clients` 确认客户端在线且空闲

2. **合理设置超时**: 根据任务复杂度设置合理的 timeout 值（默认 30 秒）

3. **错误处理**: 始终处理可能的错误情况，提供友好的用户提示

4. **避免并发冲突**: 同一个客户端同时只能执行一个任务

5. **日志监控**: 查看服务端和客户端日志来诊断问题
   - Web 日志: `tail -f logs/web.log`
   - Client 日志: `tail -f logs/client.log`

---

## 开发新应用

参见 [Apps 开发指南](./apps.md) 了解如何为新的 Android 应用添加自动化 workflow。

---

## 参考文档

- [WebSocket 协议 v2.0](./protocol.md)
- [HTTP API 文档](./api.md)
- [Apps 开发指南](./apps.md)
