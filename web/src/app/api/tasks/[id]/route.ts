import { NextRequest, NextResponse } from 'next/server';

interface TaskResult {
  task_id: string;
  client_id: string;
  app: string;
  workflow: string;
  params: Record<string, any>;
  status: 'pending' | 'completed' | 'failed';
  result: any;
  created_at: number;
  completed_at: number | null;
}

declare global {
  // eslint-disable-next-line no-var
  var getTask: ((taskId: string) => TaskResult | null) | undefined;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: taskId } = await params;

    if (!taskId) {
      return NextResponse.json(
        { error: '缺少任务 ID' },
        { status: 400 }
      );
    }

    // 验证全局方法存在
    if (typeof globalThis.getTask !== 'function') {
      return NextResponse.json(
        { error: 'WebSocket 服务未就绪' },
        { status: 503 }
      );
    }

    const task = globalThis.getTask(taskId);

    if (!task) {
      return NextResponse.json(
        { error: '任务不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json(task);
  } catch (error) {
    console.error('查询任务失败:', error);
    return NextResponse.json(
      { error: '查询任务失败' },
      { status: 500 }
    );
  }
}
