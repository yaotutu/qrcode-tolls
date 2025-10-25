#!/bin/bash

# QRCode Automation - 只启动 Web 端

set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo -e "${BLUE}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║          QRCode Automation - Web 端启动                      ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""

cd "$PROJECT_ROOT/web"

echo -e "${GREEN}📱 Web 端:${NC}      http://localhost:3000"
echo -e "${GREEN}🔌 WebSocket:${NC}  ws://localhost:3000/ws"
echo -e "${GREEN}📱 设备管理:${NC}    http://localhost:3000/devices"
echo ""

npm run dev
