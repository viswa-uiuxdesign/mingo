import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@mingo/shared'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
