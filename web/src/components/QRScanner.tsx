'use client';

import { useEffect, useRef, useState } from 'react';

interface QRScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onScanError: (error: string) => void;
}

export default function QRScanner({ onScanSuccess, onScanError }: QRScannerProps) {
  const scannerRef = useRef<HTMLDivElement>(null);
  const html5QrCodeScannerRef = useRef<any>(null);
  const [isClient, setIsClient] = useState(false);
  const [qrboxSize, setQrboxSize] = useState<number>(250);

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    if (!isClient) return;

    // 根据屏幕宽度实时调整扫码区域尺寸，保障移动端适配
    const updateQrbox = () => {
      const width = window.innerWidth || 320;
      const responsiveSize = Math.round(
        Math.min(Math.max(width * 0.7, 200), 350)
      );
      setQrboxSize(responsiveSize);
    };

    updateQrbox();
    window.addEventListener('resize', updateQrbox);
    window.addEventListener('orientationchange', updateQrbox);

    return () => {
      window.removeEventListener('resize', updateQrbox);
      window.removeEventListener('orientationchange', updateQrbox);
    };
  }, [isClient]);

  useEffect(() => {
    if (!isClient || !scannerRef.current) return;

    // 动态导入 html5-qrcode
    import('html5-qrcode').then(({ Html5QrcodeScanner }) => {
      // 创建扫描器实例
      const scanner = new Html5QrcodeScanner(
        "qr-reader",
        {
          fps: 10,
          qrbox: { width: qrboxSize, height: qrboxSize },
          aspectRatio: 1.0,
          showTorchButtonIfSupported: true,
          showZoomSliderIfSupported: true,
          defaultZoomValueIfSupported: 2,
        },
        false
      );

      html5QrCodeScannerRef.current = scanner;

      // 扫描成功回调
      const onScanSuccessCallback = (decodedText: string) => {
        console.log(`扫描结果: ${decodedText}`);
        onScanSuccess(decodedText);
        
        // 停止扫描
        scanner.clear().catch(console.error);
      };

      // 扫描错误回调（可选）
      const onScanErrorCallback = (errorMessage: string) => {
        // 这里不需要处理每个扫描错误，因为会很频繁
        // console.log(`扫描错误: ${errorMessage}`);
      };

      // 渲染扫描器
      scanner.render(onScanSuccessCallback, onScanErrorCallback);
    }).catch(console.error);

    // 清理函数
    return () => {
      if (html5QrCodeScannerRef.current) {
        html5QrCodeScannerRef.current.clear().catch(console.error);
      }
    };
  }, [isClient, onScanSuccess, onScanError, qrboxSize]);

  if (!isClient) {
    return (
      <div className="w-full h-64 bg-gray-100 rounded-lg flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-3 border-[6px] border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-base font-medium text-gray-600">正在初始化扫描器...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div 
        id="qr-reader" 
        ref={scannerRef}
        className="w-full"
        style={{
          // 覆盖默认样式，使其适合移动端
          width: '100%',
        }}
      />
      <style jsx>{`
        /* 自定义扫描器样式 */
        :global(#qr-reader) {
          border: none !important;
        }
        :global(#qr-reader__dashboard) {
          background-color: #f8fafc !important;
          border-radius: 0.5rem !important;
          padding: 1rem !important;
        }
        :global(#qr-reader__camera_selection) {
          margin-bottom: 1rem !important;
        }
        :global(#qr-reader__camera_selection select) {
          width: 100% !important;
          padding: 0.75rem !important;
          border-radius: 0.375rem !important;
          border: 1px solid #d1d5db !important;
          min-height: 48px !important;
          font-size: 1rem !important;
        }
        :global(#qr-reader__scan_region) {
          border-radius: 0.5rem !important;
          overflow: hidden !important;
        }
        :global(#qr-reader__scan_region video) {
          border-radius: 0.5rem !important;
        }
        :global(#qr-reader__dashboard_section) {
          margin-bottom: 0.5rem !important;
        }
        :global(#qr-reader__dashboard_section_csr) {
          text-align: center !important;
        }
        :global(#qr-reader__dashboard_section_csr button) {
          background-color: #3b82f6 !important;
          color: white !important;
          border: none !important;
          padding: 0.75rem 1.25rem !important;
          border-radius: 0.375rem !important;
          margin: 0.25rem !important;
          font-size: 1rem !important;
          min-height: 48px !important;
          transition: transform 0.15s ease, box-shadow 0.15s ease !important;
          touch-action: manipulation !important;
        }
        :global(#qr-reader__dashboard_section_csr button:hover) {
          background-color: #2563eb !important;
          box-shadow: 0 10px 25px rgba(37, 99, 235, 0.25) !important;
        }
        :global(#qr-reader__dashboard_section_csr button:active) {
          transform: scale(0.97) !important;
        }
      `}</style>
    </div>
  );
}
