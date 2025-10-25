#!/bin/bash

# QRCode Automation - 开发环境启动脚本
# 同时启动 web 端和 client 端

set -e

# 颜色定义
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# 获取脚本所在目录的父目录（项目根目录）
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo -e "${BLUE}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║          QRCode Automation - 开发环境启动                    ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""

# 检查依赖
echo -e "${YELLOW}📦 检查依赖...${NC}"

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js 未安装，请先安装 Node.js${NC}"
    exit 1
fi

# 检查 npm
if ! command -v npm &> /dev/null; then
    echo -e "${RED}❌ npm 未安装${NC}"
    exit 1
fi

# 检查 uv（Python 包管理器）
if ! command -v uv &> /dev/null; then
    echo -e "${RED}❌ uv 未安装，请先安装 uv: curl -LsSf https://astral.sh/uv/install.sh | sh${NC}"
    exit 1
fi

echo -e "${GREEN}✅ 所有依赖已就绪${NC}"
echo ""

# 检查 web 目录的依赖
if [ ! -d "$PROJECT_ROOT/web/node_modules" ]; then
    echo -e "${YELLOW}⚠️  检测到 web 目录缺少 node_modules，正在安装依赖...${NC}"
    cd "$PROJECT_ROOT/web"
    npm install
    echo -e "${GREEN}✅ Web 依赖安装完成${NC}"
    echo ""
fi

# 检查 client 目录的依赖
if [ ! -d "$PROJECT_ROOT/client/.venv" ]; then
    echo -e "${YELLOW}⚠️  检测到 client 目录缺少虚拟环境，正在安装依赖...${NC}"
    cd "$PROJECT_ROOT/client"
    uv sync
    echo -e "${GREEN}✅ Client 依赖安装完成${NC}"
    echo ""
fi

# 创建日志目录
mkdir -p "$PROJECT_ROOT/logs"

# 清理旧日志
rm -f "$PROJECT_ROOT/logs/web.log" "$PROJECT_ROOT/logs/client.log"

# 启动服务
echo -e "${BLUE}🚀 启动服务...${NC}"
echo ""
echo -e "${GREEN}📱 Web 端:${NC}      http://localhost:3000"
echo -e "${GREEN}🔌 WebSocket:${NC}  ws://localhost:3000/ws"
echo -e "${GREEN}📱 设备管理:${NC}    http://localhost:3000/devices"
echo ""
echo -e "${YELLOW}💡 提示: 按 Ctrl+C 停止所有服务${NC}"
echo ""

# 定义清理函数
cleanup() {
    echo ""
    echo -e "${YELLOW}🛑 正在停止所有服务...${NC}"

    # 终止所有子进程
    jobs -p | xargs -r kill 2>/dev/null

    echo -e "${GREEN}✅ 所有服务已停止${NC}"
    exit 0
}

# 注册清理函数
trap cleanup SIGINT SIGTERM

# 启动 web 服务（后台）
echo -e "${BLUE}[Web]${NC} 启动中..."
cd "$PROJECT_ROOT/web"
npm run dev > "$PROJECT_ROOT/logs/web.log" 2>&1 &
WEB_PID=$!

# 等待 web 服务启动
sleep 3

# 启动 client 服务（后台）
echo -e "${BLUE}[Client]${NC} 启动中..."
cd "$PROJECT_ROOT/client"
uv run ws_client.py > "$PROJECT_ROOT/logs/client.log" 2>&1 &
CLIENT_PID=$!

# 等待服务稳定
sleep 2

echo ""
echo -e "${GREEN}✅ 所有服务已启动${NC}"
echo ""
echo -e "${BLUE}📋 进程信息:${NC}"
echo -e "   Web PID:    $WEB_PID"
echo -e "   Client PID: $CLIENT_PID"
echo ""
echo -e "${YELLOW}📝 日志位置:${NC}"
echo -e "   Web:    $PROJECT_ROOT/logs/web.log"
echo -e "   Client: $PROJECT_ROOT/logs/client.log"
echo ""
echo -e "${YELLOW}💡 提示: 可以使用 tail -f logs/web.log 或 logs/client.log 查看实时日志${NC}"
echo ""

# 等待用户中断
wait
