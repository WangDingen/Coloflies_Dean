import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

// 仓库根目录保存的静态资源（GitHub Actions 构建时直接复用，避免重复入库 130MB+ 音乐）
const STATIC_FILES = ['butterfly.png', 'avatar.jpg'];
const STATIC_DIRS = ['music'];

function copyStaticAssets() {
  return {
    name: 'copy-static-assets',
    apply: 'build',
    closeBundle() {
      const root = process.cwd();
      const dist = path.resolve(root, 'dist');
      fs.mkdirSync(dist, { recursive: true });

      for (const file of STATIC_FILES) {
        const src = path.resolve(root, file);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, path.join(dist, file));
          console.log(`[static] ${file} -> dist/`);
        }
      }

      for (const dir of STATIC_DIRS) {
        const src = path.resolve(root, dir);
        if (fs.existsSync(src)) {
          fs.cpSync(src, path.join(dist, dir), { recursive: true });
          console.log(`[static] ${dir}/ -> dist/${dir}/`);
        }
      }
    },
  };
}

export default defineConfig(({ command }) => ({
  plugins: [react(), copyStaticAssets()],
  // GitHub Pages 项目页地址：https://wangdingen.github.io/Coloflies_Dean/
  base: command === 'build' ? '/Coloflies_Dean/' : '/',
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
}));
