"""公共工具步骤（Steps）"""
import os
import subprocess
import time
from pathlib import Path
from src.core.actions import Actions
from .config import (
    QRCODE_SIZE,
    QRCODE_BORDER,
    QRCODE_VERSION,
    QRCODE_ERROR_CORRECTION,
    TEMP_DIR,
    DEVICE_DCIM_PATH,
)

try:
    import qrcode
    from qrcode.constants import ERROR_CORRECT_L, ERROR_CORRECT_M, ERROR_CORRECT_Q, ERROR_CORRECT_H
except ImportError:
    print("⚠️  警告: qrcode 库未安装，text_to_qrcode step 将不可用")
    print("   安装命令: uv add qrcode[pil]")
    qrcode = None


def text_to_qrcode(actions: Actions, qrcode_text: str, output_path: str | None = None) -> dict:
    """步骤：将文本转换为二维码图片

    Args:
        actions: Actions 实例
        qrcode_text: 要转换为二维码的文本
        output_path: 输出文件路径（可选），如果不指定则自动生成

    Returns:
        dict: {
            "success": bool,
            "file_path": str,  # 生成的二维码文件路径
            "message": str
        }
    """
    print(f"→ 将文本转换为二维码: {qrcode_text[:50] if qrcode_text else '(空)'}")

    if qrcode is None:
        return {
            "success": False,
            "error": "qrcode 库未安装，请执行: uv add qrcode[pil]"
        }

    # 检查参数
    if not qrcode_text:
        return {
            "success": False,
            "error": "qrcode_text 参数不能为空"
        }

    try:
        # 创建临时目录
        os.makedirs(TEMP_DIR, exist_ok=True)

        # 如果没有指定输出路径，自动生成
        if output_path is None:
            timestamp = int(time.time())
            output_path = os.path.join(TEMP_DIR, f"qrcode_{timestamp}.png")

        # 选择错误纠正级别
        error_correction_map = {
            "L": ERROR_CORRECT_L,
            "M": ERROR_CORRECT_M,
            "Q": ERROR_CORRECT_Q,
            "H": ERROR_CORRECT_H,
        }
        error_correction = error_correction_map.get(
            QRCODE_ERROR_CORRECTION, ERROR_CORRECT_H
        )

        # 创建二维码对象
        qr = qrcode.QRCode(
            version=QRCODE_VERSION,  # None = 自动选择
            error_correction=error_correction,
            box_size=10,
            border=QRCODE_BORDER,
        )

        # 添加数据
        qr.add_data(qrcode_text)
        qr.make(fit=True)

        # 生成图片
        img = qr.make_image(fill_color="black", back_color="white")

        # 调整大小
        img = img.resize((QRCODE_SIZE, QRCODE_SIZE))

        # 保存图片
        img.save(output_path)

        file_size = os.path.getsize(output_path)
        print(f"  ✓ 二维码已生成: {output_path} ({file_size} bytes)")

        return {
            "success": True,
            "file_path": output_path,
            "message": f"二维码已生成: {output_path}",
            "file_size": file_size,
        }

    except Exception as e:
        print(f"  ✗ 生成二维码失败: {e}")
        return {
            "success": False,
            "error": f"生成二维码失败: {str(e)}"
        }


def push_to_device(actions: Actions, file_path: str, device_path: str | None = None) -> dict:
    """步骤：将文件推送到设备的 DCIM/Camera 文件夹

    Args:
        actions: Actions 实例
        file_path: 本地文件路径
        device_path: 设备目标路径（可选），默认为 DCIM/Camera 文件夹

    Returns:
        dict: {
            "success": bool,
            "device_path": str,  # 设备上的文件路径
            "message": str
        }
    """
    print(f"→ 推送文件到设备: {file_path}")

    try:
        # 检查文件是否存在
        if not os.path.exists(file_path):
            return {
                "success": False,
                "error": f"文件不存在: {file_path}"
            }

        # 获取文件名
        file_name = os.path.basename(file_path)

        # 如果没有指定设备路径，使用默认 DCIM 路径
        if device_path is None:
            device_path = f"{DEVICE_DCIM_PATH}/{file_name}"
        elif device_path.endswith('/'):
            device_path = f"{device_path}{file_name}"

        print(f"  目标路径: {device_path}")

        # 获取设备序列号
        serial = actions.device.serial if hasattr(actions.device, 'serial') else None

        # 构建 adb push 命令
        if serial:
            cmd = ["adb", "-s", serial, "push", file_path, device_path]
        else:
            cmd = ["adb", "push", file_path, device_path]

        print(f"  执行命令: {' '.join(cmd)}")

        # 执行 adb push
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=30
        )

        if result.returncode == 0:
            print(f"  ✓ 文件已推送到设备: {device_path}")

            # 触发媒体扫描，让文件在相册中可见
            try:
                if serial:
                    scan_cmd = [
                        "adb", "-s", serial, "shell",
                        "am", "broadcast",
                        "-a", "android.intent.action.MEDIA_SCANNER_SCAN_FILE",
                        "-d", f"file://{device_path}"
                    ]
                else:
                    scan_cmd = [
                        "adb", "shell",
                        "am", "broadcast",
                        "-a", "android.intent.action.MEDIA_SCANNER_SCAN_FILE",
                        "-d", f"file://{device_path}"
                    ]

                subprocess.run(scan_cmd, capture_output=True, timeout=10)
                print(f"  ✓ 已触发媒体扫描")
            except Exception as e:
                print(f"  ⚠️  触发媒体扫描失败（不影响文件推送）: {e}")

            return {
                "success": True,
                "device_path": device_path,
                "message": f"文件已推送到设备: {device_path}",
                "local_path": file_path,
            }
        else:
            error_msg = result.stderr.strip() if result.stderr else "未知错误"
            print(f"  ✗ 推送失败: {error_msg}")
            return {
                "success": False,
                "error": f"推送失败: {error_msg}"
            }

    except subprocess.TimeoutExpired:
        return {
            "success": False,
            "error": "推送超时（30秒）"
        }
    except Exception as e:
        print(f"  ✗ 推送失败: {e}")
        return {
            "success": False,
            "error": f"推送失败: {str(e)}"
        }
