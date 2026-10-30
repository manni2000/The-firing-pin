import type { NextConfig } from 'next';
const config: NextConfig = {
  images: {remotePatterns: [{protocol:'https',hostname:'images.unsplash.com'}]}, poweredByHeader:false,
  async rewrites() {
    const backend = (process.env.API_PROXY_TARGET || (process.env.NODE_ENV === 'production'
      ? 'https://the-firing-pin-backend.vercel.app' : 'http://localhost:4000')).replace(/\/$/, '');
    return [{ source: '/api/v1/:path*', destination: `${backend}/api/v1/:path*` }];
  },
};
export default config;
