# Apps 开发指南

本文档介绍如何为新的 Android 应用添加自动化 workflow。

## 目录结构

每个 App 都是一个独立的文件夹，包含自己的配置和工作流。

```
client/apps/
├── README.md           # （本文档已移至 docs/apps.md）
├── wechat/             # 微信自动化
│   ├── __init__.py     # 模块入口，导出 WORKFLOWS
│   ├── config.py       # 配置（包名、元素ID、文本等）
│   ├── workflows.py    # 工作流定义
│   └── utils.py        # （可选）辅助函数
├── alipay/             # 支付宝自动化
│   ├── __init__.py
│   ├── config.py
│   └── workflows.py
└── <其他app>/
    ├── __init__.py
    ├── config.py
    └── workflows.py
```

---

## 创建新应用

### 1. 创建应用目录

```bash
mkdir client/apps/myapp
```

### 2. 创建必需文件

#### `__init__.py`

```python
"""应用名称"""
from .workflows import WORKFLOWS

__all__ = ["WORKFLOWS"]
```

#### `config.py`

```python
"""应用配置"""

# 应用包名
PACKAGE_NAME = "com.example.app"

# 常用元素文本
TEXTS = {
    "button1": "按钮1",
    "button2": "按钮2",
}

# 资源 ID（可选）
RESOURCE_IDS = {
    "search": "com.example.app:id/search",
}
```

#### `workflows.py`

```python
"""工作流定义"""
from actions import Actions
from .config import PACKAGE_NAME, TEXTS


def my_workflow(actions: Actions, **params) -> dict:
    """
    工作流描述

    Args:
        actions: 操作对象
        **params: 其他参数

    Returns:
        执行结果字典
    """
    try:
        print("开始执行工作流...")

        # 1. 启动应用
        actions.launch_app(PACKAGE_NAME)

        # 2. 执行操作
        actions.click_by_text(TEXTS["button1"])

        # 3. 返回结果
        return {
            "success": True,
            "app": "myapp",
            "workflow": "my_workflow",
        }
    except Exception as e:
        return {"success": False, "error": str(e)}


# 导出所有工作流
WORKFLOWS = {
    "my_workflow": my_workflow,
}
```

### 3. 使用 CLI 测试

进入 client 目录后启动 CLI：

```bash
cd client
uv run cli.py
```

测试命令：

```
(automation) launch com.example.app
(automation) click_text 按钮1
(automation) screenshot test.png
```

### 4. 调用 API 测试

启动完整开发环境：

```bash
./scripts/dev.sh
```

调用 API：

```bash
curl -X POST http://localhost:3000/api/execute \
  -H "Content-Type: application/json" \
  -d '{
    "client_id": "qrcode-helper-client",
    "app": "myapp",
    "workflow": "my_workflow",
    "params": {}
  }'
```

---

## 最佳实践

1. **配置与逻辑分离**：把包名、文本、ID 等放在 `config.py`
2. **一个工作流一个函数**：保持每个工作流函数职责单一
3. **使用辅助函数**：如果有复杂的通用逻辑，放在 `utils.py`
4. **详细的文档字符串**：说明参数、返回值、注意事项
5. **使用 CLI 先测试**：把每一步都测试通过后再写代码
6. **截图辅助调试**：在关键步骤加入截图，方便排查问题

---

## 常见模式

### 模式 1：启动应用 + 点击按钮

```python
def simple_action(actions: Actions) -> dict:
    actions.launch_app(PACKAGE_NAME)
    actions.click_by_text("按钮")
    return {"success": True}
```

### 模式 2：搜索 + 输入 + 提交

```python
def search_action(actions: Actions, keyword: str) -> dict:
    actions.launch_app(PACKAGE_NAME)
    actions.click_by_id(RESOURCE_IDS["search"])
    actions.input_text(keyword)
    actions.click_by_text("搜索")
    return {"success": True}
```

### 模式 3：多步骤流程

```python
def complex_action(actions: Actions) -> dict:
    # 步骤 1
    actions.launch_app(PACKAGE_NAME)
    actions.sleep(2)

    # 步骤 2
    if not actions.click_by_text("选项1"):
        return {"success": False, "error": "未找到选项1"}

    # 步骤 3
    actions.swipe("up")
    actions.click_coordinate(500, 1000)

    return {"success": True}
```

---

## 开发工具

### 获取应用包名

```bash
# Android 设备上查看当前运行的应用包名
adb shell dumpsys window | grep mCurrentFocus
```

### 获取元素信息

使用 weditor 查看界面元素：

```bash
python -m weditor
```

访问 http://localhost:17310 查看设备界面，点击元素获取：
- resource-id（资源ID）
- text（文本）
- 坐标位置

### CLI 调试命令

进入 client 目录后：

```bash
uv run cli.py
```

可用命令：
- `list` - 列出所有应用和 workflow
- `run <app> <workflow>` - 执行指定 workflow
- `launch <package>` - 启动应用
- `click_text <text>` - 点击文本
- `click_id <id>` - 点击资源ID
- `click_xy <x> <y>` - 点击坐标
- `screenshot <path>` - 截图
- `exists_text <text>` - 检查文本是否存在
- `exists_id <id>` - 检查资源ID是否存在

---

## 三层架构（高级）

对于复杂应用，推荐使用三层架构（参考 sunlogin 应用）：

### 1. Actions 层（通用操作）

已在 `client/actions.py` 中定义，提供基础 UI 操作：
- `launch_app(package)`
- `click_by_text(text)`
- `click_by_id(resource_id)`
- `input_text(text)`
- `swipe(direction)`
- 等等

### 2. Steps 层（可复用步骤）

创建 `steps.py`，定义原子操作：

```python
"""可复用的步骤函数"""
from actions import Actions
from .config import PACKAGE_NAME, TEXTS


def is_on_my_page(actions: Actions) -> bool:
    """检查是否在"我的"页面"""
    return actions.exists_by_text(TEXTS["my_page_title"])


def ensure_on_my_page(actions: Actions):
    """确保在"我的"页面"""
    if is_on_my_page(actions):
        return

    # 导航到"我的"页面
    actions.click_by_text(TEXTS["tab_me"])
    actions.sleep(1)

    if not is_on_my_page(actions):
        raise Exception("无法导航到"我的"页面")


def click_scan_button(actions: Actions):
    """点击扫码按钮"""
    if not actions.click_by_text(TEXTS["scan_button"]):
        raise Exception("点击扫码按钮失败")
```

### 3. Workflows 层（完整流程）

在 `workflows.py` 中组合 steps：

```python
"""工作流定义"""
from actions import Actions
from . import steps


def execute(actions: Actions, image_index: int = 0) -> dict:
    """
    完整工作流：从相册扫描二维码

    Args:
        actions: 操作对象
        image_index: 选择第几张图片（从 0 开始）

    Returns:
        执行结果
    """
    try:
        print("开始执行扫码流程...")

        # 使用 steps 进行流程编排
        steps.ensure_on_my_page(actions)
        steps.click_scan_button(actions)
        steps.select_image_from_album(actions, image_index)

        return {
            "success": True,
            "app": "myapp",
            "workflow": "execute",
            "message": f"已完成扫码流程，选择了第 {image_index} 张图片"
        }
    except Exception as e:
        return {"success": False, "error": str(e)}


WORKFLOWS = {
    "execute": execute,
}
```

### 三层架构的优势

1. **可维护性**: 逻辑清晰，易于理解和修改
2. **可复用性**: Steps 可在多个 workflows 中复用
3. **可测试性**: 每一层都可以独立测试
4. **幂等性**: 使用 `ensure_on_xxx_page()` 保证状态一致

---

## 参考示例

查看现有应用的实现：

- `client/apps/sunlogin/` - 完整的三层架构示例
- `client/apps/wechat/` - 微信自动化
- `client/apps/alipay/` - 支付宝自动化

---

## 相关文档

- [开发指南](./development.md) - 整体开发流程
- [WebSocket 协议](./protocol.md) - 通信协议说明
- [HTTP API 文档](./api.md) - API 接口说明
