/* 点点滴滴 · 文章详情页 */
(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  var articleId = params.get('id');

  var card = document.getElementById('articleCard');
  var missing = document.getElementById('articleMissing');
  var titleEl = document.getElementById('articleTitle');
  var authorEl = document.getElementById('articleAuthor');
  var dateEl = document.getElementById('articleDate');
  var contentEl = document.getElementById('md-view');
  var editBtn = document.getElementById('editArticleBtn');
  var deleteBtn = document.getElementById('deleteArticleBtn');

  var current = null;
  var renderSeq = 0;

  async function render() {
    var seq = ++renderSeq;
    var list = LoveStore.articles.list();
    current =
      list.find(function (item) {
        return item.id === articleId;
      }) || null;

    if (!current) {
      card.hidden = true;
      missing.hidden = false;
      document.title = '记录不存在 · Coloflies & Dean';
      return;
    }

    card.hidden = false;
    missing.hidden = true;
    document.title = current.title + ' · Coloflies & Dean';
    titleEl.textContent = current.title;
    authorEl.textContent = current.author || 'Dean';
    dateEl.textContent = current.date || '';

    var html = await LoveStore.resolveContent(current.content);
    if (seq !== renderSeq) return;
    contentEl.innerHTML = html;
    window.scrollTo({ top: 0 });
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
    var list = LoveStore.articles.list().filter(function (item) {
      return item.id !== current.id;
    });
    LoveStore.articles.save(list);
    LoveStore.toast('已删除这篇记录');
    window.location.href = 'little.html';
  });

  render();
})();
