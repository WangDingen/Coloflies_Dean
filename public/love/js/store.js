/* 情侣空间 · 公共存储 / 媒体 / 登录守卫 */
(function () {
  'use strict';

  var AUTH_KEY = 'love_space_auth_v1';
  var DB_NAME = 'love_space_media_v1';
  var STORE_NAME = 'media';
  var KEYS = {
    articles: 'love_space_articles_v1',
    photos: 'love_space_photos_v1',
    list: 'love_space_list_v1',
    mapItems: 'love_space_map_items_v1',
  };

  /* ---------- 登录守卫：未从「我们」页面登录时回到登录页 ---------- */
  var auth = null;
  try {
    auth = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
  } catch (e) {
    auth = null;
  }
  if (!auth) {
    window.location.replace('../index.html#/devices');
    return;
  }

  /* ---------- 默认恋爱清单（保留模板默认条目，去掉模板原图） ---------- */
  var SEED_LIST = [
    '一起期待未来甜蜜小生活💑',
    '一起为我们的小家添置东西🏠',
    '一起挑选婚纱👗',
    '一起挑选戒指💍',
    '一起去见父母👨‍👩‍👧‍👦',
    '一起入住一次五星级酒店，看夜景🏨',
    '一起去许愿池许个愿🙏',
    '一起玩一次真心话大冒险🎭',
    '一起去听一次相声😂',
    '一起去一次酒吧🍹',
    '一起听一次演唱会🎤',
    '一起拍照洗照片贴房间🖼',
    '一起骑行车🚴',
    '一起去一次动物园🐼',
    '一起敷面膜🧖',
    '一起去看樱花🌸',
    '一起存钱💰',
    '为对方做便当🍱',
    '当陌生人一天，不许交流🤫',
    '接对方下班一次🚗',
    '一起吐槽一次对方的缺点😆',
    '一起放一次风筝🪁',
    '一起为对方按摩一次💆',
    '一起去跳一次广场舞🕺',
    '一起去挑选一束花💐',
    '一起在午夜看一次恐怖片🎃',
    '一起为布置小家出主意🏠',
    '一起坐一次巴士，在没去过的地方下车🚌',
    '偷偷为对方买喜欢又舍不得的东西🎁',
    '一起睡个懒觉，赖个床🛏',
    '一起在沙发上躺着🛋',
    '一起去我们上过的小学，中学，大学🏫',
    '给对方准备礼物🎁',
    '一起DIY手工🎨',
    '一起露营，住一次帐篷🏕',
    '一起坐一次船⛵',
    '一起听音乐，听同一首歌🎵',
    '一起跳舞💃',
    '一起和朋友们去吃饭🍽',
    '一起看雪，堆雪人⛄',
    '一起庆祝恋爱纪念日💖',
    '一起吃火锅🍲',
    '一起看烟花🎆',
    '一起修理电器🔧',
    '一起打扑克牌🃏',
    '一起喝醉一次🍻',
    '一起去一次海底世界🐠',
    '一起用情侣手机壳📱',
    '一起种花草🌱',
    '一起坐一次飞机✈️',
    '一起上下班，坐地铁🚇',
    '一起看日出看日落🌅',
    '一起做一次蛋糕甜点🍰',
    '一起在下雨天追剧📺',
    '一起看书，分享自己喜欢的书籍📖',
    '一起坐一次热气球🎈',
    '一起逛超市买好吃的🛒',
    '互穿对方的衣服，拍照留念📸',
    '一起去看一次海，去沙滩🏖',
    '一起为对方刷牙，然后亲亲😘',
    '一起拍视频记录生活📹',
    '一起坐一次摩天轮🎡',
    '一起去爬山⛰',
    '一起去旅游✈️',
    '一起熬夜通宵跨年🎇',
    '一起去吃一次全家桶🍗',
    '一起去做次陶艺🏺',
    '一起为对方抹指甲油💅',
    '一起给对方化妆💅',
    '一起研究口红色号💄',
    '一起养一只宠物🐶',
    '一起去蹦极🪂',
    '一起去一次鬼屋👻',
    '一起给对方写信，然后读给对方听💌',
    '一起打扫卫生🧹',
    '一起过生日🎂',
    '一起过次烛光晚餐🍷',
    '一起在厨房做次饭🍳',
    '一起唱次歌并且录下来🎤',
    '一起去游泳🏊',
    '一起去一趟迪士尼游乐园🎡',
    '一起穿情侣装逛街🧡',
    '一起去电影院看一场电影🎬',
  ];

  /* ---------- 基础工具 ---------- */
  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function docKeyOf(key) {
    for (var name in KEYS) {
      if (KEYS[name] === key) return name;
    }
    return null;
  }

  function writeJSON(key, value, opts) {
    localStorage.setItem(key, JSON.stringify(value));
    var docKey = docKeyOf(key);
    if (docKey && window.LoveCloud && !(opts && opts.fromSync)) {
      window.LoveCloud.schedulePush(docKey, value);
    }
  }

  /* 云端拉取写入本机：不触发再次推送，也不标记为本地修改 */
  function applyRemote(docKey, value) {
    var key = KEYS[docKey];
    if (!key) return;
    writeJSON(key, value, { fromSync: true });
  }

  /* 媒体是否仍被其它版块引用（保证各版块数据互不相通，删除互不影响） */
  function isMediaReferencedByOthers(mediaId) {
    if (!mediaId) return false;
    var id = String(mediaId);
    var articles = readJSON(KEYS.articles, []);
    if (Array.isArray(articles)) {
      for (var i = 0; i < articles.length; i++) {
        var a = articles[i];
        if (!a) continue;
        if (Array.isArray(a.media)) {
          for (var j = 0; j < a.media.length; j++) {
            if (a.media[j] && String(a.media[j].mediaId) === id) return true;
          }
        }
      }
    }
    var mapItems = readJSON(KEYS.mapItems, []);
    if (Array.isArray(mapItems)) {
      for (var k = 0; k < mapItems.length; k++) {
        var m = mapItems[k];
        if (!m) continue;
        if (String(m.mediaId) === id || String(m.thumbId) === id) return true;
      }
    }
    var list = readJSON(KEYS.list, []);
    if (Array.isArray(list)) {
      for (var n = 0; n < list.length; n++) {
        if (list[n] && String(list[n].mediaId) === id) return true;
      }
    }
    return false;
  }

  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function todayStr() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ---------- 恋爱日期计算（起点 2026-03-08，相恋第 1 天） ---------- */
  var LOVE_START = new Date(2026, 2, 8);

  function parseDateStr(str) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(str || '').trim());
    if (!m) return null;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return isNaN(d.getTime()) ? null : d;
  }

  function dayNumber(value) {
    var d = value instanceof Date ? value : parseDateStr(value) || new Date();
    var cur = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var start = new Date(LOVE_START.getFullYear(), LOVE_START.getMonth(), LOVE_START.getDate());
    return Math.floor(Math.round((cur - start) / 86400000)) + 1;
  }

  /* ---------- 点点滴滴数据归一化（兼容旧版 HTML 正文） ---------- */
  function normalizeMoment(raw) {
    var a = raw && typeof raw === 'object' ? raw : {};
    var out = {
      id: a.id || uid('a'),
      title: a.title || '无题',
      author: a.author || 'Dean',
      category: a.category || '日常',
      date: /^\d{4}-\d{2}-\d{2}$/.test(a.date || '') ? a.date : todayStr(),
      text: '',
      media: [],
      createdAt: typeof a.createdAt === 'number' ? a.createdAt : 0,
    };
    if (Array.isArray(a.media)) {
      a.media.forEach(function (m) {
        if (!m || !m.mediaId) return;
        out.media.push({ mediaId: String(m.mediaId), kind: m.kind === 'video' ? 'video' : 'image' });
      });
    }
    if (typeof a.text === 'string') out.text = a.text;
    if (!out.text && !out.media.length && typeof a.content === 'string' && a.content) {
      var html = a.content;
      var re = /<(img|video)\b[^>]*\bsrc=["']media:\/\/([A-Za-z0-9_-]+)["'][^>]*>/gi;
      var m;
      while ((m = re.exec(html))) {
        var mid = m[2];
        var kind = m[1].toLowerCase() === 'video' ? 'video' : 'image';
        var exists = out.media.some(function (x) {
          return x.mediaId === mid;
        });
        if (!exists) out.media.push({ mediaId: mid, kind: kind });
      }
      var plain = html
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|h[1-6]|li|quote|center)>/gi, '\n')
        .replace(/<hr\s*\/?>/gi, '\n')
        .replace(/<(img|video)\b[^>]*>/gi, '')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&');
      out.text = plain
        .split('\n')
        .map(function (line) {
          return line.replace(/[ \t]+/g, ' ').trim();
        })
        .filter(function (line) {
          return line;
        })
        .join('\n');
    }
    return out;
  }

  /* ---------- IndexedDB 媒体库 ---------- */
  var dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
    return dbPromise;
  }

  async function uploadToCloud(blob) {
    var lastErr = null;
    for (var attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await window.LoveCloud.uploadMedia(blob, blob.type);
      } catch (e) {
        lastErr = e;
        if (attempt < 2) {
          await new Promise(function (resolve) {
            setTimeout(resolve, 500 * (attempt + 1));
          });
        }
      }
    }
    throw lastErr || new Error('upload failed');
  }

  async function saveMedia(blob) {
    var id = uid('m');
    if (window.LoveCloud && window.LoveCloud.getSession()) {
      try {
        var uploaded = await uploadToCloud(blob);
        id = uploaded.mediaId;
      } catch (e) {
        toast('云端上传失败，已先保存在本机，稍后重新添加即可同步');
      }
    }
    var db = await openDB();
    await new Promise(function (resolve, reject) {
      var tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, id);
      tx.oncomplete = function () {
        resolve();
      };
      tx.onerror = function () {
        reject(tx.error);
      };
    });
    return id;
  }

  async function getMediaBlob(id) {
    if (!id) return null;
    var db = await openDB();
    return await new Promise(function (resolve, reject) {
      var tx = db.transaction(STORE_NAME, 'readonly');
      var req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = function () {
        resolve(req.result || null);
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
  }

  async function deleteMedia(id) {
    if (!id) return;
    /* 本版块删除时，若其它版块仍引用同一媒体，则保留媒体文件，避免互相影响 */
    if (isMediaReferencedByOthers(id)) return;
    if (urlCache.has(id)) {
      URL.revokeObjectURL(urlCache.get(id));
      urlCache.delete(id);
    }
    if (window.LoveCloud && window.LoveCloud.enabled && window.LoveCloud.deleteMedia) {
      await window.LoveCloud.deleteMedia(id);
    }
    try {
      var db = await openDB();
      await new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = function () {
          resolve();
        };
        tx.onerror = function () {
          reject(tx.error);
        };
      });
    } catch (e) {
      /* 媒体清理失败不阻塞数据删除 */
    }
  }

  var urlCache = new Map();
  var urlPending = new Map();

  async function getMediaUrl(id) {
    if (!id) return '';
    var str = String(id);
    if (/^(https?:\/\/|data:)/.test(str)) return str;
    /* 腾讯云 COS：优先返回短时签名链接，按需从云端取文件 */
    if (window.LoveCloud && window.LoveCloud.enabled) {
      try {
        var cosUrl = await window.LoveCloud.getMediaUrl(str);
        if (cosUrl) return cosUrl;
      } catch (e) {}
    }
    if (urlCache.has(str)) return urlCache.get(str);
    if (urlPending.has(id)) return urlPending.get(id);
    var pending = (async function () {
      try {
        var blob = await getMediaBlob(id);
        if (!blob) return '';
        var url = URL.createObjectURL(blob);
        urlCache.set(id, url);
        return url;
      } catch (e) {
        return '';
      }
    })();
    urlPending.set(id, pending);
    var result = await pending;
    urlPending.delete(id);
    return result;
  }

  function kindFromType(type) {
    if (!type) return '';
    if (type.indexOf('video/') === 0) return 'video';
    if (type.indexOf('image/') === 0) return 'image';
    return '';
  }

  async function hydrateMedia(root) {
    var scope = root || document;
    var nodes = Array.prototype.slice.call(scope.querySelectorAll('[data-media]'));
    await Promise.all(
      nodes.map(async function (node) {
        var id = node.getAttribute('data-media');
        if (!id || node.getAttribute('data-hydrated') === '1') return;
        /* 云端签名链接加载失败时（例如上传中断仅存本机），回退到本机 IndexedDB 里的文件 */
        if (!node.getAttribute('data-local-fallback')) {
          node.addEventListener('error', function () {
            if (node.getAttribute('data-local-fallback') === '1') return;
            node.setAttribute('data-local-fallback', '1');
            getMediaBlob(id).then(function (blob) {
              if (!blob) return;
              node.src = URL.createObjectURL(blob);
              node.setAttribute('data-hydrated', '1');
            });
          });
        }
        var url = await getMediaUrl(id);
        if (url) {
          node.src = url;
          node.setAttribute('data-hydrated', '1');
        }
      }),
    );
  }

  async function resolveContent(html) {
    var source = String(html || '');
    var ids = [];
    var re = /media:\/\/([A-Za-z0-9_-]+)/g;
    var m;
    while ((m = re.exec(source))) {
      if (ids.indexOf(m[1]) === -1) ids.push(m[1]);
    }
    var map = {};
    await Promise.all(
      ids.map(async function (id) {
        map[id] = await getMediaUrl(id);
      }),
    );
    return source.replace(re, function (all, id) {
      return map[id] || '';
    });
  }

  /* ---------- 数据访问 ---------- */
  var articles = {
    list: function () {
      var v = readJSON(KEYS.articles, []);
      return Array.isArray(v)
        ? v.map(function (item) {
            return normalizeMoment(item);
          })
        : [];
    },
    save: function (list) {
      writeJSON(KEYS.articles, list);
    },
  };

  var photos = {
    list: function () {
      var v = readJSON(KEYS.photos, []);
      return Array.isArray(v) ? v : [];
    },
    save: function (list) {
      writeJSON(KEYS.photos, list);
    },
  };

  var mapItems = {
    list: function () {
      var v = readJSON(KEYS.mapItems, []);
      return Array.isArray(v) ? v : [];
    },
    save: function (list) {
      writeJSON(KEYS.mapItems, list);
    },
  };

  var loveList = {
    list: function () {
      var raw = localStorage.getItem(KEYS.list);
      if (raw === null) {
        var seeded = SEED_LIST.map(function (text, index) {
          return {
            id: 'seed_' + index,
            text: text,
            done: false,
            mediaId: null,
            mediaKind: null,
            createdAt: index,
          };
        });
        /* 默认清单只作为本机占位，静默写入：不标脏、不推送，避免新手机把云端清单覆盖回默认值 */
        writeJSON(KEYS.list, seeded, { fromSync: true });
        return seeded;
      }
      try {
        var v = JSON.parse(raw);
        return Array.isArray(v) ? v : [];
      } catch (e) {
        return [];
      }
    },
    save: function (list) {
      writeJSON(KEYS.list, list);
    },
  };

  /* ---------- Toast ---------- */
  var toastTimer = null;

  function toast(message) {
    var el = document.querySelector('.love-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'love-toast';
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.style.display = 'block';
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = 'toast-in .25s ease';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.style.display = 'none';
    }, 2600);
  }

  function logout() {
    localStorage.removeItem(AUTH_KEY);
    window.location.href = '../index.html#/devices';
  }

  /* ---------- 滚动时加深顶部文字颜色 ---------- */
  function syncHeader() {
    if (!document.body) return;
    document.body.classList.toggle('is-scrolled', window.scrollY > 500);
  }
  window.addEventListener('scroll', syncHeader, { passive: true });
  document.addEventListener('DOMContentLoaded', syncHeader);

  window.LoveStore = {
    auth: auth,
    KEYS: KEYS,
    readJSON: readJSON,
    writeJSON: writeJSON,
    applyRemote: applyRemote,
    uid: uid,
    todayStr: todayStr,
    escapeHtml: escapeHtml,
    LOVE_START: LOVE_START,
    parseDateStr: parseDateStr,
    dayNumber: dayNumber,
    normalizeMoment: normalizeMoment,
    articles: articles,
    photos: photos,
    mapItems: mapItems,
    loveList: loveList,
    saveMedia: saveMedia,
    getMediaUrl: getMediaUrl,
    deleteMedia: deleteMedia,
    hydrateMedia: hydrateMedia,
    resolveContent: resolveContent,
    kindFromType: kindFromType,
    toast: toast,
    logout: logout,
  };
})();
