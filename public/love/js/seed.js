/* 情侣空间 · 本地占位数据（不覆盖已有数据，不触发云推送） */
(function () {
  'use strict';

  var S = window.LoveStore;
  var D = window.LOVE_SEED_DATA;
  if (!S || !D) return;

  var FLAG = 'love_space_seed_v1';
  try {
    if (localStorage.getItem(FLAG) === '1') return;
  } catch (e) {
    return;
  }

  /* 占位照片指向云端站点已发布的静态图片，保证不同域名下显示一致 */
  var cfg = window.LOVE_CLOUD_CONFIG || {};
  var assetBase = cfg.seedAssetBase ? cfg.seedAssetBase.replace(/\/$/, '') + '/' : '';
  var share = cfg.relayShareCode ? '?sharecode=' + encodeURIComponent(cfg.relayShareCode) : '';

  function assetUrl(path) {
    if (!assetBase || !path || !/^assets\//.test(String(path))) return path;
    return assetBase + String(path) + share;
  }

  function normalizeRow(row) {
    var copy = Object.assign({}, row);
    if (copy.mediaId) copy.mediaId = assetUrl(copy.mediaId);
    if (copy.thumbId) copy.thumbId = assetUrl(copy.thumbId);
    return copy;
  }

  function mergeSeed(docKey, rows) {
    if (!Array.isArray(rows) || !rows.length) return;
    var store = S[docKey];
    var storageKey = S.KEYS && S.KEYS[docKey];
    if (!store || !storageKey) return;
    var current = store.list();
    var ids = {};
    current.forEach(function (item) {
      if (item && item.id) ids[String(item.id)] = 1;
    });
    var added = rows
      .filter(function (item) {
        return item && item.id && !ids[String(item.id)];
      })
      .map(normalizeRow);
    if (added.length) {
      /* 静默写入：不触发云推送，也不标记本地修改；登录同步后以云端数据为准整份替换 */
      S.writeJSON(storageKey, current.concat(added), { fromSync: true });
    }
  }

  try {
    /* 恋爱相册（photos）不再自动导入任何照片，仅地图相册保留本地占位数据 */
    mergeSeed('mapItems', D.mapItems);
    localStorage.setItem(FLAG, '1');
  } catch (e) {
    /* 存储不可用时不阻塞页面 */
  }
})();
