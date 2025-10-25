'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';

interface QRCodeData {
  id: string;
  content: string;
  timestamp: string;
  type: 'url' | 'text' | 'other';
}

interface QRCodeWithImage extends QRCodeData {
  qrImage: string;
}

interface ToastState {
  id: number;
  message: string;
  type: 'success' | 'error';
}

export default function HistoryPage() {
  const [data, setData] = useState<QRCodeWithImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // 触觉反馈，提升操作确认感
  const triggerHaptic = (duration = 30) => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(duration);
    }
  };

  // Toast 展示，辅助按钮反馈
  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    const toastId = Date.now();
    setToast({ id: toastId, message, type });
    setTimeout(() => {
      setToast((current) => (current?.id === toastId ? null : current));
    }, 2000);
  }, []);

  // 获取数据并生成二维码图片
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/qrcode');
      if (response.ok) {
        const result: QRCodeData[] = await response.json();

        const dataWithImages = await Promise.all(
          result.map(async (item) => {
            try {
              const qrImage = await QRCode.toDataURL(item.content, {
                width: 192,
                margin: 2,
                color: {
                  dark: '#000000',
                  light: '#ffffff',
                },
              });
              return { ...item, qrImage };
            } catch (error) {
              console.error('生成二维码失败:', error);
              return { ...item, qrImage: '' };
            }
          })
        );

        setData(dataWithImages);
      } else {
        console.error('获取数据失败');
        showToast('获取数据失败', 'error');
      }
    } catch (error) {
      console.error('获取数据失败:', error);
      showToast('网络异常，请稍后重试', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  // 删除记录
  const deleteRecord = async (id: string) => {
    if (!confirm('确定要删除这条记录吗？')) return;

    setDeleting(id);
    try {
      const response = await fetch(`/api/qrcode?id=${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setData((prev) => prev.filter((item) => item.id !== id));
        triggerHaptic();
        showToast('已删除该记录', 'success');
      } else {
        showToast('删除失败，请稍后再试', 'error');
      }
    } catch (error) {
      console.error('删除失败:', error);
      showToast('删除失败，请重试', 'error');
    } finally {
      setDeleting(null);
    }
  };

  // 复制到剪贴板
  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic();
      showToast('已复制到剪贴板', 'success');
    } catch (error) {
      console.error('复制失败:', error);
      showToast('复制失败', 'error');
    }
  };

  // 打开链接
  const openLink = (content: string, type: string) => {
    if (type === 'url') {
      window.open(content, '_blank');
    } else {
      copyToClipboard(content);
    }
  };

  // 格式化相对时间
  const formatTime = (timestamp: string) => {
    const now = Date.now();
    const target = new Date(timestamp).getTime();
    const diff = now - target;

    if (Number.isNaN(target)) return '时间未知';
    if (diff < 0) return '刚刚';

    const minute = 60 * 1000;
    const hour = 60 * minute;
    const day = 24 * hour;
    const week = 7 * day;

    if (diff < minute) return '刚刚';
    if (diff < hour) return `${Math.floor(diff / minute)}分钟前`;
    if (diff < day) return `${Math.floor(diff / hour)}小时前`;
    if (diff < week) return `${Math.floor(diff / day)}天前`;

    const date = new Date(timestamp);
    return date.toLocaleDateString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-100/40 via-white to-blue-100 safe-top safe-bottom pb-safe">
      {/* 头部导航 */}
      <div className="sticky top-0 z-20 bg-blue-600 text-white px-5 py-4 flex items-center justify-between shadow-lg">
        <Link
          href="/scanner"
          className="text-lg hover:text-blue-200 transition-colors duration-150 touch-manipulation active:scale-98"
        >
          ← 扫码
        </Link>
        <h1 className="text-2xl font-bold">扫码历史</h1>
        <div className="flex items-center gap-2">
          <Link
            href="/devices"
            className="text-lg hover:text-blue-200 transition-colors duration-150 touch-manipulation active:scale-98 min-h-[44px] flex items-center gap-1"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 7a2 2 0 012-2h12a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2V7zm4 12h8"
              />
            </svg>
            设备
          </Link>
        </div>
      </div>

      <div className="px-5 py-6 space-y-5">
        {loading ? (
          <div className="flex flex-col justify-center items-center py-16 bg-white/80 border border-white/70 rounded-2xl shadow-lg backdrop-blur">
            <div className="w-12 h-12 border-[6px] border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
            <span className="text-gray-600 font-medium">加载中...</span>
          </div>
        ) : data.length === 0 ? (
          <div className="text-center py-16 bg-white/80 border border-white/70 rounded-2xl shadow-lg backdrop-blur space-y-4">
            <div className="w-24 h-24 mx-auto bg-gray-200 rounded-full flex items-center justify-center shadow-inner">
              <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-700">暂无扫码记录</h3>
            <p className="text-gray-500">开始扫码来创建您的第一条记录</p>
            <Link
              href="/scanner"
              className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-semibold py-5 md:py-6 px-8 rounded-2xl transition-all duration-200 shadow-lg touch-manipulation active:scale-98 min-h-[48px]"
            >
              开始扫码
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold text-gray-800">
                共 {data.length} 条记录
              </h2>
              <button
                onClick={fetchData}
                className="text-blue-600 hover:text-blue-700 font-medium touch-manipulation active:scale-98 min-h-[48px]"
              >
                刷新
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl shadow-md border border-white/70 p-4 relative transition-transform duration-200 hover:-translate-y-1 hover:shadow-lg"
                >
                  {/* 删除按钮 */}
                  <button
                    onClick={() => deleteRecord(item.id)}
                    disabled={deleting === item.id}
                    className="absolute top-3 right-3 p-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-full transition-all duration-150 disabled:opacity-50 z-10 touch-manipulation active:scale-95"
                    aria-label="删除该记录"
                  >
                    {deleting === item.id ? (
                      <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    )}
                  </button>

                  <div className="flex flex-col items-center text-center gap-4">
                    {/* 二维码图片 */}
                    <div>
                      {item.qrImage ? (
                        <img
                          src={item.qrImage}
                          alt="QR Code"
                          className="w-40 h-40 lg:w-48 lg:h-48 rounded-xl border cursor-pointer hover:scale-105 transition-transform duration-200"
                          onClick={() => openLink(item.content, item.type)}
                        />
                      ) : (
                        <div className="w-40 h-40 lg:w-48 lg:h-48 bg-gray-100 rounded-xl border flex items-center justify-center">
                          <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M12 12h2m-6 0V9m0 3v.01M12 21v-1m0-10V8m0 0V7m0 1v.01M20 12v-.01M20 12h.01M8 12v-.01M8 12h-.01M8 12V9m0 3h-.01M8 12V7m4 0h4m0 0V4" />
                          </svg>
                        </div>
                      )}
                    </div>

                    {/* 标签和时间 */}
                    <div className="flex flex-col items-center gap-2 w-full">
                      <div className="flex items-center justify-center">
                        {item.type === 'url' ? (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                            </svg>
                            链接
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            文本
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-gray-500">
                        {formatTime(item.timestamp)}
                      </div>
                    </div>

                    {/* 内容预览 */}
                    <p
                      className="text-gray-700 text-sm break-all cursor-pointer bg-gray-50 hover:bg-gray-100 px-3 py-2 rounded-xl transition-colors duration-150 line-clamp-3 w-full"
                      onClick={() => openLink(item.content, item.type)}
                      title={item.content}
                    >
                      {item.content}
                    </p>

                    <div className="flex w-full gap-2">
                      <button
                        onClick={() => copyToClipboard(item.content)}
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 rounded-xl transition-all duration-200 touch-manipulation active:scale-98 min-h-[48px]"
                      >
                        复制内容
                      </button>
                      <button
                        onClick={() => openLink(item.content, item.type)}
                        className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-3 rounded-xl transition-all duration-200 touch-manipulation active:scale-98 min-h-[48px]"
                      >
                        打开
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {toast && (
        <div key={toast.id} className="fixed bottom-6 inset-x-0 flex justify-center pointer-events-none">
          <div
            className={`px-4 py-3 rounded-2xl shadow-xl text-sm font-medium text-white animate-fade-in ${
              toast.type === 'success' ? 'bg-blue-600' : 'bg-red-500'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}
