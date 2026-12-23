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

  async function pullRows() {
    var res = await cloud.database.from(DOC_TABLE).select('doc_key, payload, updated_at, updated_by');
    if (res.error) throw new Error(res.error.message || '云端读取失败');
    return res.data || [];
  }

  async function pull() {
    requireSession();
    var rows = await pullRows();
    var result = {};
    DOC_KEYS.forEach(function (k) {
      result[k] = null;
    });
    rows.forEach(function (row) {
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

  /* ---------- 自动同步状态：按版块独立记录，互不影响 ----------
     每个版块（articles / photos / list / mapItems）各自维护 dirty 与云端版本号：
     - 本地有新增/删除/修改 → dirty=true，登录后自动推送本地；
     - 本地无改动且云端 updated_at 变了 → 直接以云端整份替换本版块（删除也能跨设备生效）；
     - 两个版块互不合并、互不覆盖，一个版块清空不会影响其它版块。 */
  var STATE_KEY = 'love_space_sync_state_v1';
  var syncState = readSyncState();

  function readSyncState() {
    try {
      var v = JSON.parse(localStorage.getItem(STATE_KEY) || '{}');
      return v && typeof v === 'object' ? v : {};
    } catch (e) {
      return {};
    }
  }

  function writeSyncState() {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(syncState));
    } catch (e) {
      /* 忽略配额错误 */
    }
  }

  function stateOf(key) {
    if (!syncState[key] || typeof syncState[key] !== 'object') {
      syncState[key] = { dirty: false, remoteTs: null, ver: 0 };
    }
    return syncState[key];
  }

  function markDirty(key) {
    if (DOC_KEYS.indexOf(key) === -1) return;
    var st = stateOf(key);
    st.dirty = true;
    st.ver = (st.ver || 0) + 1;
    writeSyncState();
  }

  function schedulePush(key, payload) {
    if (DOC_KEYS.indexOf(key) === -1) return;
    markDirty(key);
    if (!session || !cloud) return;
    clearTimeout(pushTimers[key]);
    pushTimers[key] = setTimeout(async function () {
      if (!session || !cloud) return;
      var ver = stateOf(key).ver;
      emit('syncing');
      try {
        await push(key, payload);
        var rows = await pullRows();
        rows.forEach(function (row) {
          if (row.doc_key === key) {
            var st = stateOf(key);
            st.remoteTs = row.updated_at;
            if (st.ver === ver) st.dirty = false;
          }
        });
        writeSyncState();
        emit('synced');
      } catch (err) {
        emit('error', err);
      }
    }, 500);
  }

  var syncing = false;
  var syncPromise = null;

  /* 同步：本地有未推送改动优先推本地；否则云端有更新就整份替换本版块 */
  function syncNow() {
    if (syncing) return syncPromise || Promise.resolve(false);
    var store = window.LoveStore;
    if (!cloud || !session || !store) return Promise.resolve(false);
    syncing = true;
    syncPromise = (async function () {
      try {
        DOC_KEYS.forEach(function (k) {
          clearTimeout(pushTimers[k]);
        });
        emit('syncing');
        var rows = await pullRows();
        var map = {};
        rows.forEach(function (row) {
          map[row.doc_key] = row;
        });
        var changed = false;
        var pushedKeys = [];
        for (var i = 0; i < DOC_KEYS.length; i++) {
          var key = DOC_KEYS[i];
          var st = stateOf(key);
          var row = map[key] || null;
          var local = store[key].list();
          if (!row) {
            /* 云端还没有这个版块：把本地（即使为空）推送上去建立记录 */
            await push(key, local);
            pushedKeys.push({ key: key, ver: st.ver });
          } else if (st.dirty) {
            await push(key, local);
            pushedKeys.push({ key: key, ver: st.ver });
          } else if (st.remoteTs !== row.updated_at) {
            var incoming = Array.isArray(row.payload) ? row.payload : [];
            store.applyRemote(key, incoming);
            st.remoteTs = row.updated_at;
            st.dirty = false;
            writeSyncState();
            changed = true;
          }
        }
        if (pushedKeys.length) {
          var latest = await pullRows();
          latest.forEach(function (row) {
            for (var j = 0; j < pushedKeys.length; j++) {
              if (pushedKeys[j].key === row.doc_key) {
                var st2 = stateOf(row.doc_key);
                st2.remoteTs = row.updated_at;
                if (st2.ver === pushedKeys[j].ver) st2.dirty = false;
              }
            }
          });
          writeSyncState();
        }
        emit(changed ? 'merged' : 'synced');
        window.dispatchEvent(new Event('love:cloud-ready'));
        return changed;
      } catch (err) {
        emit('error', err);
        throw err;
      } finally {
        syncing = false;
        syncPromise = null;
      }
    })();
    return syncPromise;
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

  /* 一次性清空「恋爱相册（photos）」：只动 photos 版块，其他版块保持原样；
     清空后标记本地改动，登录云端即把空的 photos 推上去，让两台设备同步生效。 */
  function purgePhotosOnce() {
    var store = window.LoveStore;
    if (!store) return;
    var FLAG = 'love_space_photos_purged_v1';
    try {
      if (localStorage.getItem(FLAG) === '1') return;
      var raw = localStorage.getItem(store.KEYS.photos);
      var old = [];
      try {
        old = raw ? JSON.parse(raw) : [];
      } catch (e) {
        old = [];
      }
      var hadPhotos = Array.isArray(old) && old.length > 0;
      localStorage.setItem(store.KEYS.photos, '[]');
      localStorage.setItem(FLAG, '1');
      /* 只有本机真的清掉了旧照片，才把「清空」同步到云端；
         全新设备本地本来就是空的，不能去覆盖云端已有内容 */
      if (hadPhotos) markDirty('photos');
    } catch (e) {
      /* 存储不可用时忽略 */
    }
  }
  purgePhotosOnce();

  /* 登录（云端会话已建立）后自动同步：页面可见时 + 每 60 秒检查一次云端变化 */
  if (cloud) {
    setInterval(function () {
      if (session && !syncing) {
        syncNow().catch(function () {});
      }
    }, 60000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && session && !syncing) {
        syncNow().catch(function () {});
      }
    });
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
