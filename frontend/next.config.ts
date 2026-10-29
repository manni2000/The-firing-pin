import type { NextConfig } from 'next';
const config: NextConfig = {
  images: {formats:['image/webp'], minimumCacheTTL: 86400, deviceSizes: [360, 480, 640, 768, 1024, 1280, 1536, 1920, 2560]}, poweredByHeader:false,
  devIndicators: { position: 'bottom-left' },
  async headers() {
    return [{ source: '/images/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] }];
  },
  async redirects() {
    return [
      ['/legal', '/privacy-policy'],
      ['/cookie-policy', '/privacy-policy'],
      ['/grievance-policy', '/privacy-policy'],
      ['/delivery-policy', '/terms-and-conditions'],
      ['/safety-guidelines', '/terms-and-conditions'],
    ].map(([source, destination]) => ({source, destination, permanent: true}));
  },
};
export default config;
