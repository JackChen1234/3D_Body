import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 使用相对基础路径，同时兼容本地开发与 GitHub Pages 子路径部署（/3D_Body/）
export default defineConfig({
  base: './',
  plugins: [react()],
});
