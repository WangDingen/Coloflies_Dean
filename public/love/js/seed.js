/* 情侣空间 · 首批照片导入（仅在首次进入时补充，不覆盖已有数据） */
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

  /* GitHub Pages 上没有存放首批照片原图，直接使用云端站点已发布的静态图片 */
  var cfg = window.LOVE_CLOUD_CONFIG || {};
  var assetBase = location.hostname === 'wangdingen.github.io' && cfg.seedAssetBase
    ? cfg.seedAssetBase.replace(/\/$/, '') + '/'
    : '';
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
    var current = S[docKey].list();
    var ids = {};
    current.forEach(function (item) {
      if (item && item.id) ids[String(item.id)] = 1;
    });
    var added = rows.filter(function (item) {
      return item && item.id && !ids[String(item.id)];
    }).map(normalizeRow);
    if (added.length) S[docKey].save(current.concat(added));
  }

  try {
    mergeSeed('photos', D.photos);
    mergeSeed('mapItems', D.mapItems);
    localStorage.setItem(FLAG, '1');
  } catch (e) {
    /* 存储不可用时不阻塞页面 */
  }
})();
