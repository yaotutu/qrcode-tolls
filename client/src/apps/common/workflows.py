"""公共工具工作流"""
from src.core.actions import Actions
from .steps import text_to_qrcode, push_to_device


def generate_and_push_qrcode(actions: Actions, qrcode_text: str) -> dict:
    """生成二维码并推送到设备

    完整流程：
    1. 将文本转换为二维码图片
    2. 推送二维码到设备 DCIM/Camera 文件夹

    Args:
        actions: Actions 实例
        qrcode_text: 要转换为二维码的文本

    Returns:
        dict: {
            "success": bool,
            "app": "common",
            "workflow": "generate_and_push_qrcode",
            "message": str,
            "qrcode_file": str,  # 生成的二维码文件路径
            "device_path": str   # 设备上的文件路径
        }
    """
    print("\n" + "="*60)
    print("开始执行: 生成二维码并推送到设备")
    print("="*60)

    try:
        # 步骤 1: 生成二维码
        print("\n[1/2] 生成二维码...")
        qrcode_result = text_to_qrcode(actions, qrcode_text)

        if not qrcode_result.get("success"):
            return {
                "success": False,
                "app": "common",
                "workflow": "generate_and_push_qrcode",
                "error": f"生成二维码失败: {qrcode_result.get('error')}",
            }

        qrcode_file = qrcode_result["file_path"]
        print(f"  ✓ 二维码已生成: {qrcode_file}")

        # 步骤 2: 推送到设备
        print("\n[2/2] 推送二维码到设备...")
        push_result = push_to_device(actions, qrcode_file)

        if not push_result.get("success"):
            return {
                "success": False,
                "app": "common",
                "workflow": "generate_and_push_qrcode",
                "error": f"推送到设备失败: {push_result.get('error')}",
                "qrcode_file": qrcode_file,
            }

        device_path = push_result["device_path"]
        print(f"  ✓ 已推送到设备: {device_path}")

        print("\n" + "="*60)
        print("✅ 工作流执行成功！")
        print("="*60 + "\n")

        return {
            "success": True,
            "app": "common",
            "workflow": "generate_and_push_qrcode",
            "message": f"二维码已生成并推送到设备 DCIM/Camera 文件夹",
            "qrcode_file": qrcode_file,
            "device_path": device_path,
            "file_size": qrcode_result.get("file_size"),
        }

    except Exception as e:
        print(f"\n❌ 工作流执行异常: {e}")
        import traceback
        traceback.print_exc()

        return {
            "success": False,
            "app": "common",
            "workflow": "generate_and_push_qrcode",
            "error": f"工作流执行异常: {str(e)}",
        }


# 导出所有 workflows
WORKFLOWS = {
    "generate_and_push_qrcode": generate_and_push_qrcode,
}
