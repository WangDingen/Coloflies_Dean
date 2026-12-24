/* 情侣空间 · 本地占位数据（COS 云端数据为准，本机仅作离线兜底） */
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

  function normalizeRow(row) {
    var copy = Object.assign({}, row);
    if (copy.mediaId) {
      var m = /^assets\/seed\/(?:thumbs\/)?([^/?#]+)$/.exec(String(copy.mediaId));
      if (m) copy.mediaId = 'seed_' + m[1];
    }
    if (copy.thumbId) {
      var t = /^assets\/seed\/(?:thumbs\/)?([^/?#]+)$/.exec(String(copy.thumbId));
      if (t) copy.thumbId = 'thumb_seed_' + t[1];
    }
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
      /* 静默写入：不触发云推送，也不标记本地修改；登录后以 COS 云端数据为准 */
      S.writeJSON(storageKey, current.concat(added), { fromSync: true });
    }
  }

  try {
    mergeSeed('mapItems', D.mapItems);
    localStorage.setItem(FLAG, '1');
  } catch (e) {
    /* 存储不可用时不阻塞页面 */
  }
})();
