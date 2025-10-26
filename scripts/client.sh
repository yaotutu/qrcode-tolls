#!/bin/bash

# QRCode Automation - 只启动 Client 端

set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo -e "${BLUE}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║          QRCode Automation - Client 端启动                   ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""

cd "$PROJECT_ROOT/client"

echo -e "${GREEN}🔌 连接到:${NC} ws://localhost:3000/ws"
echo ""
echo -e "${BLUE}💡 提示:${NC} 确保 Web 端已经启动（运行 ./scripts/web.sh）"
echo ""

uv run bin/ws_client.py
