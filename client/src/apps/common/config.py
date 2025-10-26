"""公共工具配置"""

# 应用信息
APP_NAME = "common"
DISPLAY_NAME = "公共工具"

# 二维码配置
QRCODE_SIZE = 512  # 二维码图片大小（像素）
QRCODE_BORDER = 2  # 二维码边框大小
QRCODE_VERSION = None  # 自动选择版本
QRCODE_ERROR_CORRECTION = "H"  # 错误纠正级别：L、M、Q、H

# 文件路径配置
TEMP_DIR = "/tmp/qrcode_helper"  # 临时文件目录
DEVICE_DCIM_PATH = "/sdcard/DCIM/Camera"  # 设备 DCIM/Camera 目录
