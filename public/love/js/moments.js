/* 点点滴滴 · 视图公共方法（时间轴列表与详情页共用） */
(function () {
  'use strict';

  var MONTH_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  var CATEGORIES = ['日常', '想念', '开心', '心动', '纪念', '特别'];

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function icon(name) {
    return '<svg class="m-icon" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }

  function dateParts(value) {
    var d = value instanceof Date ? value : LoveStore.parseDateStr(value) || new Date();
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
  }

  function dateLong(value) {
    var p = dateParts(value);
    return p.y + ' 年 ' + pad2(p.m) + ' 月 ' + pad2(p.d) + ' 日';
  }

  function monthShort(m) {
    return MONTH_SHORT[m - 1] || '';
  }

  /* 「第 N 天」标签；早于 2026-03-08 的回忆显示为「相恋前 N 天」 */
  function loveDay(date, withPrefix) {
    var n = LoveStore.dayNumber(date);
    if (n >= 1) return (withPrefix ? '相恋第 ' : '第 ') + n + ' 天';
    return '相恋前 ' + (1 - n) + ' 天';
  }

  function mediaCounts(media) {
    var imgs = 0;
    var vids = 0;
    (media || []).forEach(function (m) {
      if (m && m.kind === 'video') vids += 1;
      else imgs += 1;
    });
    var parts = [];
    if (imgs) parts.push(imgs + ' 张照片');
    if (vids) parts.push(vids + ' 段视频');
    return parts.join(' · ');
  }

  function excerpt(moment) {
    var text = String((moment && moment.text) || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) return text.length > 96 ? text.slice(0, 96) + '…' : text;
    var summary = mediaCounts(moment && moment.media);
    return summary ? '用镜头记下了这一刻：' + summary : '这一刻，值得被记住。';
  }

  /* 时间轴卡片封面：优先第一张照片，没有照片时用第一段视频 */
  function coverOf(moment) {
    var media = (moment && moment.media) || [];
    for (var i = 0; i < media.length; i++) {
      if (media[i].kind === 'image') return media[i];
    }
    if (media.length && media[0].kind === 'video') return media[0];
    return null;
  }

  /* ---------- 图片灯箱 ---------- */
  var lightbox = null;

  function ensureLightbox() {
    if (lightbox) return lightbox;
    lightbox = document.createElement('div');
    lightbox.className = 'm-lightbox';
    lightbox.hidden = true;
    lightbox.innerHTML =
      '<button class="m-lightbox__close" type="button" aria-label="关闭">×</button>' +
      '<img alt="">';
    lightbox.addEventListener('click', function (event) {
      if (event.target === lightbox || event.target.closest('.m-lightbox__close')) closeLightbox();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && lightbox && !lightbox.hidden) closeLightbox();
    });
    document.body.appendChild(lightbox);
    return lightbox;
  }

  function openLightbox(src, alt) {
    if (!src) return;
    var el = ensureLightbox();
    var img = el.querySelector('img');
    img.src = src;
    img.alt = alt || '';
    el.hidden = false;
    document.body.classList.add('m-modal-open');
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.hidden = true;
    lightbox.querySelector('img').removeAttribute('src');
    document.body.classList.remove('m-modal-open');
  }

  /* ---------- 顶部导航滚动加深 ---------- */
  function syncNav() {
    var nav = document.getElementById('mNav');
    if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 12);
  }
  window.addEventListener('scroll', syncNav, { passive: true });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncNav);
  } else {
    syncNav();
  }

  window.LoveMoments = {
    CATEGORIES: CATEGORIES,
    icon: icon,
    pad2: pad2,
    dateParts: dateParts,
    dateLong: dateLong,
    monthShort: monthShort,
    loveDay: loveDay,
    mediaCounts: mediaCounts,
    excerpt: excerpt,
    coverOf: coverOf,
    openLightbox: openLightbox,
    closeLightbox: closeLightbox,
  };
})();
