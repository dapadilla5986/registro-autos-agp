import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  serverExternalPackages: ['exceljs'],
  // exceljs → … → generator-function y async-function cargan require.mjs dinámicamente y el trazado de standalone no lo ve
  outputFileTracingIncludes: { '/**': ['./node_modules/generator-function/**', './node_modules/async-function/**'] },
  // La raíz es la página de entrada pública (public/entrada); la app vive en /tablero.
  async redirects() {
    return [{ source: '/', destination: '/entrada', permanent: false }];
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: '/entrada', destination: '/entrada/index.html' },
        { source: '/entrada/', destination: '/entrada/index.html' },
        { source: '/tablero', destination: '/' },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
