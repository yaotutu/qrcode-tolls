/** @type {import('next').NextConfig} */
const nextConfig = {
  // 使用自定义服务器时，禁用 Next.js 自带的 WebSocket HMR
  // 我们使用的是自定义 WebSocket 服务 (/ws)
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // 忽略 HMR WebSocket 连接错误
      config.infrastructureLogging = {
        level: 'error',
      };
    }
    return config;
  },
}

module.exports = nextConfig