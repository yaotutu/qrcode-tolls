import { NextResponse } from 'next/server';

interface WorkflowParam {
  name: string;
  type: string;
  default?: any;
  description?: string;
}

interface Workflow {
  name: string;
  description: string;
  params: WorkflowParam[];
}

interface Step {
  name: string;
  description: string;
  params: WorkflowParam[];
}

interface App {
  name: string;
  display_name: string;
  workflows: Workflow[];
  steps: Step[];
}

interface Capabilities {
  apps: App[];
}

declare global {
  // eslint-disable-next-line vars-on-top, no-var
  var getDetailedClients:
    | (() => Array<{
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
      }>)
    | undefined;
  // eslint-disable-next-line vars-on-top, no-var
  var getClientsSummary:
    | (() => {
        total: number;
        registered: number;
        unregistered: number;
      })
    | undefined;
}

export async function GET() {
  try {
    const clients =
      typeof globalThis.getDetailedClients === 'function'
        ? globalThis.getDetailedClients()
        : [];

    const summary =
      typeof globalThis.getClientsSummary === 'function'
        ? globalThis.getClientsSummary()
        : { total: 0, registered: 0, unregistered: 0 };

    return NextResponse.json({
      summary,
      clients,
    });
  } catch (error) {
    console.error('获取客户端列表失败:', error);
    return NextResponse.json(
      { error: '获取客户端列表失败' },
      { status: 500 }
    );
  }
}
