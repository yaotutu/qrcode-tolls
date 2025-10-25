#!/bin/bash

# QRCode Automation - 环境初始化脚本

set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo -e "${BLUE}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║          QRCode Automation - 环境初始化                      ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""

# 检查依赖
echo -e "${YELLOW}1️⃣  检查系统依赖...${NC}"

if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js 未安装${NC}"
    echo -e "${YELLOW}请访问 https://nodejs.org 安装 Node.js${NC}"
    exit 1
fi
echo -e "${GREEN}✅ Node.js $(node --version)${NC}"

if ! command -v npm &> /dev/null; then
    echo -e "${RED}❌ npm 未安装${NC}"
    exit 1
fi
echo -e "${GREEN}✅ npm $(npm --version)${NC}"

if ! command -v python3 &> /dev/null; then
    echo -e "${RED}❌ Python 未安装${NC}"
    echo -e "${YELLOW}请访问 https://python.org 安装 Python 3.11+${NC}"
    exit 1
fi
echo -e "${GREEN}✅ Python $(python3 --version)${NC}"

if ! command -v uv &> /dev/null; then
    echo -e "${RED}❌ uv 未安装${NC}"
    echo -e "${YELLOW}正在安装 uv...${NC}"
    curl -LsSf https://astral.sh/uv/install.sh | sh
    echo -e "${GREEN}✅ uv 安装完成${NC}"
else
    echo -e "${GREEN}✅ uv $(uv --version)${NC}"
fi

# 安装 Web 端依赖
echo ""
echo -e "${YELLOW}2️⃣  安装 Web 端依赖...${NC}"
cd "$PROJECT_ROOT/web"
npm install
echo -e "${GREEN}✅ Web 端依赖安装完成${NC}"

# 安装 Client 端依赖
echo ""
echo -e "${YELLOW}3️⃣  安装 Client 端依赖...${NC}"
cd "$PROJECT_ROOT/client"
uv sync
echo -e "${GREEN}✅ Client 端依赖安装完成${NC}"

# Android 设备配置提示
echo ""
echo -e "${YELLOW}4️⃣  Android 设备配置（可选）${NC}"
echo -e "${BLUE}如果需要使用 Android 自动化功能，请确保:${NC}"
echo "   1. Android 设备已开启 USB 调试"
echo "   2. 设备通过 USB 或 WiFi ADB 连接"
echo "   3. 运行: python -m uiautomator2 init"
echo "   4. 验证连接: adb devices"

# 创建必要的目录
echo ""
echo -e "${YELLOW}5️⃣  创建必要目录...${NC}"
mkdir -p "$PROJECT_ROOT/logs"
mkdir -p "$PROJECT_ROOT/web/data"
echo -e "${GREEN}✅ 目录创建完成${NC}"

# 复制环境变量模板
if [ ! -f "$PROJECT_ROOT/.env" ]; then
    if [ -f "$PROJECT_ROOT/.env.example" ]; then
        cp "$PROJECT_ROOT/.env.example" "$PROJECT_ROOT/.env"
        echo -e "${GREEN}✅ 已创建 .env 文件${NC}"
    fi
fi

# 完成
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║                   ✅ 环境初始化完成！                         ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}🚀 快速开始:${NC}"
echo "   启动开发环境:  ./scripts/dev.sh"
echo "   只启动 Web:    ./scripts/web.sh"
echo "   只启动 Client: ./scripts/client.sh"
echo ""
echo -e "${BLUE}📚 文档:${NC}"
echo "   项目文档: README.md"
echo "   开发指南: CLAUDE.md"
echo "   API 文档: docs/api.md"
echo ""
