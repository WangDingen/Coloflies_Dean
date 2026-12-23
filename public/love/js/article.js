/* 点点滴滴 · 回忆详情页 */
(function () {
  'use strict';

  var M = window.LoveMoments;
  var articleId = new URLSearchParams(window.location.search).get('id');

  var wrap = document.getElementById('articleWrap');
  var post = document.getElementById('articlePost');
  var missing = document.getElementById('articleMissing');
  var metaEl = document.getElementById('articleMeta');
  var dateEl = document.getElementById('articleDate');
  var titleEl = document.getElementById('articleTitle');
  var authorEl = document.getElementById('articleAuthor');
  var bodyEl = document.getElementById('articleBody');
  var navEl = document.getElementById('articleNav');
  var editBtn = document.getElementById('editArticleBtn');
  var deleteBtn = document.getElementById('deleteArticleBtn');

  var current = null;

  function esc(value) {
    return LoveStore.escapeHtml(value);
  }

  /* 旧的一篇在前：先按日期，再按创建时间 */
  function compareAsc(a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    var ca = a.createdAt || 0;
    var cb = b.createdAt || 0;
    if (ca !== cb) return ca - cb;
    return String(a.id).localeCompare(String(b.id));
  }

  function figureHtml(media) {
    var id = esc(media.mediaId);
    if (media.kind === 'video') {
      return (
        '<figure class="m-figure">' +
        '<div class="m-figure__video">' +
        '<video data-media="' + id + '" controls playsinline preload="metadata"></video>' +
        '</div>' +
        '</figure>'
      );
    }
    return (
      '<figure class="m-figure">' +
      '<button class="m-figure__frame" type="button" data-lightbox aria-label="查看大图">' +
      '<img data-media="' + id + '" alt="图片" loading="lazy" decoding="async">' +
      '</button>' +
      '</figure>'
    );
  }

  function renderBody(moment) {
    var html = '';
    String(moment.text || '')
      .replace(/\r\n/g, '\n')
      .split(/\n{2,}/)
      .forEach(function (block) {
        var text = block.trim();
        if (!text) return;
        html += '<p>' + esc(text).replace(/\n/g, '<br>') + '</p>';
      });

    (moment.media || []).forEach(function (media) {
      html += figureHtml(media);
    });

    bodyEl.innerHTML = html;
    if (!html) {
      bodyEl.innerHTML = '<p class="m-post__blank">这段回忆没有留下文字，只有当时的心情。</p>';
    }
    LoveStore.hydrateMedia(bodyEl);
  }

  function renderNav(moment, list) {
    var sorted = list.slice().sort(compareAsc);
    var index = -1;
    sorted.forEach(function (item, i) {
      if (item.id === moment.id) index = i;
    });
    var older = index > 0 ? sorted[index - 1] : null;
    var newer = index >= 0 && index < sorted.length - 1 ? sorted[index + 1] : null;

    var html = '';
    if (older) {
      html +=
        '<a class="m-postnav__item" href="article.html?id=' + encodeURIComponent(older.id) + '" rel="prev">' +
        '<span class="m-postnav__label">' + M.icon('arrow-left') + '更早的一篇</span>' +
        '<span class="m-postnav__title">' + esc(older.title) + '</span>' +
        '</a>';
    } else {
      html +=
        '<div class="m-postnav__item is-empty">' +
        '<span class="m-postnav__label">更早的一篇</span>' +
        '<span class="m-postnav__title">已经是最早的记录了</span>' +
        '</div>';
    }

    if (newer) {
      html +=
        '<a class="m-postnav__item is-next" href="article.html?id=' + encodeURIComponent(newer.id) + '" rel="next">' +
        '<span class="m-postnav__label">更新的一篇' + M.icon('arrow-right') + '</span>' +
        '<span class="m-postnav__title">' + esc(newer.title) + '</span>' +
        '</a>';
    } else {
      html +=
        '<div class="m-postnav__item is-next is-empty">' +
        '<span class="m-postnav__label">更新的一篇</span>' +
        '<span class="m-postnav__title">已经是最新的记录了</span>' +
        '</div>';
    }
    navEl.innerHTML = html;
  }

  function render() {
    var list = LoveStore.articles.list();
    current = null;
    list.forEach(function (item) {
      if (item.id === articleId) current = item;
    });

    if (!current) {
      wrap.hidden = true;
      missing.hidden = false;
      document.title = '记录不存在 · Coloflies & Dean';
      return;
    }

    wrap.hidden = false;
    missing.hidden = true;
    document.title = current.title + ' · Coloflies & Dean';

    metaEl.innerHTML =
      '<span class="m-chip">' + M.icon('heart') + esc(current.category || '日常') + '</span>' +
      '<span class="m-chip">' + M.icon('clock') + M.loveDay(current.date, true) + '</span>';
    dateEl.textContent = M.dateLong(current.date);
    dateEl.setAttribute('datetime', current.date);
    titleEl.textContent = current.title;
    authorEl.textContent = current.author || 'Dean';

    renderBody(current);
    renderNav(current, list);
  }

  if (bodyEl) {
    bodyEl.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-lightbox]');
      if (!btn) return;
      var img = btn.querySelector('img');
      if (img && img.getAttribute('src')) M.openLightbox(img.src, img.alt);
    });
  }

  if (bodyEl) {
    /* 图片加载失败时把空图框收掉 */
    bodyEl.addEventListener(
      'error',
      function (event) {
        var img = event.target;
        if (!img || img.tagName !== 'IMG') return;
        var figure = img.closest('.m-figure');
        if (figure) figure.remove();
      },
      true,
    );
  }

  editBtn.addEventListener('click', function () {
    if (!current) return;
    LoveEditor.open({
      article: current,
      onSaved: function () {
        render();
      },
    });
  });

  deleteBtn.addEventListener('click', function () {
    if (!current) return;
    if (!window.confirm('确定删除《' + current.title + '》吗？删除后无法恢复。')) return;
    var target = current;
    var list = LoveStore.articles.list().filter(function (item) {
      return item.id !== target.id;
    });
    LoveStore.articles.save(list);
    (target.media || []).forEach(function (media) {
      LoveStore.deleteMedia(media.mediaId);
    });
    LoveStore.toast('已删除这段回忆');
    setTimeout(function () {
      window.location.href = 'little.html';
    }, 420);
  });

  window.addEventListener('storage', function (event) {
    if (!event.key || event.key === LoveStore.KEYS.articles) render();
  });
  window.addEventListener('love:cloud-ready', render);

  render();
})();
