# 彩色的蝴蝶

个人主页：液态玻璃风格的“彩色的蝴蝶”站点，包含首页（音乐播放器 + 收藏与推荐）、我们、关于三页，支持深浅主题与 31 首歌的沉浸式播放器。

线上地址：<https://wangdingen.github.io/Coloflies_Dean/>

## 技术栈

- Vite 6 + React 19
- 液态玻璃视觉：`backdrop-filter`、SVG 折射滤镜、`@react-three/fiber` 风格的 LiquidEther 流体背景、描边标题动画（StrokeText）
- 音乐播放器：全局单例音频 store（`src/audio/playerStore.js`），主页小面板与沉浸播放器共用同一个 `Audio` 实例

## 本地开发

```bash
npm install
npm run dev      # http://127.0.0.1:5173/
npm run build    # 产物输出到 dist/
```

> 静态资源（`music/`、`butterfly.png`、`avatar.jpg`）放在仓库根目录。本地开发时需要让它们同时出现在 `public/` 下，或直接把根目录资源复制一份到 `public/`（`.gitignore` 已忽略 `public/music`、`public/butterfly.png`、`public/avatar.jpg`，不会重复入库）。

## 自动部署

推送到 `main` 分支后，GitHub Actions（`.github/workflows/deploy.yml`）会自动执行 `npm ci && npm run build` 并将 `dist/` 发布到 GitHub Pages，无需手动上传产物。

## 目录结构

```
index.html                  Vite 入口
src/
  App.jsx                   页面结构与主要组件（首页/我们/关于）
  main.jsx                  入口
  styles.css                全站样式
  audio/playerStore.js      全局音频播放器 store
  components/               音乐面板、沉浸播放器、玻璃组件等
  components/reactbits/     LiquidEther、StrokeText、GlassIcons 等效果组件
  data/site.js              站点信息、收藏版块、更新日志
  data/musicTracks.js       31 首曲目（音频/封面/歌词路径）
  data/articles.js          更新日志转文章
music/                      音频、封面、歌词（构建时自动复制进 dist）
butterfly.png / avatar.jpg  站点图片
```

## 常见修改位置

- 首页副标题：`src/data/site.js` → `site.intro`
- 关于页名字 / 简介 / 标签：`src/App.jsx` → `aboutName`、`profileTags`、`AboutPage`
- 收藏与推荐版块：`src/data/site.js` → `favorites`（占位卡片 `href: null` 显示“功能待开发”）
- 站点标题 / 描述：`index.html`
