import { NextRequest, NextResponse } from 'next/server';

declare global {
  // eslint-disable-next-line no-var
  var sendTask:
    | ((
        clientId: string,
        app: string,
        name: string,
        params?: Record<string, any>,
        timeout?: number,
        taskType?: 'workflow' | 'step'
      ) => Promise<any>)
    | undefined;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      client_id,
      app,
      task_type = 'workflow',
      workflow,
      step,
      params = {},
      timeout = 30
    } = body;

    // 验证必需参数
    if (!client_id || !app) {
      return NextResponse.json(
        { error: '缺少必需参数: client_id, app' },
        { status: 400 }
      );
    }

    // 根据 task_type 确定要执行的名称
    const taskName = task_type === 'step' ? step : workflow;

    if (!taskName) {
      return NextResponse.json(
        { error: `缺少必需参数: ${task_type === 'step' ? 'step' : 'workflow'}` },
        { status: 400 }
      );
    }

    // 验证全局方法存在
    if (typeof globalThis.sendTask !== 'function') {
      return NextResponse.json(
        { error: 'WebSocket 服务未就绪' },
        { status: 503 }
      );
    }

    // 下发任务（兼容新旧格式）
    try {
      const result = await globalThis.sendTask(
        client_id,
        app,
        taskName,
        params,
        timeout,
        task_type
      );

      return NextResponse.json({
        success: true,
        result,
      });
    } catch (error: any) {
      return NextResponse.json(
        {
          success: false,
          error: error.message || '任务执行失败',
        },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error('执行任务失败:', error);
    return NextResponse.json(
      { error: '执行任务失败' },
      { status: 500 }
    );
  }
}
