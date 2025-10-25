import { NextRequest, NextResponse } from 'next/server';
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
  var broadcastQRCode: ((data: QRCodeData) => void) | undefined;
}

// 确保数据目录和文件存在
async function ensureDataFile(): Promise<QRCodeData[]> {
  try {
    const dataDir = path.dirname(DATA_FILE);
    await fs.mkdir(dataDir, { recursive: true });
    
    const data = await fs.readFile(DATA_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    // 文件不存在，创建空数组
    await fs.writeFile(DATA_FILE, JSON.stringify([], null, 2));
    return [];
  }
}

// 判断内容类型
function getContentType(content: string): 'url' | 'text' | 'other' {
  try {
    new URL(content);
    return 'url';
  } catch {
    return 'text';
  }
}

// GET - 获取所有二维码记录
export async function GET() {
  try {
    const data = await ensureDataFile();
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: '获取数据失败' },
      { status: 500 }
    );
  }
}

// POST - 保存新的二维码数据
export async function POST(request: NextRequest) {
  try {
    const { content } = await request.json();
    
    if (!content || typeof content !== 'string') {
      return NextResponse.json(
        { error: '无效的二维码内容' },
        { status: 400 }
      );
    }

    const data = await ensureDataFile();
    
    const newRecord: QRCodeData = {
      id: uuidv4(),
      content: content.trim(),
      timestamp: new Date().toISOString(),
      type: getContentType(content.trim())
    };

    data.unshift(newRecord); // 新记录添加到开头
    await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));

    // 广播给所有 WebSocket 客户端
    if (typeof globalThis.broadcastQRCode === 'function') {
      globalThis.broadcastQRCode(newRecord);
    }

    return NextResponse.json(newRecord);
  } catch (error) {
    return NextResponse.json(
      { error: '保存数据失败' },
      { status: 500 }
    );
  }
}

// DELETE - 删除指定记录
export async function DELETE(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: '缺少记录ID' },
        { status: 400 }
      );
    }

    const data = await ensureDataFile();
    const filteredData = data.filter(item => item.id !== id);

    if (data.length === filteredData.length) {
      return NextResponse.json(
        { error: '记录不存在' },
        { status: 404 }
      );
    }

    await fs.writeFile(DATA_FILE, JSON.stringify(filteredData, null, 2));
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: '删除数据失败' },
      { status: 500 }
    );
  }
}
