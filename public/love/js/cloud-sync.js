/* 情侣空间 · 腾讯云 COS 自动同步（登录后自动读写，无同步按钮） */
(function () {
  'use strict';

  var CFG = window.LOVE_COS_CONFIG || {};
  var BASE = String(CFG.signerBase || '').replace(/\/$/, '');
  var TOKEN = CFG.authToken || '';
  var DOC_KEYS = ['articles', 'photos', 'list', 'mapItems'];
  var DIRTY_PREFIX = 'love_cos_dirty_';
  var listeners = [];
  var urlCache = new Map();
  var pushTimers = {};
  var syncing = false;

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

  function dirtyKey(docKey) {
    return DIRTY_PREFIX + docKey;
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

  async function api(path, opts) {
    var init = Object.assign(
      {
        headers: { 'X-Love-Auth': TOKEN },
      },
      opts || {},
    );
    init.headers = Object.assign({ 'X-Love-Auth': TOKEN }, init.headers || {});
    var res = await fetch(BASE + path, init);
    var text = await res.text();
    var data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      data = { raw: text };
    }
    if (!res.ok) throw new Error(data.error || ('云端请求失败 ' + res.status));
    return data;
  }

  async function pullDoc(docKey) {
    var res = await api('/doc?key=' + encodeURIComponent(docKey));
    return res.data;
  }

  async function pushDoc(docKey, payload) {
    await api('/doc?key=' + encodeURIComponent(docKey), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
    });
    clearDirty(docKey);
  }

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
    var m = /^assets\/seed\/(?:thumbs\/)?([^/?#]+)$/.exec(str);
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

  function schedulePush(docKey, payload) {
    if (!enabled()) return;
    markDirty(docKey);
    clearTimeout(pushTimers[docKey]);
    pushTimers[docKey] = setTimeout(function () {
      emit('syncing');
      pushDoc(docKey, payload)
        .then(function () {
          emit('synced');
        })
        .catch(function (err) {
          emit('error', err);
        });
    }, 300);
  }

  /* 首次同步：本地脏数据推云端，否则以云端整份覆盖本地；各版块独立 */
  async function syncNow() {
    var store = window.LoveStore;
    if (!enabled() || !session() || !store || syncing) return false;
    syncing = true;
    emit('syncing');
    var changed = false;
    try {
      for (var i = 0; i < DOC_KEYS.length; i++) {
        var key = DOC_KEYS[i];
        var local = store[key].list();
        var remote = await pullDoc(key);
        if (isDirty(key)) {
          await pushDoc(key, local);
        } else if (remote !== null && Array.isArray(remote)) {
          if (JSON.stringify(remote) !== JSON.stringify(local)) {
            store.applyRemote(key, remote);
            changed = true;
          }
        } else if (remote === null && local.length) {
          await pushDoc(key, local);
        }
      }
      emit(changed ? 'merged' : 'synced');
      window.dispatchEvent(new Event('love:cloud-ready'));
    } finally {
      syncing = false;
    }
    return changed;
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

  /* 登录即自动同步；切回页面及定时刷新 */
  if (enabled() && session()) {
    syncNow().catch(function (err) {
      emit('error', err);
    });
    setInterval(function () {
      if (!syncing) syncNow().catch(function () {});
    }, 30000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && !syncing) {
        syncNow().catch(function () {});
      }
    });
  }
})();
