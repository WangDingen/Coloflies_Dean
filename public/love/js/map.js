/* 情侣空间 · 地图相册（高德地图 JS API 2.0 + 本地媒体库） */
(function () {
  'use strict';

  var S = window.LoveStore;
  if (!S) return;

  var CFG = window.LOVE_MAP_CONFIG || {};
  var OWNER_LABEL = { coloflies: 'Coloflies', dean: 'Dean', both: '共同' };
  var TIERS = ['province', 'city', 'spot', 'cluster', 'photo'];
  var MAX_MARKERS = 120;
  var PI = Math.PI;
  var A = 6378245.0;
  var EE = 0.00669342162296594323;

  var el = {};
  var draftSeq = 0;
  var state = {
    items: S.mapItems.list(),
    owner: 'all',
    map: null,
    AMap: null,
    markers: [],
    ready: false,
    keyReady: hasKey(),
    renderSeq: 0,
    renderTimer: null,
    drafts: [],
    pickDraftKey: null,
    fallbackShown: false,
    cardItems: [],
    cardIndex: 0,
    editingItemId: null,
  };

  /* ---------- 工具 ---------- */

  function hasKey() {
    var k = String(CFG.amapKey || '').trim();
    return k.length > 8 && k.indexOf('请到') === -1 && k.indexOf('占位符') === -1;
  }

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function fmtDate(d) {
    return (
      d.getFullYear() +
      '-' +
      pad(d.getMonth() + 1) +
      '-' +
      pad(d.getDate()) +
      ' ' +
      pad(d.getHours()) +
      ':' +
      pad(d.getMinutes())
    );
  }

  function defaultOwner() {
    var u = String((S.auth && S.auth.username) || '').toLowerCase();
    return u === 'dean' ? 'dean' : 'coloflies';
  }

  function esc(v) {
    return S.escapeHtml(v);
  }

  function isNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  /* WGS-84 → GCJ-02（高德底图使用 GCJ-02） */
  function outOfChina(lng, lat) {
    return !(lng > 72.004 && lng < 137.8347 && lat > 0.8293 && lat < 55.8271);
  }
  function transformLat(x, y) {
    var ret = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
    ret += ((20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2) / 3;
    ret += ((20 * Math.sin(y * PI) + 40 * Math.sin((y / 3) * PI)) * 2) / 3;
    ret += ((160 * Math.sin((y / 12) * PI) + 320 * Math.sin((y * PI) / 30)) * 2) / 3;
    return ret;
  }
  function transformLng(x, y) {
    var ret = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
    ret += ((20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2) / 3;
    ret += ((20 * Math.sin(x * PI) + 40 * Math.sin((x / 3) * PI)) * 2) / 3;
    ret += ((150 * Math.sin((x / 12) * PI) + 300 * Math.sin((x / 30) * PI)) * 2) / 3;
    return ret;
  }
  function wgs84ToGcj02(lng, lat) {
    if (outOfChina(lng, lat)) return { lng: lng, lat: lat };
    var dLat = transformLat(lng - 105, lat - 35);
    var dLng = transformLng(lng - 105, lat - 35);
    var radLat = (lat / 180) * PI;
    var magic = Math.sin(radLat);
    magic = 1 - EE * magic * magic;
    var sqrtMagic = Math.sqrt(magic);
    dLat = (dLat * 180) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI);
    dLng = (dLng * 180) / ((A / sqrtMagic) * Math.cos(radLat) * PI);
    return { lng: lng + dLng, lat: lat + dLat };
  }

  async function parseExif(file) {
    var out = { lat: null, lng: null, takenAt: '' };
    try {
      if (!window.exifr) return out;
      var meta = await window.exifr.parse(file, { gps: true, tiff: true, ifd0: true, exif: true });
      if (!meta) return out;
      if (typeof meta.latitude === 'number' && typeof meta.longitude === 'number') {
        var gcj = wgs84ToGcj02(meta.longitude, meta.latitude);
        out.lng = gcj.lng;
        out.lat = gcj.lat;
      }
      var dt = meta.DateTimeOriginal || meta.CreateDate || meta.ModifyDate;
      if (dt instanceof Date && !isNaN(dt.getTime())) out.takenAt = fmtDate(dt);
      else if (typeof dt === 'string') out.takenAt = dt.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3').slice(0, 16);
    } catch (e) {
      /* 无 EXIF 时保持空值 */
    }
    return out;
  }

  function loadImage(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        resolve(img);
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  async function makeThumb(file) {
    var url = URL.createObjectURL(file);
    try {
      var img = await loadImage(url);
      var max = 640;
      var scale = Math.min(1, max / Math.max(img.width || 1, img.height || 1));
      var w = Math.max(1, Math.round(img.width * scale));
      var h = Math.max(1, Math.round(img.height * scale));
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      var blob = await new Promise(function (resolve) {
        canvas.toBlob(resolve, 'image/webp', 0.82);
      });
      if (!blob) {
        blob = await new Promise(function (resolve) {
          canvas.toBlob(resolve, 'image/jpeg', 0.82);
        });
      }
      return blob || null;
    } catch (e) {
      return null;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /* ---------- 高德地图初始化 ---------- */

  function loadAMap() {
    if (state.AMap) return Promise.resolve(state.AMap);
    return new Promise(function (resolve, reject) {
      if (CFG.securityJsCode && String(CFG.securityJsCode).indexOf('请到') === -1) {
        window._AMapSecurityConfig = { securityJsCode: String(CFG.securityJsCode) };
      }
      var script = document.createElement('script');
      script.src =
        'https://webapi.amap.com/maps?v=2.0&key=' +
        encodeURIComponent(String(CFG.amapKey)) +
        '&plugin=AMap.Geocoder,AMap.PlaceSearch,AMap.AutoComplete';
      script.async = true;
      script.onload = function () {
        if (window.AMap) resolve(window.AMap);
        else reject(new Error('地图脚本未就绪'));
      };
      script.onerror = function () {
        reject(new Error('地图脚本加载失败，请检查网络或 Key'));
      };
      document.head.appendChild(script);
    });
  }

  function showKeyNotice(extra) {
    el.keyNotice.hidden = false;
    if (extra) {
      var note = el.keyNotice.querySelector('.map-key-notice__error');
      if (!note) {
        note = document.createElement('p');
        note.className = 'map-key-notice__error';
        el.keyNotice.appendChild(note);
      }
      note.textContent = extra;
    }
  }

  function initMap() {
    if (!state.keyReady) {
      showKeyNotice();
      return;
    }
    loadAMap()
      .then(function (AMap) {
        state.AMap = AMap;
        var center = Array.isArray(CFG.defaultCenter) ? CFG.defaultCenter : [104.1979, 35.8617];
        state.map = new AMap.Map('mapCanvas', {
          zoom: CFG.defaultZoom || 4,
          center: new AMap.LngLat(Number(center[0]) || 104.1979, Number(center[1]) || 35.8617),
          viewMode: '2D',
          resizeEnable: true,
        });
        state.map.on('moveend', scheduleRender);
        state.map.on('zoomend', scheduleRender);
        state.map.on('click', onMapClick);
        state.ready = true;
        el.keyNotice.hidden = true;
        render();
      })
      .catch(function (err) {
        showKeyNotice('地图加载失败：' + (err && err.message ? err.message : err));
      });
  }

  function scheduleRender() {
    clearTimeout(state.renderTimer);
    state.renderTimer = setTimeout(render, 120);
  }

  /* ---------- 聚合与渲染 ---------- */

  function visibleItems() {
    return state.items.filter(function (it) {
      if (state.owner !== 'all' && it.owner !== state.owner) return false;
      return isNum(it.lat) && isNum(it.lng);
    });
  }

  function tierOf(zoom) {
    if (zoom <= 5) return 'province';
    if (zoom <= 8) return 'city';
    if (zoom <= 11) return 'spot';
    if (zoom <= 14) return 'cluster';
    return 'photo';
  }

  function groupKey(it, tier) {
    if (tier === 'province') return 'P|' + (it.province || '未填写');
    if (tier === 'city') return 'C|' + (it.province || '') + '|' + (it.city || '未填写');
    if (tier === 'spot') return 'S|' + (it.city || '') + '|' + (it.spot || '未填写');
    if (tier === 'cluster') return 'G|' + Math.round(it.lat / 0.02) + '|' + Math.round(it.lng / 0.02);
    return 'I|' + it.id;
  }

  function mixOwner(items) {
    var set = {};
    items.forEach(function (it) {
      set[it.owner || 'coloflies'] = 1;
    });
    var keys = Object.keys(set);
    if (keys.length > 1 || set.both) return 'both';
    return keys[0] || 'coloflies';
  }

  function pickLabel(g, tier) {
    var first = g.items[0] || {};
    if (tier === 'province') return first.province || '未填写';
    if (tier === 'city') return first.city || first.province || '未填写';
    if (tier === 'spot') return first.spot || first.city || '未填写';
    if (tier === 'cluster') return first.spot || first.city || '旅途';
    return '';
  }

  function groupItems(list, tier) {
    var map = {};
    list.forEach(function (it) {
      var k = groupKey(it, tier);
      if (!map[k]) map[k] = { key: k, items: [], latSum: 0, lngSum: 0 };
      map[k].items.push(it);
      map[k].latSum += it.lat;
      map[k].lngSum += it.lng;
    });
    return Object.keys(map).map(function (k) {
      var g = map[k];
      g.lat = g.latSum / g.items.length;
      g.lng = g.lngSum / g.items.length;
      g.items.sort(function (a, b) {
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
      g.owner = mixOwner(g.items);
      g.label = pickLabel(g, tier);
      return g;
    });
  }

  function inBounds(it, bounds) {
    if (!bounds || !bounds.getSouthWest || !bounds.getNorthEast) return true;
    var sw = bounds.getSouthWest();
    var ne = bounds.getNorthEast();
    return it.lat >= sw.lat && it.lat <= ne.lat && it.lng >= sw.lng && it.lng <= ne.lng;
  }

  function clusterHtml(g, tier, thumbUrl) {
    return (
      '<div class="map-cluster map-cluster--' +
      esc(g.owner) +
      ' map-cluster--' +
      esc(tier) +
      '">' +
      (thumbUrl ? '<span class="map-cluster__thumb" style="background-image:url(' + thumbUrl + ')"></span>' : '<span class="map-cluster__thumb"></span>') +
      '<span class="map-cluster__label">' +
      esc(g.label) +
      '</span>' +
      '<span class="map-cluster__count">' +
      g.items.length +
      '</span>' +
      '</div>'
    );
  }

  function photoHtml(item, thumbUrl) {
    return (
      '<div class="map-photo map-photo--' +
      esc(item.owner || 'coloflies') +
      '">' +
      (thumbUrl ? '<img src="' + thumbUrl + '" alt="">' : '') +
      '<span class="map-photo__tag">' +
      esc(OWNER_LABEL[item.owner] || 'Coloflies') +
      '</span>' +
      '</div>'
    );
  }

  async function render() {
    var seq = ++state.renderSeq;
    updateStats();
    updateFallback();
    var list = visibleItems();
    el.empty.hidden = list.length > 0 || !state.keyReady;
    if (!state.ready || !state.map) return;

    state.markers.forEach(function (m) {
      try {
        m.setMap(null);
      } catch (e) {
        /* 忽略销毁异常 */
      }
    });
    state.markers = [];

    var zoom = state.map.getZoom();
    var inView = list.filter(function (it) {
      return inBounds(it, state.map.getBounds());
    });
    var tier = tierOf(zoom);
    var idx = TIERS.indexOf(tier);
    var groups = groupItems(inView, tier);
    while (groups.length > MAX_MARKERS && idx > 0) {
      idx -= 1;
      groups = groupItems(inView, TIERS[idx]);
    }
    var finalTier = TIERS[idx];

    var urls = await Promise.all(
      groups.map(function (g) {
        var rep = g.items[0];
        return S.getMediaUrl(rep && rep.thumbId ? rep.thumbId : rep && rep.mediaId);
      }),
    );
    if (seq !== state.renderSeq) return;

    var AMap = state.AMap;
    groups.forEach(function (g, i) {
      var isSingle = g.items.length === 1 && finalTier === 'photo';
      var marker = new AMap.Marker({
        position: new AMap.LngLat(g.lng, g.lat),
        content: isSingle ? photoHtml(g.items[0], urls[i]) : clusterHtml(g, finalTier, urls[i]),
        anchor: 'bottom-center',
        offset: new AMap.Pixel(0, 4),
      });
      marker.on('click', function () {
        onMarkerClick(g, finalTier);
      });
      marker.setMap(state.map);
      state.markers.push(marker);
    });
  }

  function samePlace(g) {
    if (g.items.length < 2) return true;
    var first = g.items[0];
    return g.items.every(function (it) {
      return Math.abs(it.lat - first.lat) < 0.002 && Math.abs(it.lng - first.lng) < 0.002;
    });
  }

  function onMarkerClick(g, tier) {
    state.lastMarkerAt = Date.now();
    if (g.items.length > 1 && tier !== 'photo' && !samePlace(g)) {
      state.map.setZoomAndCenter(
        Math.min(17, state.map.getZoom() + 3),
        new state.AMap.LngLat(g.lng, g.lat),
      );
      return;
    }
    openCard(g.items, 0);
  }

  function updateStats() {
    var all = state.items;
    var cities = {};
    all.forEach(function (it) {
      if (it.city || it.province) cities[(it.province || '') + '|' + (it.city || '')] = 1;
    });
    el.statCities.textContent = Object.keys(cities).length;
    el.statPhotos.textContent = all.length;
    el.statDays.textContent = S.dayNumber();
  }

  function placeText(it) {
    return [it.province, it.city, it.spot].filter(Boolean).join(' · ') || '未命名地点';
  }

  function updateFallback() {
    var list = visibleItems();
    if (!list.length) {
      el.fallback.innerHTML = '<div class="map-fallback__empty">还没有上传照片，点右下角「＋」开始吧。</div>';
      return;
    }
    el.fallback.innerHTML = list
      .map(function (it) {
        return (
          '<div class="map-fallback__card" data-fallback="' +
          esc(it.id) +
          '">' +
          '<img data-media="' +
          esc(it.thumbId || it.mediaId) +
          '" alt="">' +
          '<div class="map-fallback__body">' +
          '<div class="map-fallback__place">' +
          esc(placeText(it)) +
          '</div>' +
          '<div class="map-fallback__meta">' +
          esc(OWNER_LABEL[it.owner] || '') +
          ' · ' +
          esc(it.takenAt || '') +
          '</div>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');
    S.hydrateMedia(el.fallback);
  }

  /* ---------- 照片卡片 ---------- */

  async function openCard(items, index) {
    state.cardItems = items || [];
    state.cardIndex = index || 0;
    if (el.searchList) el.searchList.hidden = true;
    el.card.hidden = false;
    document.body.classList.add('map-card-open');
    await renderCard();
  }

  function closeCard() {
    el.card.hidden = true;
    el.card.style.transform = '';
    document.body.classList.remove('map-card-open');
    if (el.lightbox && !el.lightbox.hidden) closeLightbox();
    state.cardItems = [];
    state.cardIndex = 0;
  }

  async function renderCard() {
    var item = state.cardItems[state.cardIndex];
    if (!item) {
      closeCard();
      return;
    }
    var src = await S.getMediaUrl(item.mediaId);
    el.cardMedia.innerHTML = src
      ? '<img id="mapCardImg" src="' + src + '" alt="' + esc(placeText(item)) + '">'
      : '';
    el.cardPlace.textContent = placeText(item);
    var day = S.parseDateStr(String(item.takenAt || '').slice(0, 10));
    el.cardMeta.innerHTML =
      '<span class="map-owner-badge map-owner-badge--' +
      esc(item.owner || 'coloflies') +
      '">' +
      esc(OWNER_LABEL[item.owner] || 'Coloflies') +
      '</span>' +
      '<span>' +
      esc(item.takenAt || '未记录时间') +
      '</span>' +
      (day ? '<span>相恋第 ' + S.dayNumber(day) + ' 天</span>' : '');
    el.cardNote.textContent = item.note || '';
    if (state.cardItems.length > 1) {
      var urls = await Promise.all(
        state.cardItems.map(function (x) {
          return S.getMediaUrl(x.thumbId || x.mediaId);
        }),
      );
      el.cardStrip.innerHTML = state.cardItems
        .map(function (x, i) {
          return urls[i] ? '<img src="' + urls[i] + '" data-strip="' + i + '" alt="">' : '';
        })
        .join('');
      el.cardStrip.querySelectorAll('[data-strip]').forEach(function (img) {
        img.className = Number(img.getAttribute('data-strip')) === state.cardIndex ? 'is-active' : '';
      });
    } else {
      el.cardStrip.innerHTML = '';
    }
  }

  function openLightbox() {
    var item = state.cardItems[state.cardIndex];
    if (!item) return;
    S.getMediaUrl(item.mediaId).then(function (url) {
      if (!url) return;
      el.lightboxImg.src = url;
      /* 灯箱里带出这张照片的详细信息：地点、归属、时间、相恋天数、备注 */
      if (el.lightboxPlace) el.lightboxPlace.textContent = placeText(item);
      if (el.lightboxMeta) {
        var day = S.parseDateStr(String(item.takenAt || '').slice(0, 10));
        el.lightboxMeta.innerHTML =
          '<span class="map-owner-badge map-owner-badge--' +
          esc(item.owner || 'coloflies') +
          '">' +
          esc(OWNER_LABEL[item.owner] || 'Coloflies') +
          '</span>' +
          '<span>' +
          esc(item.takenAt || '未记录时间') +
          '</span>' +
          (day ? '<span>相恋第 ' + S.dayNumber(day) + ' 天</span>' : '');
      }
      if (el.lightboxNote) {
        el.lightboxNote.textContent = item.note || '';
        el.lightboxNote.hidden = !item.note;
      }
      el.lightbox.hidden = false;
      document.body.classList.add('m-modal-open');
    });
  }

  function closeLightbox() {
    el.lightbox.hidden = true;
    el.lightboxImg.removeAttribute('src');
    document.body.classList.remove('m-modal-open');
  }

  /* ---------- 搜索与逆地理编码 ---------- */

  function reverseGeocode(lat, lng) {
    return new Promise(function (resolve) {
      if (!state.keyReady || !state.AMap) return resolve(null);
      state.AMap.plugin(['AMap.Geocoder'], function () {
        var geo = new state.AMap.Geocoder({ radius: 500, extensions: 'all' });
        geo.getAddress([lng, lat], function (status, result) {
          if (status === 'complete' && result && result.regeocode) resolve(result.regeocode);
          else resolve(null);
        });
      });
    });
  }

  function applyRegeocode(draft, re) {
    if (!re) return;
    var ac = re.addressComponent || {};
    var city = ac.city;
    if (Array.isArray(city)) city = city[0];
    if (!city) city = ac.district || ac.province || '';
    draft.province = ac.province || '';
    draft.city = city;
    var poi = re.pois && re.pois[0] && re.pois[0].name;
    draft.spot = poi || ac.township || ac.street || '';
    draft.geoAuto = true;
  }

  function autoComplete(keyword) {
    return new Promise(function (resolve) {
      state.AMap.plugin(['AMap.AutoComplete'], function () {
        var ac = new state.AMap.AutoComplete();
        ac.search(keyword, function (status, result) {
          if (status === 'complete' && result && result.poiList && result.poiList.pois) {
            resolve(result.poiList.pois);
          } else resolve([]);
        });
      });
    });
  }

  function showSearchList(pois) {
    el.searchList.innerHTML = pois
      .map(function (poi, i) {
        return (
          '<button type="button" data-poi="' +
          i +
          '">' +
          esc(poi.name) +
          '<small>' +
          esc([poi.province, poi.city, poi.district].filter(Boolean).join(' · ')) +
          '</small></button>'
        );
      })
      .join('');
    /* 搜索结果紧贴悬浮面板下方，面板高度随屏幕/字号变化也不重叠 */
    var overlay = document.getElementById('mapOverlay');
    if (overlay && el.searchList) {
      var rect = overlay.getBoundingClientRect();
      el.searchList.style.top = Math.round(rect.bottom + 6) + 'px';
      el.searchList.style.left = Math.round(rect.left) + 'px';
      el.searchList.style.width = Math.round(rect.width) + 'px';
      el.searchList.style.right = 'auto';
      el.searchList.style.maxHeight = Math.max(160, Math.min(340, window.innerHeight - rect.bottom - 24)) + 'px';
    }
    el.searchList.hidden = false;
    el.searchList.querySelectorAll('[data-poi]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var poi = pois[Number(btn.getAttribute('data-poi'))];
        if (!poi || !poi.location) return;
        state.map.setZoomAndCenter(13, new state.AMap.LngLat(poi.location.lng, poi.location.lat));
        el.searchList.hidden = true;
      });
    });
  }

  async function doSearch() {
    var q = el.searchInput.value.trim();
    if (!q) return;
    if (state.keyReady && state.AMap) {
      var pois = await autoComplete(q);
      if (pois.length) {
        showSearchList(pois.slice(0, 8));
        var first = pois[0];
        if (first.location) {
          state.map.setZoomAndCenter(12, new state.AMap.LngLat(first.location.lng, first.location.lat));
        }
      } else {
        S.toast('没有找到这个地点');
      }
      return;
    }
    var hits = state.items.filter(function (it) {
      return (placeText(it) + ' ' + (it.note || '')).indexOf(q) !== -1;
    });
    if (hits.length) {
      state.fallbackShown = true;
      el.fallback.hidden = false;
      openCard([hits[0]], 0);
    } else {
      S.toast('我们的相册里还没有这个地方');
    }
  }

  /* ---------- 上传弹窗 ---------- */

  function openUpload() {
    state.drafts = [];
    renderDrafts();
    el.uploadModal.hidden = false;
    document.body.classList.add('m-modal-open');
  }

  function closeUpload() {
    state.drafts.forEach(function (d) {
      if (d.thumbUrl) URL.revokeObjectURL(d.thumbUrl);
    });
    state.drafts = [];
    state.pickDraftKey = null;
    el.pickBanner.hidden = true;
    el.uploadModal.hidden = true;
    document.body.classList.remove('m-modal-open');
  }

  function findDraft(key) {
    for (var i = 0; i < state.drafts.length; i++) {
      if (state.drafts[i].key === key) return state.drafts[i];
    }
    return null;
  }

  async function onFilesSelected(fileList) {
    var files = Array.prototype.slice.call(fileList || []).filter(function (f) {
      return /^image\//.test(f.type || '');
    });
    if (!files.length) return;
    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      var ex = await parseExif(file);
      var thumbBlob = await makeThumb(file);
      var draft = {
        key: 'd_' + ++draftSeq,
        file: file,
        thumbBlob: thumbBlob,
        thumbUrl: URL.createObjectURL(thumbBlob || file),
        lat: ex.lat,
        lng: ex.lng,
        hasGps: ex.lat !== null,
        takenAt: ex.takenAt || '',
        province: '',
        city: '',
        spot: '',
        owner: defaultOwner(),
        note: '',
        geoAuto: false,
      };
      if (draft.hasGps) {
        applyRegeocode(draft, await reverseGeocode(draft.lat, draft.lng));
      }
      state.drafts.push(draft);
      renderDrafts();
    }
    el.fileInput.value = '';
  }

  function draftHtml(d) {
    var badge = d.hasGps
      ? '<span class="map-badge map-badge--ok">GPS 已读取</span>'
      : '<span class="map-badge map-badge--warn">需手动选点</span>';
    return (
      '<div class="map-draft" data-draft="' +
      esc(d.key) +
      '">' +
      '<img class="map-draft__thumb" src="' +
      d.thumbUrl +
      '" alt="">' +
      '<div>' +
      '<div class="map-draft__head">' +
      '<span class="map-draft__name" title="' +
      esc(d.file.name) +
      '">' +
      esc(d.file.name) +
      '</span>' +
      badge +
      '<button class="map-draft__remove" type="button" data-remove="' +
      esc(d.key) +
      '">移除</button>' +
      '</div>' +
      '<div class="map-draft__grid">' +
      '<label><span>省份</span><input type="text" data-field="province" value="' +
      esc(d.province) +
      '" placeholder="浙江省"></label>' +
      '<label><span>城市</span><input type="text" data-field="city" value="' +
      esc(d.city) +
      '" placeholder="杭州市"></label>' +
      '<label><span>景点 / 地点</span><input type="text" data-field="spot" value="' +
      esc(d.spot) +
      '" placeholder="西湖"></label>' +
      '<label><span>拍摄时间</span><input type="text" data-field="takenAt" value="' +
      esc(d.takenAt) +
      '" placeholder="2026-04-05 15:20"></label>' +
      '<label><span>纬度（GCJ-02）</span><input type="number" step="0.000001" data-field="lat" value="' +
      (isNum(d.lat) ? d.lat : '') +
      '" placeholder="30.2591"></label>' +
      '<label><span>经度（GCJ-02）</span><input type="number" step="0.000001" data-field="lng" value="' +
      (isNum(d.lng) ? d.lng : '') +
      '" placeholder="120.1489"></label>' +
      '<label><span>人物</span><select data-field="owner">' +
      ['coloflies', 'dean', 'both']
        .map(function (o) {
          return (
            '<option value="' + o + '"' + (d.owner === o ? ' selected' : '') + '>' + OWNER_LABEL[o] + '</option>'
          );
        })
        .join('') +
      '</select></label>' +
      '<label><span>位置</span><button class="map-draft__pick" type="button" data-pick="' +
      esc(d.key) +
      '">在地图上选点</button></label>' +
      '<label class="map-draft__full"><span>备注</span><textarea rows="2" data-field="note" placeholder="这一天的小记…">' +
      esc(d.note) +
      '</textarea></label>' +
      '</div>' +
      '</div>' +
      '</div>'
    );
  }

  function renderDrafts() {
    el.draftList.innerHTML = state.drafts.map(draftHtml).join('');
    el.draftCount.textContent = state.drafts.length
      ? '已选择 ' + state.drafts.length + ' 张照片'
      : '尚未选择照片';
  }

  function beginPick(key) {
    var d = findDraft(key);
    if (!d) return;
    if (!state.keyReady || !state.ready) {
      S.toast('请先配置高德地图 Key 后再选点，也可以直接填写经纬度');
      return;
    }
    state.pickDraftKey = key;
    el.uploadModal.hidden = true;
    el.pickBanner.hidden = false;
    document.body.classList.remove('m-modal-open');
  }

  function cancelPick() {
    state.pickDraftKey = null;
    el.pickBanner.hidden = true;
    document.body.classList.add('m-modal-open');
  }

  function onMapClick(e) {
    if (!state.pickDraftKey || !e || !e.lnglat) {
      /* 手机端：点击地图空白处收起照片抽屉（刚点过标记的短时间内不处理） */
      if (!state.pickDraftKey && !el.card.hidden && Date.now() - (state.lastMarkerAt || 0) > 300) {
        closeCard();
      }
      return;
    }
    var d = findDraft(state.pickDraftKey);
    if (!d) return;
    d.lat = e.lnglat.lat;
    d.lng = e.lnglat.lng;
    d.hasGps = true;
    reverseGeocode(d.lat, d.lng).then(function (re) {
      if (re && !d.geoAuto) applyRegeocode(d, re);
      state.pickDraftKey = null;
      el.pickBanner.hidden = true;
      el.uploadModal.hidden = false;
      document.body.classList.add('m-modal-open');
      renderDrafts();
      S.toast('位置已选好');
    });
  }

  async function saveDrafts() {
    if (!state.drafts.length) {
      S.toast('请先选择照片');
      return;
    }
    for (var i = 0; i < state.drafts.length; i++) {
      var d = state.drafts[i];
      if (!isNum(d.lat) || !isNum(d.lng)) {
        S.toast('第 ' + (i + 1) + ' 张照片还没有位置，请选点或填写经纬度');
        return;
      }
    }
    el.saveBtn.disabled = true;
    el.saveBtn.textContent = '保存中…';
    var added = [];
    try {
      for (var j = 0; j < state.drafts.length; j++) {
        var draft = state.drafts[j];
        var mediaId = await S.saveMedia(draft.file);
        var thumbId = draft.thumbBlob ? await S.saveMedia(draft.thumbBlob) : mediaId;
        var item = {
          id: S.uid('mp'),
          mediaId: mediaId,
          thumbId: thumbId,
          lat: draft.lat,
          lng: draft.lng,
          province: draft.province || '',
          city: draft.city || '',
          spot: draft.spot || '',
          takenAt: draft.takenAt || '',
          owner: draft.owner || defaultOwner(),
          note: draft.note || '',
          createdAt: Date.now() + j,
        };
        state.items.unshift(item);
        added.push(item);
      }
      S.mapItems.save(state.items);
      closeUpload();
      if (state.ready && added.length) {
        state.map.setZoomAndCenter(11, new state.AMap.LngLat(added[0].lng, added[0].lat));
      }
      S.toast('已保存 ' + added.length + ' 张照片到地图');
      render();
    } catch (err) {
      S.toast('保存失败：' + (err && err.message ? err.message : err));
    } finally {
      el.saveBtn.disabled = false;
      el.saveBtn.textContent = '保存到地图';
    }
  }

  /* ---------- 编辑与删除 ---------- */

  function openInfoModal() {
    var item = state.cardItems[state.cardIndex];
    if (!item) return;
    state.editingItemId = item.id;
    el.infoProvince.value = item.province || '';
    el.infoCity.value = item.city || '';
    el.infoSpot.value = item.spot || '';
    el.infoDate.value = item.takenAt || '';
    el.infoOwner.value = item.owner || 'coloflies';
    el.infoNote.value = item.note || '';
    el.infoModal.hidden = false;
    document.body.classList.add('m-modal-open');
  }

  function closeInfoModal() {
    el.infoModal.hidden = true;
    state.editingItemId = null;
    document.body.classList.remove('m-modal-open');
  }

  function saveInfo() {
    var item = state.items.find(function (x) {
      return x.id === state.editingItemId;
    });
    if (!item) return;
    item.province = el.infoProvince.value.trim();
    item.city = el.infoCity.value.trim();
    item.spot = el.infoSpot.value.trim();
    item.takenAt = el.infoDate.value.trim();
    item.owner = el.infoOwner.value;
    item.note = el.infoNote.value.trim();
    S.mapItems.save(state.items);
    closeInfoModal();
    renderCard();
    render();
    S.toast('照片信息已更新');
  }

  function deleteCardItem() {
    var item = state.cardItems[state.cardIndex];
    if (!item || !window.confirm('确定删除这张照片吗？删除后无法恢复。')) return;
    state.items = state.items.filter(function (x) {
      return x.id !== item.id;
    });
    S.mapItems.save(state.items);
    if (item.thumbId && item.thumbId !== item.mediaId) S.deleteMedia(item.thumbId);
    S.deleteMedia(item.mediaId);
    closeCard();
    render();
    S.toast('已删除这张照片');
  }

  /* ---------- 事件绑定 ---------- */

  function bind() {
    el.filters.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-owner]');
      if (!btn) return;
      state.owner = btn.getAttribute('data-owner');
      el.filters.querySelectorAll('.map-chip').forEach(function (c) {
        c.classList.toggle('is-active', c === btn);
      });
      closeCard();
      render();
    });

    el.searchBtn.addEventListener('click', doSearch);
    el.searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') doSearch();
    });
    el.searchInput.addEventListener('input', function () {
      if (!el.searchInput.value.trim()) el.searchList.hidden = true;
    });

    el.addBtn.addEventListener('click', openUpload);
    el.emptyUploadBtn.addEventListener('click', openUpload);
    el.uploadFromNoticeBtn.addEventListener('click', openUpload);
    el.showFallbackBtn.addEventListener('click', function () {
      state.fallbackShown = !state.fallbackShown;
      el.fallback.hidden = !state.fallbackShown;
      el.showFallbackBtn.textContent = state.fallbackShown ? '返回地图提示' : '先查看已上传照片';
    });
    el.cancelPickBtn.addEventListener('click', cancelPick);

    el.fallback.addEventListener('click', function (e) {
      var card = e.target.closest('[data-fallback]');
      if (!card) return;
      var id = card.getAttribute('data-fallback');
      var item = state.items.find(function (x) {
        return x.id === id;
      });
      if (item) openCard([item], 0);
    });

    el.cardClose.addEventListener('click', closeCard);
    el.cardMedia.addEventListener('click', function (e) {
      if (e.target.tagName === 'IMG') openLightbox();
    });
    el.cardStrip.addEventListener('click', function (e) {
      var img = e.target.closest('[data-strip]');
      if (!img) return;
      state.cardIndex = Number(img.getAttribute('data-strip'));
      renderCard();
    });
    el.cardEditBtn.addEventListener('click', openInfoModal);
    el.cardDeleteBtn.addEventListener('click', deleteCardItem);

    el.infoSaveBtn.addEventListener('click', saveInfo);
    document.querySelectorAll('[data-close-info]').forEach(function (n) {
      n.addEventListener('click', closeInfoModal);
    });
    document.querySelectorAll('[data-close-lightbox]').forEach(function (n) {
      n.addEventListener('click', closeLightbox);
    });
    document.querySelectorAll('[data-close-upload]').forEach(function (n) {
      n.addEventListener('click', closeUpload);
    });

    el.fileInput.addEventListener('change', function (e) {
      onFilesSelected(e.target.files);
    });
    el.saveBtn.addEventListener('click', saveDrafts);

    el.draftList.addEventListener('input', function (e) {
      var field = e.target.getAttribute('data-field');
      if (!field) return;
      var wrap = e.target.closest('[data-draft]');
      var d = findDraft(wrap && wrap.getAttribute('data-draft'));
      if (!d) return;
      d[field] = field === 'lat' || field === 'lng' ? (e.target.value === '' ? null : Number(e.target.value)) : e.target.value;
      if (field === 'province' || field === 'city' || field === 'spot') d.geoAuto = false;
      if (field === 'lat' || field === 'lng') d.hasGps = isNum(d.lat) && isNum(d.lng);
    });
    el.draftList.addEventListener('change', function (e) {
      var field = e.target.getAttribute('data-field');
      var wrap = e.target.closest('[data-draft]');
      var d = findDraft(wrap && wrap.getAttribute('data-draft'));
      if (d && field === 'owner') d.owner = e.target.value;
    });
    el.draftList.addEventListener('click', function (e) {
      var rem = e.target.closest('[data-remove]');
      if (rem) {
        var key = rem.getAttribute('data-remove');
        state.drafts = state.drafts.filter(function (d) {
          if (d.key === key && d.thumbUrl) URL.revokeObjectURL(d.thumbUrl);
          return d.key !== key;
        });
        renderDrafts();
        return;
      }
      var pick = e.target.closest('[data-pick]');
      if (pick) beginPick(pick.getAttribute('data-pick'));
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!el.lightbox.hidden) closeLightbox();
      else if (!el.infoModal.hidden) closeInfoModal();
      else if (!el.uploadModal.hidden) closeUpload();
      else if (!el.card.hidden) closeCard();
      else if (state.pickDraftKey) cancelPick();
    });

    window.addEventListener('storage', function (e) {
      if (e.key === S.KEYS.mapItems) {
        state.items = S.mapItems.list();
        render();
      }
    });
  }

  function cacheEls() {
    el.statCities = document.getElementById('mapStatCities');
    el.statPhotos = document.getElementById('mapStatPhotos');
    el.statDays = document.getElementById('mapStatDays');
    el.filters = document.getElementById('mapFilters');
    el.searchInput = document.getElementById('mapSearchInput');
    el.searchBtn = document.getElementById('mapSearchBtn');
    el.searchList = document.getElementById('mapSearchList');
    el.keyNotice = document.getElementById('mapKeyNotice');
    el.fallback = document.getElementById('mapFallback');
    el.empty = document.getElementById('mapEmpty');
    el.pickBanner = document.getElementById('mapPickBanner');
    el.cancelPickBtn = document.getElementById('mapCancelPickBtn');
    el.showFallbackBtn = document.getElementById('mapShowFallbackBtn');
    el.uploadFromNoticeBtn = document.getElementById('mapUploadFromNoticeBtn');
    el.emptyUploadBtn = document.getElementById('mapEmptyUploadBtn');
    el.addBtn = document.getElementById('mapAddBtn');
    el.card = document.getElementById('mapCard');
    el.cardClose = document.getElementById('mapCardClose');
    el.cardMedia = document.getElementById('mapCardMedia');
    el.cardPlace = document.getElementById('mapCardPlace');
    el.cardMeta = document.getElementById('mapCardMeta');
    el.cardNote = document.getElementById('mapCardNote');
    el.cardStrip = document.getElementById('mapCardStrip');
    el.cardEditBtn = document.getElementById('mapCardEditBtn');
    el.cardDeleteBtn = document.getElementById('mapCardDeleteBtn');
    el.uploadModal = document.getElementById('mapUploadModal');
    el.fileInput = document.getElementById('mapFileInput');
    el.draftList = document.getElementById('mapDraftList');
    el.draftCount = document.getElementById('mapDraftCount');
    el.saveBtn = document.getElementById('mapSaveBtn');
    el.infoModal = document.getElementById('mapInfoModal');
    el.infoProvince = document.getElementById('mapInfoProvince');
    el.infoCity = document.getElementById('mapInfoCity');
    el.infoSpot = document.getElementById('mapInfoSpot');
    el.infoDate = document.getElementById('mapInfoDate');
    el.infoOwner = document.getElementById('mapInfoOwner');
    el.infoNote = document.getElementById('mapInfoNote');
    el.infoSaveBtn = document.getElementById('mapInfoSaveBtn');
    el.lightbox = document.getElementById('mapLightbox');
    el.lightboxImg = document.getElementById('mapLightboxImg');
    el.lightboxPlace = document.getElementById('mapLightboxPlace');
    el.lightboxMeta = document.getElementById('mapLightboxMeta');
    el.lightboxNote = document.getElementById('mapLightboxNote');
  }

  cacheEls();
  bind();
  initMap();
  updateStats();
  updateFallback();
  el.empty.hidden = state.items.length > 0 || !state.keyReady;

  /* 供调试与自动化测试读取，不影响业务 */
  window.addEventListener('love:cloud-ready', function () {
    state.items = S.mapItems.list();
    render();
  });

  window.LoveMap = {
    state: state,
    initMap: initMap,
    render: render,
    tierOf: tierOf,
    groupItems: groupItems,
    wgs84ToGcj02: wgs84ToGcj02,
    openUpload: openUpload,
    saveDrafts: saveDrafts,
    onFilesSelected: onFilesSelected,
  };
})();
