import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const DATA_FILE = path.join(process.cwd(), 'data', 'qrcode-data.json');

interface QRCodeData {
  id: string;
  content: string;
  timestamp: string;
  type: 'url' | 'text' | 'other';
}

declare global {
  // eslint-disable-next-line no-var
  var broadcastQRCode: ((data: QRCodeData) => number) | undefined;
}

const testData = [
  'https://www.example.com',
  'https://github.com/anthropics/claude',
  'https://www.google.com/search?q=WebSocket测试',
  'https://docs.anthropic.com',
  '这是一条模拟的二维码测试数据',
  'WebSocket推送功能测试',
  '测试文本内容 - ' + new Date().toLocaleString('zh-CN'),
  'https://www.npmjs.com/package/ws',
];

function getContentType(content: string): 'url' | 'text' | 'other' {
  try {
    new URL(content);
    return 'url';
  } catch {
    return 'text';
  }
}

async function ensureDataFile(): Promise<QRCodeData[]> {
  try {
    const dataDir = path.dirname(DATA_FILE);
    await fs.mkdir(dataDir, { recursive: true });

    const data = await fs.readFile(DATA_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    await fs.writeFile(DATA_FILE, JSON.stringify([], null, 2));
    return [];
  }
}

export async function POST() {
  try {
    const content = testData[Math.floor(Math.random() * testData.length)];
    const data = await ensureDataFile();

    const newRecord: QRCodeData = {
      id: uuidv4(),
      content,
      timestamp: new Date().toISOString(),
      type: getContentType(content),
    };

    data.unshift(newRecord);
    await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));

    let pushedCount = 0;
    let pushed = false;

    if (typeof globalThis.broadcastQRCode === 'function') {
      pushedCount = globalThis.broadcastQRCode(newRecord);
      pushed = pushedCount > 0;
    }

    return NextResponse.json({
      success: true,
      record: newRecord,
      pushed,
      pushed_count: pushedCount,
      message: pushed
        ? `模拟扫码成功，已推送给${pushedCount}个客户端`
        : '模拟扫码成功，但没有客户端在线',
    });
  } catch (error) {
    console.error('模拟扫码失败:', error);
    return NextResponse.json(
      {
        success: false,
        error: '模拟扫码失败',
        message: '服务器错误，请稍后重试',
      },
      { status: 500 }
    );
  }
}
