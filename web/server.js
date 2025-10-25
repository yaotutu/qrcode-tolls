/* eslint-disable @typescript-eslint/no-var-requires */
const { createServer } = require('http');
const { parse } = require('url');
const { randomUUID } = require('crypto');
const next = require('next');
const WebSocket = require('ws');

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

const PORT = parseInt(process.env.PORT || '3000', 10);

// 客户端连接缓存：Map<connectionId, clientState>
// clientState = {
//   ws,
//   client_id: connectionId,
//   client_info: {},
//   device_info: {},
//   capabilities: { apps: [] },
//   registered: false,
//   registered_at: null,
//   last_heartbeat: unixSeconds,
//   is_busy: false
// }
const clients = new Map();

// 网页端连接缓存：Set<WebSocket>
const webClients = new Set();

// 任务管理：Map<task_id, taskState>
// taskState = {
//   task_id,
//   client_id,
//   app,
//   workflow,
//   params,
//   status: 'pending' | 'completed' | 'failed',
//   result: null,
//   created_at: unixSeconds,
//   completed_at: null,
//   resolve: function,  // Promise resolve
//   reject: function    // Promise reject
// }
const tasks = new Map();

/**
 * 向所有网页端推送客户端列表更新
 */
const broadcastClientsUpdate = () => {
  const clientsData = globalThis.getDetailedClients();
  const summary = globalThis.getClientsSummary();

  const message = JSON.stringify({
    type: 'clients_update',
    data: {
      summary,
      clients: clientsData,
    },
    timestamp: Math.floor(Date.now() / 1000),
  });

  let count = 0;
  webClients.forEach((ws) => {
    if (ws.readyState === 1) {
      ws.send(message);
      count++;
    }
  });

  if (count > 0) {
    console.log(`[WebSocket] 已向 ${count} 个网页端推送客户端状态更新`);
  }
};

/**
 * 清理断开连接的客户端
 */
const removeClient = (clientId) => {
  const client = clients.get(clientId);
  if (!client) return;

  const label = client.client_id || clientId;
  console.log(`[WebSocket] 移除客户端: ${label}`);
  clients.delete(clientId);

  // 通知网页端客户端列表已更新
  broadcastClientsUpdate();
};

function handleRegister(clientId, data) {
  const client = clients.get(clientId);
  if (!client) return;

  const requestedClientId = data.client_id;
  const clientInfo = data.client_info || {};
  const deviceInfo = data.device_info || {};
  const capabilities = data.capabilities || { apps: [] };

  let conflict = false;
  for (const [id, c] of clients.entries()) {
    if (id !== clientId && c.client_id === requestedClientId && c.registered) {
      conflict = true;
      break;
    }
  }

  const serverTime = Math.floor(Date.now() / 1000);

  if (conflict) {
    client.ws.send(
      JSON.stringify({
        type: 'register_ack',
        success: false,
        error: '客户端ID已存在',
        code: 'CLIENT_ID_CONFLICT',
        server_time: serverTime,
      })
    );
    console.log(`[WebSocket] 注册失败: client_id冲突 - ${requestedClientId}`);
    return;
  }

  client.client_id = requestedClientId;
  client.client_info = clientInfo;
  client.device_info = deviceInfo;
  client.capabilities = capabilities;
  client.registered = true;
  client.registered_at = serverTime;
  client.last_heartbeat = serverTime;
  client.is_busy = false;

  client.ws.send(
    JSON.stringify({
      type: 'register_ack',
      success: true,
      message: '注册成功',
      server_time: serverTime,
    })
  );

  console.log(`[WebSocket] 客户端注册成功: ${requestedClientId}`);
  console.log(`[WebSocket] 设备信息:`, deviceInfo);
  console.log(
    `[WebSocket] 可用应用数: ${capabilities.apps?.length || 0}`
  );

  // 通知网页端客户端列表已更新
  broadcastClientsUpdate();
}

function handleHeartbeat(clientId, data) {
  const client = clients.get(clientId);
  if (!client) {
    console.warn(`[WebSocket] 收到心跳但客户端不存在: ${clientId}`);
    return;
  }

  const heartbeatClientId = data.client_id;
  const timestamp = data.timestamp;
  const isBusy = data.is_busy || false;

  if (client.registered && heartbeatClientId !== client.client_id) {
    console.warn(
      `[WebSocket] 心跳client_id不匹配: ${heartbeatClientId} vs ${client.client_id}`
    );
    return;
  }

  const wasBusy = client.is_busy;
  const oldHeartbeat = client.last_heartbeat;
  const now = Math.floor(Date.now() / 1000);
  client.last_heartbeat = now;
  client.is_busy = isBusy;

  const delay = now - oldHeartbeat;
  console.log(
    `[WebSocket] 💓 收到心跳: ${heartbeatClientId || clientId} (忙碌: ${isBusy}, 距上次: ${delay}秒)`
  );

  // 如果 is_busy 状态变化，通知网页端
  if (wasBusy !== isBusy) {
    broadcastClientsUpdate();
  }
}

/**
 * 向所有网页端推送任务结果通知
 */
const broadcastTaskResult = (task, result) => {
  const message = JSON.stringify({
    type: 'task_result',
    data: {
      task_id: task.task_id,
      client_id: task.client_id,
      app: task.app,
      task_type: task.task_type,
      name: task.name,
      success: result.success,
      message: result.message,
      error: result.error,
      duration: result.duration,
    },
    timestamp: Math.floor(Date.now() / 1000),
  });

  let count = 0;
  webClients.forEach((ws) => {
    if (ws.readyState === 1) {
      ws.send(message);
      count++;
    }
  });

  if (count > 0) {
    console.log(`[WebSocket] 已向 ${count} 个网页端推送任务结果`);
  }
};

/**
 * 处理任务结果
 */
function handleResult(clientId, data) {
  const taskId = data.task_id;
  const task = tasks.get(taskId);

  if (!task) {
    console.warn(`[WebSocket] 收到未知任务的结果: ${taskId}`);
    return;
  }

  const serverTime = Math.floor(Date.now() / 1000);
  task.status = data.success ? 'completed' : 'failed';
  task.result = data;
  task.completed_at = serverTime;

  console.log(`[WebSocket] 任务结果: ${taskId}`);
  console.log(
    `  状态: ${data.success ? '成功' : '失败'}, 耗时: ${data.duration || 'N/A'} 秒`
  );
  if (!data.success) {
    console.log(`  错误: ${data.error}`);
  }

  // 向所有网页端推送任务结果通知
  broadcastTaskResult(task, data);

  // 推送客户端状态更新（任务完成后客户端可能变为非忙碌状态）
  broadcastClientsUpdate();

  // 解决 Promise
  if (task.resolve) {
    task.resolve(data);
  }
}

/**
 * 向指定客户端下发任务
 */
const sendTask = (clientId, app, name, params = {}, timeout = 30, taskType = 'workflow') => {
  return new Promise((resolve, reject) => {
    // 查找客户端 - 支持通过 client_id 或 temp_id 查找
    let client = clients.get(clientId);

    // 如果通过 temp_id 找不到，尝试通过 client_id 查找
    if (!client) {
      for (const [tempId, c] of clients.entries()) {
        if (c.client_id === clientId && c.registered) {
          client = c;
          break;
        }
      }
    }

    if (!client) {
      reject(new Error('客户端不存在'));
      return;
    }

    if (!client.registered) {
      reject(new Error('客户端未注册'));
      return;
    }

    if (client.ws.readyState !== 1) {
      reject(new Error('客户端连接已断开'));
      return;
    }

    // 生成任务ID
    const { v4: uuidv4 } = require('uuid');
    const taskId = uuidv4();

    // 创建任务
    const task = {
      task_id: taskId,
      client_id: clientId,
      app,
      task_type: taskType,
      name,  // workflow 或 step 的名称
      params,
      status: 'pending',
      result: null,
      created_at: Math.floor(Date.now() / 1000),
      completed_at: null,
      resolve,
      reject,
    };

    tasks.set(taskId, task);

    // 构建任务消息
    const taskMessage = {
      type: 'task',
      task_id: taskId,
      app,
      task_type: taskType,
      params,
      timeout,
    };

    // 根据 task_type 添加对应的字段
    if (taskType === 'step') {
      taskMessage.step = name;
    } else {
      taskMessage.workflow = name;
    }

    const message = JSON.stringify(taskMessage);

    client.ws.send(message);
    console.log(`[WebSocket] 已下发任务: ${taskId} -> ${clientId}`);
    console.log(`  应用: ${app}, 类型: ${taskType}, 名称: ${name}`);

    // 设置超时
    setTimeout(() => {
      const currentTask = tasks.get(taskId);
      if (currentTask && currentTask.status === 'pending') {
        currentTask.status = 'failed';
        currentTask.result = { error: '任务执行超时', code: 'TIMEOUT' };
        reject(new Error('任务执行超时'));
        tasks.delete(taskId);
      }
    }, (timeout + 5) * 1000);
  });
};

/**
 * 广播二维码信息给所有在线客户端
 */
const broadcastQRCode = (qrcodeData) => {
  const { v4: uuidv4 } = require('uuid');
  const pushId = uuidv4();
  const serverTime = Math.floor(Date.now() / 1000);

  const payload = {
    type: 'qrcode_push',
    push_id: pushId,
    data: {
      id: qrcodeData.id,
      content: qrcodeData.content,
      timestamp: qrcodeData.timestamp,
      type: qrcodeData.type,
    },
    server_time: serverTime,
  };

  const message = JSON.stringify(payload);
  let pushedCount = 0;
  clients.forEach((client) => {
    if (client.registered && client.ws.readyState === 1) {
      client.ws.send(message);
      pushedCount += 1;
    }
  });

  console.log(
    `[WebSocket] 广播二维码: push_id=${pushId}, 推送给${pushedCount}个已注册客户端`
  );

  return pushedCount;
};

// 注入全局方法，便于 API 调用
globalThis.broadcastQRCode = broadcastQRCode;
globalThis.sendTask = sendTask;

globalThis.getConnectedClientsCount = () => {
  let count = 0;
  clients.forEach((client) => {
    if (client.registered) {
      count += 1;
    }
  });
  return count;
};

globalThis.getAllClients = () => {
  const list = [];
  clients.forEach((client) => {
    if (client.registered) {
      list.push({
        client_id: client.client_id,
        client_info: client.client_info,
        device_info: client.device_info,
        capabilities: client.capabilities,
        registered_at: client.registered_at,
        last_heartbeat: client.last_heartbeat,
        is_busy: client.is_busy,
      });
    }
  });
  return list;
};

globalThis.getTask = (taskId) => {
  const task = tasks.get(taskId);
  if (!task) return null;

  return {
    task_id: task.task_id,
    client_id: task.client_id,
    app: task.app,
    workflow: task.workflow,
    params: task.params,
    status: task.status,
    result: task.result,
    created_at: task.created_at,
    completed_at: task.completed_at,
  };
};

globalThis.getDetailedClients = () => {
  const now = Math.floor(Date.now() / 1000);
  const list = [];

  clients.forEach((client, tempId) => {
    const heartbeatDelay = now - client.last_heartbeat;
    let status = 'online';
    if (heartbeatDelay > 90) {
      status = 'offline';
    } else if (heartbeatDelay > 60) {
      status = 'warning';
    }

    list.push({
      temp_id: tempId,
      client_id: client.client_id,
      client_info: client.client_info,
      device_info: client.device_info,
      capabilities: client.capabilities,
      registered: client.registered,
      registered_at: client.registered_at,
      last_heartbeat: client.last_heartbeat,
      heartbeat_delay: heartbeatDelay,
      status,
      is_busy: client.is_busy,
    });
  });

  return list;
};

globalThis.getClientsSummary = () => {
  let total = 0;
  let registered = 0;
  let unregistered = 0;

  clients.forEach((client) => {
    total += 1;
    if (client.registered) {
      registered += 1;
    } else {
      unregistered += 1;
    }
  });

  return { total, registered, unregistered };
};

const bootstrap = async () => {
  await app.prepare();

  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  });

  const wss = new WebSocket.Server({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    try {
      const { pathname } = new URL(req.url, `http://${req.headers.host}`);
      if (pathname !== '/ws') {
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } catch (error) {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    const clientId = randomUUID();
    let isWebClient = false;

    const clientState = {
      ws,
      client_id: clientId,
      client_info: {},
      device_info: {},
      capabilities: { apps: [] },
      registered: false,
      registered_at: null,
      last_heartbeat: Math.floor(Date.now() / 1000),
      is_busy: false,
    };

    clients.set(clientId, clientState);

    ws.on('message', (raw) => {
      try {
        const message = JSON.parse(raw.toString());

        if (!message || typeof message.type !== 'string') {
          console.warn('[WebSocket] 收到无效的消息类型');
          return;
        }

        switch (message.type) {
          case 'subscribe':
            // 网页端订阅客户端状态更新
            isWebClient = true;
            clients.delete(clientId); // 从客户端列表中移除
            webClients.add(ws);
            console.log(`[WebSocket] 网页端订阅客户端状态更新`);
            // 立即推送当前状态
            broadcastClientsUpdate();
            break;
          case 'register':
            handleRegister(clientId, message);
            break;
          case 'heartbeat':
            handleHeartbeat(clientId, message);
            break;
          case 'result':
            handleResult(clientId, message);
            break;
          case 'pong':
            console.log(`[WebSocket] 收到pong: ${clientId}`);
            break;
          default:
            console.warn(`[WebSocket] 未处理的消息类型: ${message.type}`);
        }
      } catch (error) {
        console.warn('[WebSocket] 无法解析客户端消息', error);
      }
    });

    ws.on('close', () => {
      if (isWebClient) {
        webClients.delete(ws);
        console.log(`[WebSocket] 网页端断开连接`);
      } else {
        removeClient(clientId);
      }
    });

    ws.on('error', () => {
      if (isWebClient) {
        webClients.delete(ws);
        console.log(`[WebSocket] 网页端连接错误`);
      } else {
        removeClient(clientId);
      }
    });
  });

  // 心跳检测，清理闲置连接
  setInterval(() => {
    const now = Math.floor(Date.now() / 1000);
    const timeout = 90; // 90秒超时（允许错过2次心跳）

    clients.forEach((client, clientId) => {
      const heartbeatDelay = now - client.last_heartbeat;
      if (heartbeatDelay > timeout) {
        console.log(
          `[WebSocket] 客户端超时,关闭连接: ${client.client_id || clientId} (${heartbeatDelay}秒无心跳)`
        );
        try {
          client.ws.close();
        } catch (error) {
          // ignore close error
        }
        clients.delete(clientId);
      }
    });
  }, 30000); // 每30秒检查一次

  server.listen(PORT, () => {
    console.log(`> Server ready on http://localhost:${PORT}`);
  });
};

bootstrap().catch((error) => {
  console.error('Failed to start server', error);
  process.exit(1);
});
