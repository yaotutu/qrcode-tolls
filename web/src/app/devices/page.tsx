'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

type WorkflowParam = {
  name: string;
  type: string;
  default?: any;
  description?: string;
};

type Workflow = {
  name: string;
  description: string;
  params: WorkflowParam[];
};

type Step = {
  name: string;
  description: string;
  params: WorkflowParam[];
};

type App = {
  name: string;
  display_name: string;
  workflows: Workflow[];
  steps: Step[];
};

type Capabilities = {
  apps: App[];
};

type ClientDetail = {
  temp_id: string;
  client_id: string;
  client_info: {
    platform?: string;
    version?: string;
    app_name?: string;
  };
  device_info?: {
    brand?: string;
    model?: string;
    android_version?: string;
    screen_size?: string;
  };
  capabilities?: Capabilities;
  registered: boolean;
  registered_at: number | null;
  last_heartbeat: number;
  heartbeat_delay: number;
  status: 'online' | 'warning' | 'offline';
  is_busy?: boolean;
};

type ClientSummary = {
  total: number;
  registered: number;
  unregistered: number;
};

type ClientsResponse = {
  summary: ClientSummary;
  clients: ClientDetail[];
};

type TaskNotification = {
  id: string;
  task_id: string;
  client_id: string;
  app: string;
  task_type: 'workflow' | 'step';
  name: string;
  success: boolean;
  message?: string;
  error?: string;
  duration?: number;
  timestamp: number;
};

const STATUS_COLORS: Record<ClientDetail['status'], string> = {
  online: 'bg-green-500',
  warning: 'bg-yellow-500',
  offline: 'bg-red-500',
};

const formatRelativeTime = (timestamp: number | null) => {
  if (!timestamp) return '未知';

  const now = Math.floor(Date.now() / 1000);
  const diff = now - timestamp;

  if (diff < 0) return '刚刚';
  if (diff < 60) return `${diff}秒前`;
  if (diff < 3600) return `${Math.floor(diff / 60)}分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`;

  const date = new Date(timestamp * 1000);
  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const StatusIndicator = ({ status }: { status: ClientDetail['status'] }) => {
  return (
    <div
      className={`w-3 h-3 rounded-full ${STATUS_COLORS[status] || 'bg-gray-500'}`}
    />
  );
};

export default function DevicesPage() {
  const [data, setData] = useState<ClientsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [selectedClient, setSelectedClient] = useState<string | null>(null);
  const [executing, setExecuting] = useState(false);
  const [notifications, setNotifications] = useState<TaskNotification[]>([]);
  const [qrcodeText, setQrcodeText] = useState<string>('');

  // WebSocket 连接逻辑
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: NodeJS.Timeout | null = null;

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;

      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        console.log('[WebSocket] 已连接到服务器');
        setConnected(true);
        setLoading(false);

        // 发送订阅消息
        ws?.send(JSON.stringify({ type: 'subscribe' }));
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);

          if (message.type === 'clients_update') {
            setData(message.data);
          } else if (message.type === 'task_result') {
            // 接收任务结果通知
            const notification: TaskNotification = {
              id: `${message.data.task_id}-${Date.now()}`,
              ...message.data,
              timestamp: message.timestamp,
            };

            setNotifications((prev) => [notification, ...prev].slice(0, 10)); // 最多保留 10 条

            // 5 秒后自动清除
            setTimeout(() => {
              setNotifications((prev) =>
                prev.filter((n) => n.id !== notification.id)
              );
            }, 5000);
          }
        } catch (error) {
          console.error('[WebSocket] 解析消息失败:', error);
        }
      };

      ws.onclose = () => {
        console.log('[WebSocket] 连接已关闭');
        setConnected(false);

        // 3 秒后自动重连
        reconnectTimer = setTimeout(() => {
          console.log('[WebSocket] 尝试重新连接...');
          connect();
        }, 3000);
      };

      ws.onerror = (error) => {
        console.error('[WebSocket] 连接错误:', error);
        setConnected(false);
      };
    };

    connect();

    return () => {
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }
      if (ws) {
        ws.close();
      }
    };
  }, []);

  const handleExecute = async (
    clientId: string,
    app: string,
    name: string,
    params: Record<string, any>,
    taskType: 'workflow' | 'step' = 'workflow'
  ) => {
    setExecuting(true);

    // 自动添加二维码文本参数
    const finalParams = {
      ...params,
      qrcode_text: qrcodeText,
    };

    try {
      const response = await fetch('/api/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: clientId,
          app,
          task_type: taskType,
          [taskType]: name, // workflow: name 或 step: name
          params: finalParams,
          timeout: 60,
        }),
      });

      const result = await response.json();

      if (!result.success) {
        // 任务下发失败，手动创建通知
        const notification: TaskNotification = {
          id: `error-${Date.now()}`,
          task_id: 'N/A',
          client_id: clientId,
          app,
          task_type: taskType,
          name,
          success: false,
          error: result.error || '任务下发失败',
          timestamp: Math.floor(Date.now() / 1000),
        };

        setNotifications((prev) => [notification, ...prev].slice(0, 10));

        setTimeout(() => {
          setNotifications((prev) => prev.filter((n) => n.id !== notification.id));
        }, 5000);
      }
      // 如果下发成功，等待 WebSocket 推送任务结果通知
    } catch (error) {
      console.error('执行任务失败:', error);
      // 网络错误，手动创建通知
      const notification: TaskNotification = {
        id: `error-${Date.now()}`,
        task_id: 'N/A',
        client_id: clientId,
        app,
        task_type: taskType,
        name,
        success: false,
        error: '网络错误',
        timestamp: Math.floor(Date.now() / 1000),
      };

      setNotifications((prev) => [notification, ...prev].slice(0, 10));

      setTimeout(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== notification.id));
      }, 5000);
    } finally {
      setExecuting(false);
    }
  };

  const renderStatusEmoji = (status: ClientDetail['status']) => {
    switch (status) {
      case 'online':
        return '🟢';
      case 'warning':
        return '🟡';
      case 'offline':
        return '🔴';
      default:
        return '⚪️';
    }
  };

  const selectedClientData = data?.clients.find(
    (c) => c.client_id === selectedClient
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-gray-50 flex flex-col">
      {/* Task Result Notifications */}
      {notifications.length > 0 && (
        <div className="fixed top-4 right-4 z-50 space-y-2 max-w-md">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              className={`p-4 rounded-xl shadow-lg border-l-4 animate-slide-in ${
                notif.success
                  ? 'bg-white border-green-500'
                  : 'bg-white border-red-500'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">
                      {notif.success ? '✅' : '❌'}
                    </span>
                    <span className="font-semibold text-gray-900">
                      {notif.success ? '任务成功' : '任务失败'}
                    </span>
                  </div>
                  <div className="text-sm text-gray-600 space-y-1">
                    <div>
                      <span className="font-medium">客户端:</span>{' '}
                      {notif.client_id}
                    </div>
                    <div>
                      <span className="font-medium">任务:</span> {notif.app} /{' '}
                      {notif.name}
                    </div>
                    {notif.message && (
                      <div className="text-green-700">{notif.message}</div>
                    )}
                    {notif.error && (
                      <div className="text-red-700">{notif.error}</div>
                    )}
                    {notif.duration !== undefined && (
                      <div className="text-gray-500">
                        耗时: {notif.duration.toFixed(2)} 秒
                      </div>
                    )}
                  </div>
                </div>
                <button
                  onClick={() =>
                    setNotifications((prev) =>
                      prev.filter((n) => n.id !== notif.id)
                    )
                  }
                  className="text-gray-400 hover:text-gray-600 text-xl leading-none"
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Header */}
      <div className="bg-blue-600 text-white p-4 sm:p-5 flex items-center justify-between shadow-md sticky top-0 z-10">
        <Link
          href="/scanner"
          className="text-base sm:text-lg font-medium hover:text-blue-200 transition-colors duration-150 min-h-[44px] flex items-center"
        >
          ← 扫码
        </Link>
        <h1 className="text-xl sm:text-2xl font-bold">设备管理</h1>
        <div className="flex items-center gap-2">
          <div
            className={`px-3 sm:px-4 py-2 rounded-full text-sm sm:text-base font-medium transition-all duration-150 min-h-[44px] flex items-center gap-2 ${
              connected
                ? 'bg-green-500/90 text-white'
                : 'bg-red-500/90 text-white'
            }`}
          >
            <div
              className={`w-2 h-2 rounded-full ${
                connected ? 'bg-white animate-pulse' : 'bg-white/70'
              }`}
            />
            {connected ? '实时连接' : '连接断开'}
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6 flex-1">
        {/* Summary Cards */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4 mb-6">
          <div className="bg-white rounded-2xl shadow-md p-4 text-center">
            <p className="text-sm text-gray-500">总连接</p>
            <p className="text-2xl font-bold text-gray-900">
              {data?.summary.total ?? (loading ? '-' : 0)}
            </p>
          </div>
          <div className="bg-white rounded-2xl shadow-md p-4 text-center">
            <p className="text-sm text-gray-500">在线</p>
            <p className="text-2xl font-bold text-green-600">
              {data?.clients.filter((c) => c.status === 'online').length ?? 0}
            </p>
          </div>
          <div className="bg-white rounded-2xl shadow-md p-4 text-center">
            <p className="text-sm text-gray-500">忙碌</p>
            <p className="text-2xl font-bold text-amber-500">
              {data?.clients.filter((c) => c.is_busy).length ?? 0}
            </p>
          </div>
        </div>

        {/* QR Code Text Input */}
        <div className="bg-white rounded-2xl shadow-md p-4 mb-6">
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            📝 二维码内容（将传递给所有任务）
          </label>
          <textarea
            value={qrcodeText}
            onChange={(e) => setQrcodeText(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            placeholder="输入二维码文本内容，例如：https://example.com"
            rows={3}
          />
          <div className="mt-2 text-xs text-gray-500">
            当前字符数: {qrcodeText.length}
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl shadow-lg">
            <div className="w-12 h-12 border-[6px] border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
            <span className="text-gray-600 font-medium">加载中...</span>
          </div>
        ) : !data || data.clients.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl shadow-lg space-y-4">
            <div className="text-6xl">📱</div>
            <h3 className="text-xl font-semibold text-gray-700">
              暂无连接的客户端
            </h3>
            <p className="text-gray-500">等待客户端连接</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left: Client List */}
            <div className="space-y-3">
              <h2 className="text-lg font-semibold text-gray-800 mb-3">
                客户端列表
              </h2>
              {data.clients.map((client) => (
                <div
                  key={client.temp_id}
                  onClick={() =>
                    setSelectedClient(
                      selectedClient === client.client_id
                        ? null
                        : client.client_id
                    )
                  }
                  className={`bg-white rounded-xl shadow-md p-4 cursor-pointer transition-all duration-200 ${
                    selectedClient === client.client_id
                      ? 'ring-2 ring-blue-500 shadow-lg'
                      : 'hover:shadow-lg'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <StatusIndicator status={client.status} />
                      <span className="font-semibold text-gray-900">
                        {renderStatusEmoji(client.status)}{' '}
                        {client.client_id || client.temp_id}
                      </span>
                    </div>
                    {client.is_busy && (
                      <span className="px-2 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                        忙碌中
                      </span>
                    )}
                  </div>

                  {client.device_info && (
                    <div className="mt-2 text-sm text-gray-600">
                      📱 {client.device_info.brand} {client.device_info.model}{' '}
                      (Android {client.device_info.android_version})
                    </div>
                  )}

                  <div className="mt-2 text-xs text-gray-500">
                    💓 {formatRelativeTime(client.last_heartbeat)}心跳
                  </div>

                  {client.capabilities && client.capabilities.apps.length > 0 && (
                    <div className="mt-2 text-xs text-blue-600">
                      📦 {client.capabilities.apps.length} 个应用可用
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Right: Workflows */}
            <div>
              <h2 className="text-lg font-semibold text-gray-800 mb-3">
                可用操作
              </h2>
              {selectedClientData ? (
                <div className="bg-white rounded-xl shadow-md p-4">
                  <h3 className="font-semibold text-gray-900 mb-3">
                    {selectedClientData.client_id}
                  </h3>

                  {!selectedClientData.capabilities ||
                  selectedClientData.capabilities.apps.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      该客户端未上报任何应用
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {selectedClientData.capabilities.apps.map((app) => (
                        <div
                          key={app.name}
                          className="border border-gray-200 rounded-lg p-3"
                        >
                          <h4 className="font-semibold text-gray-800 mb-3">
                            📱 {app.display_name}
                          </h4>

                          {/* Workflows Section */}
                          {app.workflows && app.workflows.length > 0 && (
                            <div className="mb-3">
                              <h5 className="text-sm font-semibold text-gray-600 mb-2">
                                🔄 Workflows ({app.workflows.length})
                              </h5>
                              <div className="space-y-2">
                                {app.workflows.map((workflow) => (
                                  <TaskExecutor
                                    key={workflow.name}
                                    clientId={selectedClientData.client_id}
                                    app={app.name}
                                    task={workflow}
                                    taskType="workflow"
                                    onExecute={handleExecute}
                                    disabled={
                                      executing ||
                                      selectedClientData.is_busy ||
                                      selectedClientData.status === 'offline'
                                    }
                                  />
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Steps Section */}
                          {app.steps && app.steps.length > 0 && (
                            <div>
                              <h5 className="text-sm font-semibold text-gray-600 mb-2">
                                ⚡ Steps ({app.steps.length})
                              </h5>
                              <div className="space-y-2">
                                {app.steps.map((step) => (
                                  <TaskExecutor
                                    key={step.name}
                                    clientId={selectedClientData.client_id}
                                    app={app.name}
                                    task={step}
                                    taskType="step"
                                    onExecute={handleExecute}
                                    disabled={
                                      executing ||
                                      selectedClientData.is_busy ||
                                      selectedClientData.status === 'offline'
                                    }
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white rounded-xl shadow-md p-8 text-center text-gray-500">
                  <div className="text-5xl mb-3">👈</div>
                  <p>请选择一个客户端查看可用操作</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Task Executor Component (支持 workflow 和 step)
function TaskExecutor({
  clientId,
  app,
  task,
  taskType,
  onExecute,
  disabled,
}: {
  clientId: string;
  app: string;
  task: Workflow | Step;
  taskType: 'workflow' | 'step';
  onExecute: (
    clientId: string,
    app: string,
    name: string,
    params: Record<string, any>,
    taskType: 'workflow' | 'step'
  ) => Promise<void>;
  disabled: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [params, setParams] = useState<Record<string, any>>({});

  // Initialize params with defaults
  useEffect(() => {
    const defaultParams: Record<string, any> = {};
    task.params.forEach((param) => {
      if (param.default !== undefined) {
        defaultParams[param.name] = param.default;
      }
    });
    setParams(defaultParams);
  }, [task]);

  const handleExecute = () => {
    onExecute(clientId, app, task.name, params, taskType);
    setExpanded(false);
  };

  const hasParams = task.params && task.params.length > 0;

  const typeIcon = taskType === 'workflow' ? '🔄' : '⚡';
  const typeBgColor = taskType === 'workflow' ? 'bg-blue-50' : 'bg-purple-50';

  return (
    <div className={`${typeBgColor} rounded-lg p-3`}>
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <p className="font-medium text-gray-900">
            {typeIcon} {task.description}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {task.name}
            {hasParams && ` • ${task.params.length} 个参数`}
          </p>
        </div>
        {hasParams && (
          <button
            onClick={() => setExpanded(!expanded)}
            className="ml-2 px-3 py-1 text-sm text-blue-600 hover:bg-blue-100 rounded"
          >
            {expanded ? '收起' : '展开'}
          </button>
        )}
      </div>

      {expanded && hasParams && (
        <div className="mt-3 space-y-2 border-t border-gray-300 pt-3">
          {task.params.map((param) => (
            <div key={param.name}>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {param.name}
                {param.description && (
                  <span className="text-gray-500 font-normal ml-1">
                    - {param.description}
                  </span>
                )}
              </label>
              <input
                type={param.type === 'int' ? 'number' : 'text'}
                value={params[param.name] ?? ''}
                onChange={(e) =>
                  setParams({
                    ...params,
                    [param.name]:
                      param.type === 'int'
                        ? parseInt(e.target.value) || 0
                        : e.target.value,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder={
                  param.default !== undefined
                    ? `默认: ${param.default}`
                    : undefined
                }
              />
            </div>
          ))}
        </div>
      )}

      <button
        onClick={handleExecute}
        disabled={disabled}
        className="mt-3 w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-medium rounded-lg transition-colors duration-150 disabled:cursor-not-allowed"
      >
        {disabled ? '不可用' : '执行'}
      </button>
    </div>
  );
}
