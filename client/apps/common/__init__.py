"""公共工具 - 提供通用的 steps 和 workflows"""
from .config import APP_NAME, DISPLAY_NAME
from .workflows import WORKFLOWS

# common 提供：
# - steps: text_to_qrcode, push_to_device
# - workflows: generate_and_push_qrcode
#
# 其他应用可以导入 steps 模块中的函数使用:
#   from apps.common.steps import text_to_qrcode, push_to_device

__all__ = ["APP_NAME", "DISPLAY_NAME", "WORKFLOWS"]
