import { changelog } from './site.js';

// 示例文章与文章配图目录已移除，文章页只保留「更新日志」条目（按文章卡片与详情样式呈现）
export const changelogArticles = changelog.map((entry) => ({
  id: `changelog-${entry.version.replace(/\./g, '-')}`,
  tag: '更新日志',
  date: entry.date,
  title: `v${entry.version} · ${entry.title}`,
  summary: entry.items.slice(0, 2).join('；'),
  body: [
    { type: 'p', text: `${entry.title}，共 ${entry.items.length} 项更新，记录如下。` },
    { type: 'list', items: entry.items },
  ],
}));

export const allArticles = [...changelogArticles];
