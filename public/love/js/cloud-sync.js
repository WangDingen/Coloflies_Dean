/* 情侣空间 · 腾讯云 COS 自动同步（多设备一致：修订号 + 冲突合并 + 不缓存 + 自动重试）
 *
 * 每份文档在云端存为：
 *   { __loveSync: 1, rev: <整数>, updatedAt: <毫秒>, device: <设备 id>, data: [...] }
 * 兼容旧版直接存数组的文档。
 *
 * 规则（按版块独立）：
 *  - 本地没有改动：以云端为准，有差异就覆盖本地并刷新页面数据
 *  - 本地有改动且云端自上次同步后没变：直接推送本地
 *  - 本地有改动且云端也变了（冲突）：按 id 合并两边条目后推送，任何一方数据都不丢
 *  - 所有请求带 _t 时间戳并 no-store，避免手机浏览器/代理缓存旧数据
 *  - 页面隐藏时用 keepalive 请求兜底推送，避免切走页面丢更新
 */
(function () {
  'use strict';

  var CFG = window.LOVE_COS_CONFIG || {};
  var BASE = String(CFG.signerBase || '').replace(/\/$/, '');
  var TOKEN = CFG.authToken || '';
  var DOC_KEYS = ['articles', 'photos', 'list', 'mapItems'];
  var DIRTY_PREFIX = 'love_cos_dirty_';
  var REV_PREFIX = 'love_cos_rev_';
  var DEVICE_KEY = 'love_cos_device_v1';
  var REQUEST_TIMEOUT = 15000;
  var POLL_INTERVAL = 15000;

  var listeners = [];
  var urlCache = new Map();
  var pushTimers = {};
  var inFlight = {};
  var queue = Promise.resolve();
  var activeTasks = 0;
  var lastSyncAt = 0;
  var lastReadyAt = 0;
  var deviceId = '';

  function emit(status, err) {
    listeners.forEach(function (fn) {
      try {
        fn(status, err);
      } catch (e) {}
    });
  }

  function enabled() {
    return !!BASE && !!TOKEN;
  }

  function session() {
    try {
      var a = JSON.parse(localStorage.getItem('love_space_auth_v1') || 'null');
      if (a && a.username) return { user: a.username };
    } catch (e) {}
    return null;
  }

  function getDeviceId() {
    if (deviceId) return deviceId;
    try {
      deviceId = localStorage.getItem(DEVICE_KEY) || '';
      if (!deviceId) {
        deviceId = 'd_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        localStorage.setItem(DEVICE_KEY, deviceId);
      }
    } catch (e) {
      deviceId = 'd_' + Math.random().toString(36).slice(2, 10);
    }
    return deviceId;
  }

  /* ---------- 脏标记与修订号 ---------- */

  function dirtyKey(docKey) {
    return DIRTY_PREFIX + docKey;
  }

  function revKey(docKey) {
    return REV_PREFIX + docKey;
  }

  function markDirty(docKey) {
    try {
      localStorage.setItem(dirtyKey(docKey), '1');
    } catch (e) {}
  }

  function clearDirty(docKey) {
    try {
      localStorage.removeItem(dirtyKey(docKey));
    } catch (e) {}
  }

  function isDirty(docKey) {
    try {
      return localStorage.getItem(dirtyKey(docKey)) === '1';
    } catch (e) {
      return false;
    }
  }

  function getRev(docKey) {
    try {
      var v = localStorage.getItem(revKey(docKey));
      if (v === null) return null;
      var n = parseInt(v, 10);
      return isNaN(n) ? null : n;
    } catch (e) {
      return null;
    }
  }

  function setRev(docKey, rev) {
    try {
      if (rev === null || rev === undefined) localStorage.removeItem(revKey(docKey));
      else localStorage.setItem(revKey(docKey), String(rev));
    } catch (e) {}
  }

  /* ---------- 网络请求（超时 + 禁缓存 + 重试） ---------- */

  function sleep(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  async function apiOnce(path, opts) {
    var init = Object.assign({ cache: 'no-store', headers: {} }, opts || {});
    init.headers = Object.assign({ 'X-Love-Auth': TOKEN }, init.headers);
    var sep = path.indexOf('?') === -1 ? '?' : '&';
    var url = BASE + path + sep + '_t=' + Date.now();
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = null;
    if (ctrl) {
      init.signal = ctrl.signal;
      timer = setTimeout(function () {
        try {
          ctrl.abort();
        } catch (e) {}
      }, REQUEST_TIMEOUT);
    }
    try {
      var res = await fetch(url, init);
      var text = await res.text();
      var data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        data = { raw: text };
      }
      if (!res.ok) throw new Error(data.error || '云端请求失败 ' + res.status);
      return data;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function api(path, opts) {
    var attempt = 0;
    var lastErr;
    var retries = opts && opts.noRetry ? 0 : 2;
    while (attempt <= retries) {
      try {
        return await apiOnce(path, opts);
      } catch (err) {
        lastErr = err;
        attempt += 1;
        if (attempt > retries) break;
        await sleep(350 * attempt);
      }
    }
    throw lastErr;
  }

  /* ---------- 文档读写 ---------- */

  function rawList(docKey) {
    var store = window.LoveStore;
    if (!store || !store.KEYS || !store.KEYS[docKey]) return [];
    var v = store.readJSON(store.KEYS[docKey], []);
    return Array.isArray(v) ? v : [];
  }

  async function pullDoc(docKey) {
    var res = await api('/doc?key=' + encodeURIComponent(docKey));
    var payload = res && res.data;
    if (
      payload &&
      typeof payload === 'object' &&
      !Array.isArray(payload) &&
      payload.__loveSync === 1 &&
      Array.isArray(payload.data)
    ) {
      return {
        rev: Math.max(0, Number(payload.rev) || 0),
        updatedAt: Number(payload.updatedAt) || 0,
        data: payload.data,
        legacy: false,
        missing: false,
      };
    }
    if (Array.isArray(payload)) {
      /* 旧版云端文档：直接存数组，视为 rev 0 */
      return { rev: 0, updatedAt: 0, data: payload, legacy: true, missing: false };
    }
    return { rev: -1, updatedAt: 0, data: null, legacy: false, missing: true };
  }

  async function pushDoc(docKey, data, rev) {
    var payload = {
      __loveSync: 1,
      rev: rev,
      updatedAt: Date.now(),
      device: getDeviceId(),
      data: Array.isArray(data) ? data : [],
    };
    inFlight[docKey] = (inFlight[docKey] || 0) + 1;
    try {
      await api('/doc?key=' + encodeURIComponent(docKey), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(payload),
      });
    } finally {
      inFlight[docKey] = Math.max(0, (inFlight[docKey] || 1) - 1);
    }
    return payload;
  }

  function sameJSON(a, b) {
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch (e) {
      return false;
    }
  }

  /* 冲突合并：保留本地顺序，再补上云端有而本地没有的条目（按 id 去重） */
  function mergeArrays(local, remote) {
    var out = [];
    var seen = {};
    function add(item) {
      if (item && typeof item === 'object' && item.id !== undefined && item.id !== null) {
        var id = String(item.id);
        if (seen[id]) return;
        seen[id] = 1;
      }
      out.push(item);
    }
    (Array.isArray(local) ? local : []).forEach(add);
    (Array.isArray(remote) ? remote : []).forEach(add);
    return out;
  }

  /* 单份文档同步：返回本地是否被云端数据更新 */
  async function syncOne(docKey) {
    var store = window.LoveStore;
    if (!store || !store.KEYS || !store.KEYS[docKey]) return false;
    var local = rawList(docKey);
    var remote = await pullDoc(docKey);
    var dirty = isDirty(docKey);
    var baseRev = getRev(docKey);

    /* 云端还没有这份文档 */
    if (remote.missing) {
      if (local.length) {
        var sentNew = await pushDoc(docKey, local, 1);
        setRev(docKey, sentNew.rev);
        clearDirty(docKey);
      } else {
        setRev(docKey, 0);
        clearDirty(docKey);
      }
      return false;
    }

    /* 本地没有改动：云端为准 */
    if (!dirty) {
      var changed = false;
      if (!sameJSON(remote.data, local)) {
        store.applyRemote(docKey, remote.data);
        changed = true;
      }
      setRev(docKey, remote.rev);
      return changed;
    }

    /* 本地有改动，但云端内容已经和本地一致：直接消掉脏标记 */
    if (sameJSON(remote.data, local)) {
      setRev(docKey, remote.rev);
      clearDirty(docKey);
      return false;
    }

    /* 本地有改动，且云端自上次同步后没变：推送本地覆盖云端 */
    if (baseRev !== null && baseRev === remote.rev) {
      var sent = await pushDoc(docKey, local, remote.rev + 1);
      setRev(docKey, sent.rev);
      clearDirty(docKey);
      return false;
    }

    /* 冲突：两边都有新改动，合并后推送，保证两边数据都不丢 */
    var merged = mergeArrays(local, remote.data);
    var localChanged = false;
    if (sameJSON(merged, remote.data)) {
      /* 云端已包含本地全部条目，直接采用云端 */
      if (!sameJSON(remote.data, local)) {
        store.applyRemote(docKey, remote.data);
        localChanged = true;
      }
      setRev(docKey, remote.rev);
      clearDirty(docKey);
      return localChanged;
    }
    var sentMerge = await pushDoc(docKey, merged, remote.rev + 1);
    setRev(docKey, sentMerge.rev);
    clearDirty(docKey);
    if (!sameJSON(merged, local)) {
      store.applyRemote(docKey, merged);
      localChanged = true;
    }
    return localChanged;
  }

  /* 串行执行同步任务，避免并发读写脏标记/修订号 */
  function runTask(task) {
    activeTasks += 1;
    var start = function () {
      emit('syncing');
      return Promise.resolve()
        .then(task)
        .then(
          function (result) {
            return result;
          },
          function (err) {
            emit('error', err);
            return false;
          },
        )
        .finally(function () {
          activeTasks -= 1;
          if (activeTasks === 0) emit('synced');
        });
    };
    var p = queue.then(start);
    queue = p.then(
      function () {},
      function () {},
    );
    return p;
  }

  function dispatchReady() {
    lastReadyAt = Date.now();
    try {
      window.dispatchEvent(new Event('love:cloud-ready'));
    } catch (e) {}
  }

  /* 推送某一版块（由 writeJSON 触发） */
  function schedulePush(docKey) {
    if (!enabled() || !session()) return;
    markDirty(docKey);
    clearTimeout(pushTimers[docKey]);
    pushTimers[docKey] = setTimeout(function () {
      delete pushTimers[docKey];
      runTask(function () {
        return syncOne(docKey);
      }).then(function (changed) {
        if (changed) dispatchReady();
      });
    }, 350);
  }

  /* 整轮同步：拉取全部版块并推送本机未同步的改动 */
  function syncNow() {
    if (!enabled() || !session()) return Promise.resolve(false);
    return runTask(function () {
      /* 看门狗：任一份文档卡住也不会拖死整轮同步 */
      var changed = false;
      var index = 0;
      function next() {
        if (index >= DOC_KEYS.length) return Promise.resolve(changed);
        var key = DOC_KEYS[index];
        index += 1;
        return syncOne(key).then(
          function (c) {
            if (c) changed = true;
            return next();
          },
          function () {
            /* 单份失败不影响其它版块 */
            return next();
          },
        );
      }
      return next();
    }).then(function (changed) {
      lastSyncAt = Date.now();
      if (changed || !lastReadyAt) dispatchReady();
      return changed;
    });
  }

  /* ---------- 媒体（COS 预签名直传 / 直读） ---------- */

  function extFromMime(mime, fallback) {
    var map = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/heic': 'heic',
      'image/gif': 'gif',
      'video/mp4': 'mp4',
      'video/quicktime': 'mov',
      'video/webm': 'webm',
    };
    return map[String(mime || '').toLowerCase()] || fallback || 'bin';
  }

  function objectKey(id) {
    var str = String(id || '').replace(/^\/+/, '');
    if (/^thumb_/.test(str)) return 'thumbs/' + str;
    if (/^(media\/|thumbs\/|docs\/)/.test(str)) return str;
    return 'media/' + str;
  }

  function normalizeId(id) {
    var str = String(id || '').replace(/^\/+/, '');
    /* 兼容旧静态路径：assets/seed/x.jpg -> seed_x.jpg */
    var m = /^assets\/seed\/(?:thumbs\/)?([^/]+)$/.exec(str);
    if (m) return 'seed_' + m[1];
    /* 兼容带 sharecode 的旧链接 */
    if (str.indexOf('?sharecode=') > 0) str = str.split('?')[0];
    return str.replace(/^media\//, '').replace(/^thumbs\//, '');
  }

  async function sign(key, op, ttl) {
    var data = await api(
      '/sign?key=' + encodeURIComponent(key) + '&op=' + op + '&ttl=' + (ttl || 600),
    );
    return data;
  }

  async function uploadMedia(blob, mime) {
    var ext = extFromMime(mime || blob.type, 'bin');
    var id = 'm_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.' + ext;
    var key = objectKey(id);
    var signed = await sign(key, 'PUT', 900);
    var res = await fetch(signed.url, {
      method: 'PUT',
      headers: { 'Content-Type': mime || blob.type || 'application/octet-stream' },
      body: blob,
    });
    if (!res.ok) throw new Error('上传到 COS 失败 ' + res.status);
    return { mediaId: id, key: key };
  }

  async function getMediaUrl(id) {
    if (!id || !enabled()) return '';
    var clean = normalizeId(id);
    if (!clean) return '';
    var cached = urlCache.get(clean);
    if (cached && cached.expiresAt > Date.now() + 60000) return cached.url;
    var key = objectKey(clean);
    var signed = await sign(key, 'GET', 900);
    urlCache.set(clean, { url: signed.url, expiresAt: signed.expiresAt * 1000 });
    return signed.url;
  }

  async function deleteMediaFile(id) {
    if (!id || !enabled()) return;
    var clean = normalizeId(id);
    urlCache.delete(clean);
    try {
      await api('/object?key=' + encodeURIComponent(objectKey(clean)), {
        method: 'DELETE',
      });
    } catch (e) {}
  }

  /* ---------- 页面隐藏 / 切后台时兜底推送 ---------- */

  function flushOnHide() {
    if (!enabled() || !session()) return;
    DOC_KEYS.forEach(function (docKey) {
      if (!isDirty(docKey)) return;
      /* 已有请求在飞，避免重复提交同一个修订 */
      if (inFlight[docKey] > 0) return;
      /* 页面即将关闭，防抖定时器大概率不会执行，清掉并立即兜底提交 */
      if (pushTimers[docKey]) {
        clearTimeout(pushTimers[docKey]);
        delete pushTimers[docKey];
      }
      var local = rawList(docKey);
      var base = getRev(docKey);
      var body = JSON.stringify({
        __loveSync: 1,
        rev: (base === null ? 0 : base) + 1,
        updatedAt: Date.now(),
        device: getDeviceId(),
        data: local,
      });
      /* 请求体过大时 keepalive 可能被浏览器丢弃，退化为普通请求 */
      var useKeepalive = body.length < 55000;
      inFlight[docKey] = (inFlight[docKey] || 0) + 1;
      try {
        fetch(BASE + '/doc?key=' + encodeURIComponent(docKey) + '&_t=' + Date.now(), {
          method: 'PUT',
          headers: {
            'X-Love-Auth': TOKEN,
            'Content-Type': 'application/json; charset=utf-8',
          },
          body: body,
          cache: 'no-store',
          keepalive: useKeepalive,
        })
          .catch(function () {})
          .then(function () {
            inFlight[docKey] = Math.max(0, (inFlight[docKey] || 1) - 1);
          });
      } catch (e) {
        inFlight[docKey] = Math.max(0, (inFlight[docKey] || 1) - 1);
      }
    });
  }

  window.LoveCloud = {
    enabled: enabled(),
    getSession: session,
    syncNow: syncNow,
    pull: pullDoc,
    push: pushDoc,
    schedulePush: schedulePush,
    uploadMedia: uploadMedia,
    getMediaUrl: getMediaUrl,
    deleteMedia: deleteMediaFile,
    getMediaBlob: async function () {
      return null;
    },
    getMediaPath: function (id) {
      return objectKey(normalizeId(id));
    },
    setMediaPath: function () {},
    onStatus: function (fn) {
      listeners.push(fn);
      return function () {
        listeners = listeners.filter(function (x) {
          return x !== fn;
        });
      };
    },
  };

  /* ---------- 启动：登录后自动同步 + 轮询 + 切回页面/联网即时同步 ---------- */

  if (enabled() && session()) {
    var kick = function () {
      syncNow().catch(function () {});
    };
    kick();

    setInterval(function () {
      if (document.visibilityState === 'visible') kick();
    }, POLL_INTERVAL);

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') kick();
      else flushOnHide();
    });

    window.addEventListener('online', kick);
    window.addEventListener('focus', kick);
    window.addEventListener('pagehide', flushOnHide);

    /* 页面脚本在 DOM 就绪后才绑定 love:cloud-ready，补发一次避免错过首轮同步 */
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        if (lastSyncAt) dispatchReady();
      });
    }
  }
})();
