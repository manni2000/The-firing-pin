import type { NextConfig } from 'next';
const config: NextConfig = {
  images: {remotePatterns: [{protocol:'https',hostname:'images.unsplash.com'}]}, poweredByHeader:false,
  async rewrites() {
    const target = process.env.API_PROXY_TARGET || (process.env.NODE_ENV !== 'production' ? 'http://localhost:4000' : '');
    if (!target) throw new Error('Set API_PROXY_TARGET to the backend origin before building this app.');
    const backend = target.replace(/\/$/, '');
    return [{ source: '/api/v1/:path*', destination: `${backend}/api/v1/:path*` }];
  },
};
export default config;
