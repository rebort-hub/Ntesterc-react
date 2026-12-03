import path from 'path';
import { defineConfig, loadEnv, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react-swc';
import tailwindcss from '@tailwindcss/vite';


function vendorChunk(id: string): string | undefined {
  if (!id.includes('node_modules')) return undefined

  // 任何 React 相关包交给 Rollup 默认策略，保证单例
  if (
    /[/\\]node_modules[/\\](react|react-dom|scheduler)[/\\]/.test(id) ||
    id.includes('react-router') ||
    id.includes('react-hook-form') ||
    id.includes('react-i18next') ||
    id.includes('@tanstack') ||
    id.includes('zustand')
  ) {
    return undefined
  }

  if (id.includes('echarts') || id.includes('zrender')) return 'vendor-echarts'
  if (id.includes('monaco-editor') || id.includes('stream-monaco')) return 'vendor-monaco'
  if (id.includes('@wangeditor')) return 'vendor-wangeditor'
  if (id.includes('highlight.js')) return 'vendor-highlight'
  if (
    id.includes('markstream-react') ||
    id.includes('mermaid') ||
    id.includes('shiki') ||
    id.includes('katex') ||
    id.includes('stream-markdown')
  ) {
    return 'vendor-markdown'
  }
  if (id.includes('@tabler/icons-react')) return 'vendor-icons'
  return undefined
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiPrefix = env.VITE_APP_BASE_API || '/api/v1';
  const proxyTarget = env.VITE_PROXY_TARGET || 'http://127.0.0.1:8001';
  const port = Number(env.VITE_PORT) || 5173;
  const base = env.VITE_BASE_URL || '/';

  return {
    base,
    plugins: [react(), tailwindcss()] as PluginOption[],
    resolve: {
      alias: [
        {
          find: '@/service/api',
          replacement: path.resolve(__dirname, './src/api')
        },
        { find: '@', replacement: path.resolve(__dirname, './src') },
        { find: '@ntestercui', replacement: path.resolve(__dirname, './src/components/ntestercui') },
        { find: '@business', replacement: path.resolve(__dirname, './src/components/business') }
      ]
    },
    server: {
      host: true,
      port,
      proxy: {
        [apiPrefix]: {
          target: proxyTarget,
          changeOrigin: true,
          ws: true,
        },
        '/static': {
          target: proxyTarget,
          changeOrigin: true
        }
      }
    },
    build: {
      reportCompressedSize: false,
      chunkSizeWarningLimit: 1500,
      sourcemap: false,
      minify: 'esbuild',
      cssMinify: true,
      assetsInlineLimit: 4096,
      rollupOptions: {
        // 降低并行文件写入峰值，避免低内存机器 OOM
        maxParallelFileOps: 2,
        output: {
          manualChunks: vendorChunk,
        },
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-router-dom', 'zustand', 'axios', 'highlight.js'],
    },
  };
});
