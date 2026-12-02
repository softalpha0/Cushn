import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Workspace packages ship TypeScript source; let Next compile them.
  transpilePackages: ['core', 'perps-adapter', 'pm-amm-client'],
};

export default nextConfig;
