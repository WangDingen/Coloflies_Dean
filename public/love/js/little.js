/* 点点滴滴 · 时间轴列表页 */
(function () {
  'use strict';

  var PAGE_SIZE = 10;
  var M = window.LoveMoments;

  var timeline = document.getElementById('littleTimeline');
  var pager = document.getElementById('littlePager');
  var empty = document.getElementById('littleEmpty');
  var countEl = document.getElementById('statCount');
  var daysEl = document.getElementById('statDays');
  var addBtn = document.getElementById('loveAddBtn');

  var page = Math.max(1, parseInt(new URLSearchParams(window.location.search).get('page') || '1', 10) || 1);

  function esc(value) {
    return LoveStore.escapeHtml(value);
  }

  /* 新的在前：先按日期，再按创建时间 */
  function compareDesc(a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    var ca = a.createdAt || 0;
    var cb = b.createdAt || 0;
    if (ca !== cb) return cb - ca;
    return String(b.id).localeCompare(String(a.id));
  }

  function cardHtml(moment, index) {
    var cover = M.coverOf(moment);
    var coverHtml = '';
    if (cover) {
      var mediaId = esc(cover.mediaId);
      if (cover.kind === 'video') {
        coverHtml =
          '<span class="m-cover m-cover--video" data-cover>' +
          '<video data-media="' + mediaId + '" muted playsinline preload="metadata"></video>' +
          '<span class="m-cover__play">' + M.icon('play') + '</span>' +
          '</span>';
      } else {
        coverHtml =
          '<span class="m-cover" data-cover>' +
          '<img data-media="' + mediaId + '" alt="" loading="lazy" decoding="async">' +
          '</span>';
      }
    }

    var href = 'article.html?id=' + encodeURIComponent(moment.id);
    return (
      '<article class="m-entry" style="--i:' + Math.min(index, 6) + '">' +
      '<div class="m-date"><strong>' + M.pad2(M.dateParts(moment.date).d) + '</strong><span>' + M.monthShort(M.dateParts(moment.date).m) + '</span><small>' + M.dateParts(moment.date).y + '</small></div>' +
      '<span class="m-dot" aria-hidden="true"></span>' +
      '<a class="m-card' + (cover ? ' has-cover' : '') + '" href="' + href + '">' +
      coverHtml +
      '<div class="m-card__body">' +
      '<span class="m-meta">' +
      '<i>' + M.icon('heart') + esc(moment.category || '日常') + '</i>' +
      '<em class="m-loveday">' + M.icon('clock') + M.loveDay(moment.date) + '</em>' +
      '</span>' +
      '<h2>' + esc(moment.title) + '</h2>' +
      '<span class="m-excerpt">' + esc(M.excerpt(moment)) + '</span>' +
      '<span class="m-cardfoot">' +
      '<span>' + M.icon('user') + '由 ' + esc(moment.author || 'Dean') + ' 记录</span>' +
      '<b>查看这段回忆' + M.icon('arrow-right') + '</b>' +
      '</span>' +
      '</div>' +
      '</a>' +
      '</article>'
    );
  }

  function pageNumbers(total, current) {
    var out = [];
    var i;
    if (total <= 7) {
      for (i = 1; i <= total; i++) out.push(i);
      return out;
    }
    out.push(1);
    var start = Math.max(2, current - 1);
    var end = Math.min(total - 1, current + 1);
    if (start > 2) out.push('gap');
    for (i = start; i <= end; i++) out.push(i);
    if (end < total - 1) out.push('gap');
    out.push(total);
    return out;
  }

  function renderPager(totalPages, current) {
    if (totalPages <= 1) {
      pager.hidden = true;
      pager.innerHTML = '';
      return;
    }
    var nums = pageNumbers(totalPages, current);
    var html = '<ol>';
    nums.forEach(function (n) {
      if (n === 'gap') {
        html += '<li class="is-gap" aria-hidden="true">…</li>';
        return;
      }
      if (n === current) {
        html += '<li class="is-current"><span aria-current="page">' + n + '</span></li>';
      } else {
        html += '<li><a href="?page=' + n + '">' + n + '</a></li>';
      }
    });
    if (current < totalPages) {
      html += '<li><a class="m-pager__next" href="?page=' + (current + 1) + '" aria-label="下一页">' + M.icon('chevron-right') + '</a></li>';
      html += '<li class="is-edge"><a href="?page=' + totalPages + '">尾页</a></li>';
    }
    html += '</ol>';
    pager.innerHTML = html;
    pager.hidden = false;
  }

  async function renderAll() {
    var list = LoveStore.articles.list().slice().sort(compareDesc);

    if (countEl) countEl.textContent = list.length;
    if (daysEl) daysEl.textContent = LoveStore.dayNumber(LoveStore.todayStr());

    if (!list.length) {
      timeline.hidden = true;
      timeline.innerHTML = '';
      pager.hidden = true;
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    timeline.hidden = false;

    var totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (page > totalPages) page = totalPages;

    var start = (page - 1) * PAGE_SIZE;
    var slice = list.slice(start, start + PAGE_SIZE);

    var html = '';
    var lastYear = null;
    slice.forEach(function (moment, index) {
      var year = M.dateParts(moment.date).y;
      if (year !== lastYear) {
        html += '<p class="m-year"><span>' + year + '</span></p>';
        lastYear = year;
      }
      html += cardHtml(moment, index);
    });
    timeline.innerHTML = html;

    renderPager(totalPages, page);

    await LoveStore.hydrateMedia(timeline);

    /* 媒体丢失的封面收起来，卡片回到无封面样式 */
    Array.prototype.forEach.call(timeline.querySelectorAll('.m-card.has-cover'), function (card) {
      var cover = card.querySelector('.m-cover');
      var media = cover && cover.querySelector('[data-media]');
      var ok = media && media.getAttribute('src');
      if (ok) {
        if (cover) cover.classList.add('is-ready');
        return;
      }
      if (cover) cover.remove();
      card.classList.remove('has-cover');
    });
  }

  /* 视频封面取第一帧（loadedmetadata 不冒泡，用捕获监听） */
  timeline.addEventListener(
    'loadedmetadata',
    function (event) {
      var video = event.target;
      if (!video || video.tagName !== 'VIDEO') return;
      try {
        if (isFinite(video.duration) && video.duration > 0.15) video.currentTime = 0.1;
      } catch (e) {
        /* 忽略取帧失败 */
      }
    },
    true,
  );

  renderAll();

  if (addBtn) {
    addBtn.addEventListener('click', function () {
      LoveEditor.open({
        article: null,
        onSaved: function () {
          window.location.href = 'little.html';
        },
      });
    });
  }

  window.addEventListener('storage', function (event) {
    if (!event.key || event.key === LoveStore.KEYS.articles) renderAll();
  });
  window.addEventListener('love:cloud-ready', renderAll);
})();
