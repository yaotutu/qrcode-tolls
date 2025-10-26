"""向日葵工作流定义

完整的自动化流程：生成二维码 → 推送到设备 → 打开app → 切换到我的页面 → 点击扫码 → 选择相册 → 选择图片
"""
from src.core.actions import Actions
from . import steps
from src.apps.common.workflows import generate_and_push_qrcode


def execute(actions: Actions, qrcode_text: str, image_index: int = 0) -> dict:
    """向日葵完整工作流：生成二维码并从相册扫描

    步骤：
    1. 生成二维码并推送到设备 DCIM/Camera 文件夹
    2. 启动向日葵应用
    3. 点击底部"我的"标签
    4. 点击左上角扫码按钮
    5. 点击相册按钮
    6. 从相册选择图片（默认第一张，即刚推送的二维码）

    Args:
        qrcode_text: 二维码文本内容
        image_index: 选择第几张图片（从 0 开始，默认第一张，即刚推送的二维码）

    Returns:
        执行结果字典
    """
    try:
        print("\n" + "=" * 60)
        print("🚀 向日葵工作流：生成二维码并从相册扫描")
        print("=" * 60 + "\n")

        # 步骤 1: 生成二维码并推送到设备
        print("[1/6] 生成二维码并推送到设备...")
        qr_result = generate_and_push_qrcode(actions, qrcode_text)
        if not qr_result.get("success"):
            return {
                "success": False,
                "app": "sunlogin",
                "workflow": "execute",
                "error": f"生成二维码失败: {qr_result.get('error')}"
            }
        print(f"  ✓ 二维码已推送: {qr_result.get('device_path')}\n")

        # 步骤 2: 启动应用
        print("[2/6] 启动向日葵应用...")
        if not steps.open_app(actions):
            return {
                "success": False,
                "app": "sunlogin",
                "workflow": "execute",
                "error": "启动应用失败"
            }
        print("  ✓ 应用已启动\n")

        # 步骤 3: 点击底部"我的"标签
        print("[3/6] 点击底部'我的'标签...")
        if not steps.goto_my_tab(actions):
            return {
                "success": False,
                "app": "sunlogin",
                "workflow": "execute",
                "error": "点击'我的'标签失败"
            }
        print("  ✓ 已切换到'我的'页面\n")

        # 步骤 4: 点击左上角扫码按钮
        print("[4/6] 点击左上角扫码按钮...")
        if not steps.click_scan_button(actions):
            return {
                "success": False,
                "app": "sunlogin",
                "workflow": "execute",
                "error": "点击扫码按钮失败"
            }
        print("  ✓ 扫码按钮已点击\n")

        # 等待扫码页面加载
        print("  等待扫码页面加载...")
        if not steps.wait_for_scan_page(actions, timeout=5):
            return {
                "success": False,
                "app": "sunlogin",
                "workflow": "execute",
                "error": "扫码页面未能加载"
            }
        print("  ✓ 扫码页面已加载\n")

        # 步骤 5: 点击相册按钮
        print("[5/6] 点击相册按钮...")
        if not steps.click_album(actions):
            return {
                "success": False,
                "app": "sunlogin",
                "workflow": "execute",
                "error": "点击相册按钮失败"
            }
        print("  ✓ 相册按钮已点击\n")

        # 步骤 6: 从相册选择图片
        print(f"[6/6] 从相册选择第 {image_index} 张图片...")
        if not steps.select_image(actions, image_index):
            return {
                "success": False,
                "app": "sunlogin",
                "workflow": "execute",
                "error": f"选择第 {image_index} 张图片失败"
            }
        print(f"  ✓ 已选择第 {image_index} 张图片\n")

        print("=" * 60)
        print("✅ 工作流执行成功！")
        print("=" * 60 + "\n")

        return {
            "success": True,
            "app": "sunlogin",
            "workflow": "execute",
            "message": f"向日葵扫码完成：已生成二维码 '{qrcode_text[:50]}...' 并从相册扫描",
            "qrcode_file": qr_result.get("qrcode_file"),
            "device_path": qr_result.get("device_path"),
            "image_index": image_index,
        }

    except Exception as e:
        import traceback
        traceback.print_exc()
        return {
            "success": False,
            "app": "sunlogin",
            "workflow": "execute",
            "error": str(e)
        }


# 导出工作流 - 使用 execute 作为主工作流
WORKFLOWS = {
    "execute": execute,
}
