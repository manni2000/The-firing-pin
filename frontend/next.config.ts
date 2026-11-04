import type { NextConfig } from 'next';
const config: NextConfig = {
  images: {formats:['image/webp'], minimumCacheTTL: 86400, deviceSizes: [360, 480, 640, 768, 1024, 1280, 1536, 1920, 2560]}, poweredByHeader:false,
  devIndicators: { position: 'bottom-left' },
  async rewrites() {
    const target = process.env.API_PROXY_TARGET || (process.env.NODE_ENV !== 'production' ? 'http://localhost:4000' : '');
    if (!target) throw new Error('Set API_PROXY_TARGET to the backend origin before building this app.');
    const backend = target.replace(/\/$/, '');
    return [{ source: '/api/v1/:path*', destination: `${backend}/api/v1/:path*` }];
  },
  async headers() {
    return [{ source: '/images/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] }];
  },
  async redirects() {
    return [
      ['/experiences', '/gallery'],
      ['/legal', '/privacy-policy'],
      ['/cookie-policy', '/privacy-policy'],
      ['/grievance-policy', '/privacy-policy'],
      ['/delivery-policy', '/terms-and-conditions'],
      ['/safety-guidelines', '/terms-and-conditions'],
    ].map(([source, destination]) => ({source, destination, permanent: true}));
  },
};
export default config;
