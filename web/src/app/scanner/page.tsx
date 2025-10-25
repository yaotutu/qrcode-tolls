'use client';

import { useState } from 'react';
import QRScanner from '@/components/QRScanner';
import Link from 'next/link';

export default function ScannerPage() {
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<string>('');
  const [showResult, setShowResult] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // 触觉反馈，提升移动端触控体验
  const triggerHaptic = (duration = 30) => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(duration);
    }
  };

  const handleScanSuccess = async (decodedText: string) => {
    console.log('扫描成功:', decodedText);
    triggerHaptic(40);
    setScanResult(decodedText);
    setIsScanning(false);
    setIsLoading(true);

    try {
      // 保存到服务端
      const response = await fetch('/api/qrcode', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: decodedText,
        }),
      });

      if (response.ok) {
        const savedRecord = await response.json();
        setScanResult(savedRecord?.content ?? decodedText);
        setShowResult(true);
      } else {
        alert('保存失败，请重试');
      }
    } catch (error) {
      console.error('保存失败:', error);
      alert('保存失败，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  const handleScanError = (error: string) => {
    console.log('扫描错误:', error);
  };

  const startScanning = () => {
    triggerHaptic();
    setIsScanning(true);
    setShowResult(false);
    setScanResult('');
  };

  const stopScanning = () => {
    triggerHaptic();
    setIsScanning(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-100/40 via-white to-blue-100 safe-top safe-bottom flex flex-col">
      {/* 头部导航 */}
      <div className="bg-blue-600 text-white px-5 py-4 flex items-center justify-between shadow-lg">
        <h1 className="text-2xl font-bold">二维码扫描</h1>
        <div className="flex items-center gap-3">
          <Link
            href="/devices"
            className="text-lg hover:text-blue-200 transition-colors duration-150 touch-manipulation active:scale-98 flex items-center gap-2 min-h-[44px]"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 7a2 2 0 012-2h12a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2V7zm4 12h8"
              />
            </svg>
            <span>设备</span>
          </Link>
          <Link
            href="/history"
            className="text-lg hover:text-blue-200 transition-colors duration-150 touch-manipulation active:scale-98"
          >
            历史记录
          </Link>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-5 py-6 space-y-8 pb-safe">
        {!isScanning && !showResult && (
          <div className="w-full max-w-md text-center animate-fade-in rounded-2xl bg-white/80 backdrop-blur border border-white/70 shadow-xl p-8">
            <div className="mb-8">
              <div className="w-32 h-32 mx-auto mb-4 bg-blue-100 rounded-full flex items-center justify-center shadow-inner">
                <svg className="w-16 h-16 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M12 12h2m-6 0V9m0 3v.01M12 21v-1m0-10V8m0 0V7m0 1v.01M20 12v-.01M20 12h.01M8 12v-.01M8 12h-.01M8 12V9m0 3h-.01M8 12V7m4 0h4m0 0V4" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">二维码扫描</h2>
              <p className="text-gray-600 mb-8">点击按钮开始扫描二维码</p>
            </div>
            
            <button
              onClick={startScanning}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-5 md:py-6 px-8 rounded-2xl text-lg md:text-xl transition-all duration-200 shadow-lg touch-manipulation active:scale-98 min-h-[48px]"
            >
              开始扫码
            </button>
          </div>
        )}

        {isScanning && (
          <div className="w-full max-w-md space-y-4 animate-fade-in">
            <div className="rounded-2xl bg-white/80 backdrop-blur border border-white/70 shadow-md p-6 text-center">
              <h2 className="text-2xl font-bold text-gray-900 mb-1">请对准二维码</h2>
              <p className="text-gray-600 text-sm">
                将二维码放在扫描框内，自动识别。
              </p>
            </div>
            
            <QRScanner
              onScanSuccess={handleScanSuccess}
              onScanError={handleScanError}
            />
            
            <button
              onClick={stopScanning}
              className="w-full bg-gray-700 hover:bg-gray-800 text-white font-semibold py-5 md:py-6 px-6 rounded-2xl transition-all duration-200 shadow-md touch-manipulation active:scale-98 min-h-[48px]"
            >
              停止扫码
            </button>
          </div>
        )}

        {isLoading && (
          <div className="text-center animate-fade-in">
            <div className="w-16 h-16 mx-auto mb-4 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-gray-600">正在保存...</p>
          </div>
        )}

        {showResult && (
          <div className="w-full max-w-md bg-green-50 border border-green-200 rounded-2xl p-6 text-center shadow-lg animate-bounce-once">
            <div className="w-16 h-16 mx-auto mb-4 bg-green-500 rounded-full flex items-center justify-center shadow-md">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-green-800 mb-2">✓ 扫描成功!</h3>
            <p className="text-green-700 mb-4">二维码内容已保存</p>
            <div className="bg-white p-3 rounded border text-sm text-gray-800 break-all">
              {scanResult}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
