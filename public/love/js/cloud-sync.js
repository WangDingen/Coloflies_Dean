/* 情侣空间 · 云端同步（数据库 + 文件存储 + 验证码登录） */
(function () {
  'use strict';

  var CFG = window.LOVE_CLOUD_CONFIG || {};
  var DOC_TABLE = 'love_space_docs';
  var PATHS_KEY = 'love_space_media_paths_v1';
  var DOC_KEYS = ['articles', 'photos', 'list', 'mapItems'];

  /* 跨站中继：GitHub Pages 等外部域名通过同源 iframe 调用已授权域名的云服务 */
  function createRelayCloud(relayUrl, cfg) {
    var allowedOrigin = new URL(relayUrl).origin;
    var frame = null;
    var frameReady = null;
    var pending = new Map();
    var seq = 0;

    function waitReady() {
      if (frameReady) return frameReady;
      frameReady = new Promise(function (resolve, reject) {
        function onMessage(event) {
          if (event.origin !== allowedOrigin) return;
          var msg = event.data;
          if (!msg || msg.__loveRelay !== 1) return;
          if (msg.ready) {
            window.removeEventListener('message', onMessage);
            resolve();
            return;
          }
          if (msg.id && pending.has(msg.id)) {
            var item = pending.get(msg.id);
            pending.delete(msg.id);
            item.resolve(msg.result || {});
          }
        }
        window.addEventListener('message', onMessage);
        function attach() {
          frame = document.createElement('iframe');
          frame.src = relayUrl;
          frame.setAttribute('aria-hidden', 'true');
          frame.style.cssText =
            'position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;left:-9999px;top:-9999px;';
          (document.body || document.documentElement).appendChild(frame);
        }
        if (document.body) attach();
        else document.addEventListener('DOMContentLoaded', attach, { once: true });
        setTimeout(function () {
          if (frame && !frame.contentWindow) reject(new Error('云端中继加载失败'));
        }, 12000);
      });
      return frameReady;
    }

    async function call(cmd, args) {
      await waitReady();
      var id = 'r' + Date.now().toString(36) + '_' + (++seq);
      return await new Promise(function (resolve, reject) {
        var timer = setTimeout(function () {
          pending.delete(id);
          reject(new Error('云端中继响应超时'));
        }, 30000);
        pending.set(id, {
          resolve: function (v) {
            clearTimeout(timer);
            resolve(v);
          },
        });
        frame.contentWindow.postMessage(
          { __loveRelay: 1, id: id, cmd: cmd, args: args || {} },
          allowedOrigin,
        );
      });
    }

    return {
      auth: {
        getSession: function () {
          return call('getSession');
        },
        sendOtp: function (payload) {
          return call('sendOtp', { payload: payload });
        },
        verifyOtp: function (payload) {
          return call('verifyOtp', { payload: payload });
        },
        signOut: function () {
          return call('signOut');
        },
      },
      database: {
        from: function (table) {
          return {
            select: function (columns) {
              return call('dbSelect', { table: table, columns: columns });
            },
            upsert: function (row, opts) {
              return call('dbUpsert', { table: table, row: row, opts: opts });
            },
          };
        },
      },
      storage: {
        sharedPath: function (ownerUid, path) {
          return 'shared/' + ownerUid + '/' + String(path || '').replace(/^\/+/, '');
        },
        upload: function (path, blob, opts) {
          return call('storageUpload', {
            path: path,
            blob: blob,
            contentType: opts && opts.contentType ? opts.contentType : blob.type,
          });
        },
        download: function (path) {
          return call('storageDownload', { path: path });
        },
        createSignedUrl: function (path, expires) {
          return call('storageSignedUrl', { path: path, expires: expires });
        },
      },
    };
  }

  var cloud = null;
  if (window.WorkBuddyCloud && CFG.endpoint && CFG.publishableKey) {
    var endpointOrigin;
    try {
      endpointOrigin = new URL(CFG.endpoint).origin;
    } catch (e) {
      endpointOrigin = location.origin;
    }
    if (endpointOrigin !== location.origin) {
      var relayUrl = new URL('relay.html', CFG.endpoint.replace(/\/$/, '') + '/').href;
      if (CFG.relayShareCode && relayUrl.indexOf('sharecode=') === -1) {
        relayUrl += (relayUrl.indexOf('?') === -1 ? '?' : '&') + 'sharecode=' + encodeURIComponent(CFG.relayShareCode);
      }
      cloud = createRelayCloud(relayUrl, CFG);
    } else {
      cloud = window.WorkBuddyCloud.createWorkBuddyCloud({
        endpoint: CFG.endpoint,
        oauthRelayBaseUrl: CFG.oauthRelayBaseUrl || '',
        publishableKey: CFG.publishableKey,
      });
    }
  }

  var session = null;
  var pendingOtp = null;
  var pushTimers = {};
  var signedUrlCache = new Map();
  var listeners = [];

  function emit(status, detail) {
    listeners.forEach(function (fn) {
      try {
        fn(status, detail);
      } catch (e) {
        /* 忽略监听方异常 */
      }
    });
  }

  function readPaths() {
    try {
      return JSON.parse(localStorage.getItem(PATHS_KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }

  function writePaths(paths) {
    try {
      localStorage.setItem(PATHS_KEY, JSON.stringify(paths));
    } catch (e) {
      /* 忽略配额错误 */
    }
  }

  function setMediaPath(mediaId, cloudPath) {
    if (!mediaId || !cloudPath) return;
    var paths = readPaths();
    paths[mediaId] = cloudPath;
    writePaths(paths);
  }

  function getMediaPath(mediaId) {
    return readPaths()[mediaId] || '';
  }

  function extFromMime(mime) {
    var map = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
      'image/heic': '.heic',
      'video/mp4': '.mp4',
      'video/quicktime': '.mov',
      'video/webm': '.webm',
    };
    return map[String(mime || '').toLowerCase()] || '.bin';
  }

  function makeId(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  async function restoreSession() {
    if (!cloud) return null;
    try {
      var res = await cloud.auth.getSession();
      session = res && res.data ? res.data : null;
    } catch (e) {
      session = null;
    }
    emit(session ? 'signed-in' : 'signed-out');
    return session;
  }

  async function sendCode(channel, value) {
    if (!cloud) throw new Error('云同步未初始化');
    var payload = {};
    payload[channel] = value;
    var sent = await cloud.auth.sendOtp(payload);
    if (sent.error) throw new Error(sent.error.message || '验证码发送失败');
    pendingOtp = {
      channel: channel,
      value: value,
      verificationId: sent.data.verificationId,
      isExistingUser: sent.data.isExistingUser,
    };
    return sent.data;
  }

  async function verifyCode(token) {
    if (!cloud || !pendingOtp) throw new Error('请先获取验证码');
    var payload = {
      verificationId: pendingOtp.verificationId,
      isExistingUser: pendingOtp.isExistingUser,
      token: String(token || '').trim(),
    };
    payload[pendingOtp.channel] = pendingOtp.value;
    var done = await cloud.auth.verifyOtp(payload);
    if (done.error) throw new Error(done.error.message || '验证码不正确');
    pendingOtp = null;
    await restoreSession();
    if (!session) throw new Error('登录未完成，请重试');
    return session;
  }

  async function signOut() {
    if (!cloud) return;
    try {
      await cloud.auth.signOut();
    } catch (e) {
      /* 忽略 */
    }
    session = null;
    signedUrlCache.clear();
    emit('signed-out');
  }

  function requireSession() {
    if (!cloud || !session || !session.user) throw new Error('尚未登录云端');
    return session;
  }

  async function pull() {
    var s = requireSession();
    var res = await cloud.database.from(DOC_TABLE).select('doc_key, payload, updated_at, updated_by');
    if (res.error) throw new Error(res.error.message || '云端读取失败');
    var result = {};
    DOC_KEYS.forEach(function (k) {
      result[k] = null;
    });
    (res.data || []).forEach(function (row) {
      if (Object.prototype.hasOwnProperty.call(result, row.doc_key)) {
        result[row.doc_key] = row.payload;
      }
    });
    return result;
  }

  async function push(key, payload) {
    var s = requireSession();
    if (DOC_KEYS.indexOf(key) === -1) return;
    var res = await cloud.database.from(DOC_TABLE).upsert(
      {
        doc_key: key,
        payload: payload,
        updated_at: new Date().toISOString(),
        updated_by: s.user.id,
      },
      { onConflict: 'doc_key' },
    );
    if (res.error) throw new Error(res.error.message || '云端保存失败');
    emit('synced', { key: key });
  }

  function schedulePush(key, payload) {
    if (!session || !cloud) return;
    clearTimeout(pushTimers[key]);
    pushTimers[key] = setTimeout(function () {
      emit('syncing');
      push(key, payload).catch(function (err) {
        emit('error', err);
      });
    }, 500);
  }

  function mergeById(localList, remoteList) {
    var a = Array.isArray(localList) ? localList : [];
    var b = Array.isArray(remoteList) ? remoteList : [];
    var map = new Map();
    a.forEach(function (item) {
      if (item && item.id) map.set(String(item.id), item);
    });
    b.forEach(function (item) {
      if (item && item.id) map.set(String(item.id), item);
    });
    if (!map.size) return a.length ? a : b;
    return Array.from(map.values());
  }

  /* 首次同步：本地与云端按 id 合并，避免丢数据；随后以云端为准 */
  async function syncNow() {
    var store = window.LoveStore;
    if (!cloud || !session || !store) return false;
    emit('syncing');
    var remote = await pull();
    var local = {};
    DOC_KEYS.forEach(function (key) {
      local[key] = store[key].list();
    });
    var changed = false;
    for (var i = 0; i < DOC_KEYS.length; i++) {
      var key = DOC_KEYS[i];
      var merged = remote[key] === null ? local[key] : mergeById(local[key], remote[key]);
      if (remote[key] === null || JSON.stringify(merged) !== JSON.stringify(remote[key])) {
        await push(key, merged);
      }
      if (JSON.stringify(merged) !== JSON.stringify(local[key])) {
        store.writeJSON(store.KEYS[key], merged);
        changed = true;
      }
    }
    emit(changed ? 'merged' : 'synced');
    window.dispatchEvent(new Event('love:cloud-ready'));
    return changed;
  }

  async function uploadMedia(blob, mimeType) {
    var s = requireSession();
    var mediaId = makeId('m');
    var path = cloud.storage.sharedPath(s.user.id, 'love/' + mediaId + extFromMime(mimeType || blob.type));
    var res = await cloud.storage.upload(path, blob, { contentType: mimeType || blob.type || 'application/octet-stream' });
    if (res && res.error) throw new Error(res.error.message || '云端文件上传失败');
    setMediaPath(mediaId, path);
    return { mediaId: mediaId, cloudPath: path };
  }

  async function getMediaBlob(cloudPath) {
    requireSession();
    var res = await cloud.storage.download(cloudPath);
    if (res && res.error) throw new Error(res.error.message || '云端文件读取失败');
    return res && res.data ? res.data : res;
  }

  async function getMediaUrl(cloudPath) {
    requireSession();
    if (signedUrlCache.has(cloudPath)) return signedUrlCache.get(cloudPath);
    var res = await cloud.storage.createSignedUrl(cloudPath, 3600);
    if (res && res.error) throw new Error(res.error.message || '云端链接生成失败');
    var url = res.data && (res.data.signedUrl || res.data.url) ? (res.data.signedUrl || res.data.url) : '';
    if (url) signedUrlCache.set(cloudPath, url);
    return url;
  }

  var ready = (async function () {
    if (!cloud) {
      emit('unavailable');
      return null;
    }
    try {
      var s = await restoreSession();
      if (!s) return null;
      await syncNow();
      return s;
    } catch (e) {
      emit('error', e);
      return null;
    }
  })();

  window.LoveCloud = {
    enabled: !!cloud,
    ready: ready,
    getSession: function () {
      return session;
    },
    restoreSession: restoreSession,
    sendCode: sendCode,
    verifyCode: verifyCode,
    signOut: signOut,
    pull: pull,
    push: push,
    schedulePush: schedulePush,
    syncNow: syncNow,
    uploadMedia: uploadMedia,
    getMediaBlob: getMediaBlob,
    getMediaUrl: getMediaUrl,
    setMediaPath: setMediaPath,
    getMediaPath: getMediaPath,
    onStatus: function (fn) {
      listeners.push(fn);
      return function () {
        listeners = listeners.filter(function (x) {
          return x !== fn;
        });
      };
    },
  };
})();
