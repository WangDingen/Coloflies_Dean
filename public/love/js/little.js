/* 点点滴滴 · 列表页 */
(function () {
  'use strict';

  var EXPAND_SVG =
    '<svg class="icon-zhankai" viewBox="0 0 24 24" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="10" fill="currentColor"></circle>' +
    '<path d="M7.6 10.2l4.4 4.4 4.4-4.4" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path>' +
    '</svg>';

  var HEART_SVG =
    '<svg class="icon-heart" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"></path>' +
    '</svg>';

  var wrap = document.getElementById('littleList');
  var empty = document.getElementById('littleEmpty');

  function render() {
    var list = LoveStore.articles.list();
    wrap.innerHTML = '';
    if (!list.length) {
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    list.forEach(function (article, index) {
      var col = document.createElement('div');
      col.className = 'col-lg-12 animated fadeInUp';
      col.style.animationDelay = Math.min(index * 0.06, 0.36) + 's';
      col.innerHTML =
        '<a class="little_texts little-card" href="article.html?id=' +
        encodeURIComponent(article.id) +
        '">' +
        '<div class="top-title textOneHide">' +
        LoveStore.escapeHtml(article.title) +
        EXPAND_SVG +
        '</div>' +
        '<div class="info"><span>' +
        HEART_SVG +
        LoveStore.escapeHtml(article.author || 'Dean') +
        '. <i>记录于</i> ' +
        LoveStore.escapeHtml(article.date || '') +
        '</span></div>' +
        '</a>';
      wrap.appendChild(col);
    });
  }

  render();

  var addBtn = document.getElementById('loveAddBtn');
  if (addBtn) {
    addBtn.addEventListener('click', function () {
      LoveEditor.open({
        article: null,
        onSaved: function () {
          render();
        },
      });
    });
  }

  window.addEventListener('storage', function (event) {
    if (!event.key || event.key === LoveStore.KEYS.articles) render();
  });
})();
