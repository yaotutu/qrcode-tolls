#!/bin/bash
# WebSocket 连接测试脚本
# 用于测试客户端与服务端的 WebSocket 连通性

echo "=========================================="
echo "  WebSocket 连接测试"
echo "=========================================="
echo ""
echo "📌 服务端地址: ws://localhost:3000/ws"
echo "📌 客户端 ID: qrcode-helper-test-client"
echo ""
echo "🔄 启动客户端..."
echo ""

# 启动 WebSocket 客户端，连接到本地 3000 端口
uv run bin/ws_client.py --server ws://localhost:3000/ws --client-id qrcode-helper-test-client
