/* 点点滴滴 · 文章编辑器（参考 Like_Girl 默认文章语法） */
(function () {
  'use strict';

  var modal = null;
  var els = {};
  var editingId = null;
  var onSavedCb = null;
  var lastSelection = { start: 0, end: 0 };
  var previewTimer = null;
  var previewSeq = 0;
  var mediaKind = 'image';

  var HELP_SYNTAX = [
    '<quote>引用内容样式</quote>',
    '<hr>',
    '<h1>H1 文字大小演示</h1>',
    '<h2>H2 文字大小演示</h2>',
    '<h3>H3 文字大小演示</h3>',
    '<h4>H4 文字大小演示</h4>',
    '<h5>H5 文字大小演示</h5>',
    '<h6>H6 文字大小演示</h6>',
    '<b>加粗字体</b>  <s>删除线字体</s>  <i>斜体</i>  <code>强调内容</code>',
    '<center>文本居中</center>',
    '',
    '<!-- 插入图片 -->',
    '<img alt="" src="media://本地上传后的媒体编号">',
    '或 <img alt="" src="https://图片地址">',
    '',
    '<!-- 插入视频 -->',
    '<video src="media://本地上传后的媒体编号" controls></video>',
    '或 <video src="https://视频地址" controls></video>',
  ].join('\n');

  function buildModal() {
    modal = document.createElement('div');
    modal.className = 'love-modal';
    modal.id = 'loveEditorModal';
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML =
      '<div class="love-modal__mask" data-editor-close></div>' +
      '<div class="love-modal__panel love-modal__panel--wide" role="dialog" aria-modal="true" aria-labelledby="loveEditorHeading">' +
      '  <div class="love-modal__head">' +
      '    <h3 id="loveEditorHeading">添加点点滴滴</h3>' +
      '    <button class="love-modal__close" type="button" data-editor-close aria-label="关闭">×</button>' +
      '  </div>' +
      '  <div class="love-modal__body">' +
      '    <div class="editor-grid">' +
      '      <div class="editor-fields">' +
      '        <label class="love-field">标题' +
      '          <input type="text" id="loveEditorTitle" maxlength="60" placeholder="给这篇记录起个标题">' +
      '        </label>' +
      '        <label class="love-field">日期' +
      '          <input type="date" id="loveEditorDate">' +
      '        </label>' +
      '        <div class="editor-toolbar" id="loveEditorToolbar">' +
      '          <button type="button" data-wrap="h1" title="一级标题">H1</button>' +
      '          <button type="button" data-wrap="h2" title="二级标题">H2</button>' +
      '          <button type="button" data-wrap="h3" title="三级标题">H3</button>' +
      '          <button type="button" data-wrap="b" title="加粗"><b>B</b></button>' +
      '          <button type="button" data-wrap="s" title="删除线"><s>S</s></button>' +
      '          <button type="button" data-wrap="i" title="斜体"><i>I</i></button>' +
      '          <button type="button" data-wrap="code" title="强调代码">&lt;/&gt;</button>' +
      '          <button type="button" data-wrap="quote" title="引用">引用</button>' +
      '          <button type="button" data-wrap="center" title="居中">居中</button>' +
      '          <button type="button" data-block="hr" title="分割线">分割线</button>' +
      '          <button type="button" data-media="image" title="上传图片">＋图片</button>' +
      '          <button type="button" data-media="video" title="上传视频">＋视频</button>' +
      '        </div>' +
      '        <label class="love-field">正文' +
      '          <textarea id="loveEditorContent" placeholder="在这里写正文，也可以使用下方的默认文章语法"></textarea>' +
      '        </label>' +
      '        <details class="syntax-help">' +
      '          <summary>默认文章语法参考（点击展开）</summary>' +
      '          <pre id="loveEditorSyntax"></pre>' +
      '        </details>' +
      '      </div>' +
      '      <div class="editor-preview">' +
      '        <div class="editor-preview__label">实时预览</div>' +
      '        <div class="little_texts editor-preview__card">' +
      '          <div id="loveEditorPreview" class="file"></div>' +
      '        </div>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="love-modal__foot">' +
      '    <span class="love-modal__hint">图片 / 视频会保存在当前浏览器中，正文里也可以直接写网络地址。</span>' +
      '    <button class="lg-btn-alt" type="button" data-editor-close>取消</button>' +
      '    <button class="lg-btn-alt" type="button" id="loveEditorSave">保存</button>' +
      '  </div>' +
      '  <input type="file" id="loveEditorFile" accept="image/*,video/*" multiple hidden>' +
      '</div>';
    document.body.appendChild(modal);

    els = {
      heading: modal.querySelector('#loveEditorHeading'),
      title: modal.querySelector('#loveEditorTitle'),
      date: modal.querySelector('#loveEditorDate'),
      content: modal.querySelector('#loveEditorContent'),
      preview: modal.querySelector('#loveEditorPreview'),
      toolbar: modal.querySelector('#loveEditorToolbar'),
      syntax: modal.querySelector('#loveEditorSyntax'),
      file: modal.querySelector('#loveEditorFile'),
      save: modal.querySelector('#loveEditorSave'),
    };
    els.syntax.textContent = HELP_SYNTAX;

    modal.addEventListener('click', function (event) {
      if (event.target.closest('[data-editor-close]')) {
        close();
        return;
      }
      var wrapBtn = event.target.closest('[data-wrap]');
      if (wrapBtn) {
        wrapSelection(wrapBtn.getAttribute('data-wrap'));
        return;
      }
      var blockBtn = event.target.closest('[data-block]');
      if (blockBtn) {
        insertText(blockBtn.getAttribute('data-block') === 'hr' ? '<hr>\n' : '');
        return;
      }
      var mediaBtn = event.target.closest('[data-media]');
      if (mediaBtn) {
        mediaKind = mediaBtn.getAttribute('data-media');
        rememberSelection();
        els.file.value = '';
        els.file.click();
      }
    });

    els.content.addEventListener('input', function () {
      schedulePreview();
    });

    els.content.addEventListener('keyup', rememberSelection);
    els.content.addEventListener('mouseup', rememberSelection);
    els.content.addEventListener('blur', rememberSelection);

    els.file.addEventListener('change', async function () {
      var files = Array.prototype.slice.call(els.file.files || []);
      if (!files.length) return;
      restoreSelection();
      for (var i = 0; i < files.length; i += 1) {
        var file = files[i];
        var kind = LoveStore.kindFromType(file.type);
        if (!kind) {
          LoveStore.toast('只支持图片或视频文件');
          continue;
        }
        try {
          var id = await LoveStore.saveMedia(file);
          var snippet =
            kind === 'video'
              ? '<video src="media://' + id + '" controls></video>\n'
              : '<img alt="" src="media://' + id + '">\n';
          insertText(snippet);
        } catch (error) {
          LoveStore.toast('文件保存失败，请换个文件再试');
        }
      }
      els.file.value = '';
      schedulePreview();
    });

    els.save.addEventListener('click', save);

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && modal.classList.contains('is-open')) close();
    });
  }

  function rememberSelection() {
    if (!els.content) return;
    lastSelection.start = els.content.selectionStart || 0;
    lastSelection.end = els.content.selectionEnd || 0;
  }

  function restoreSelection() {
    if (!els.content) return;
    els.content.focus();
    var max = els.content.value.length;
    var start = Math.min(lastSelection.start, max);
    var end = Math.min(lastSelection.end, max);
    try {
      els.content.setSelectionRange(start, end);
    } catch (e) {
      /* ignore */
    }
  }

  function insertText(snippet) {
    var el = els.content;
    var start = typeof lastSelection.start === 'number' ? lastSelection.start : el.selectionStart;
    var end = typeof lastSelection.end === 'number' ? lastSelection.end : el.selectionEnd;
    var value = el.value;
    start = Math.min(start, value.length);
    end = Math.min(end, value.length);
    el.value = value.slice(0, start) + snippet + value.slice(end);
    var caret = start + snippet.length;
    lastSelection.start = caret;
    lastSelection.end = caret;
    el.focus();
    try {
      el.setSelectionRange(caret, caret);
    } catch (e) {
      /* ignore */
    }
    schedulePreview();
  }

  function wrapSelection(tag) {
    var el = els.content;
    var value = el.value;
    var start = Math.min(lastSelection.start || 0, value.length);
    var end = Math.min(lastSelection.end || 0, value.length);
    if (end < start) {
      var tmp = start;
      start = end;
      end = tmp;
    }
    var selected = value.slice(start, end);
    var placeholders = {
      h1: '标题文字',
      h2: '标题文字',
      h3: '标题文字',
      b: '加粗文字',
      s: '删除线文字',
      i: '斜体文字',
      code: '强调内容',
      quote: '引用内容',
      center: '居中文字',
    };
    var inner = selected || placeholders[tag] || '文字';
    var before = tag === 'center' ? '\n<' + tag + '>' : '<' + tag + '>';
    var after = '</' + tag + '>\n';
    var replacement = before + inner + after;
    el.value = value.slice(0, start) + replacement + value.slice(end);
    var caret = start + before.length + inner.length;
    lastSelection.start = caret;
    lastSelection.end = caret;
    el.focus();
    try {
      el.setSelectionRange(caret, caret);
    } catch (e) {
      /* ignore */
    }
    schedulePreview();
  }

  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(refreshPreview, 160);
  }

  async function refreshPreview() {
    if (!els.preview) return;
    var seq = ++previewSeq;
    var raw = els.content.value;
    var html = await LoveStore.resolveContent(raw);
    if (seq !== previewSeq) return;
    els.preview.innerHTML = html;
  }

  function open(options) {
    if (!modal) buildModal();
    var article = options && options.article;
    editingId = article ? article.id : null;
    onSavedCb = options && options.onSaved;
    els.heading.textContent = article ? '编辑点滴' : '添加点点滴滴';
    els.title.value = article ? article.title || '' : '';
    els.date.value = (article && article.date) || LoveStore.todayStr();
    els.content.value = article ? article.content || '' : '';
    lastSelection = { start: els.content.value.length, end: els.content.value.length };
    els.save.disabled = false;
    els.preview.innerHTML = '';
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    schedulePreview();
    setTimeout(function () {
      els.title.focus();
    }, 60);
  }

  function close() {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function save() {
    var title = els.title.value.trim();
    var content = els.content.value.trim();
    var date = els.date.value || LoveStore.todayStr();
    if (!title) {
      LoveStore.toast('请先填写标题');
      els.title.focus();
      return;
    }
    if (!content) {
      LoveStore.toast('写点内容再保存吧');
      els.content.focus();
      return;
    }

    var list = LoveStore.articles.list();
    var saved;
    if (editingId) {
      var index = list.findIndex(function (item) {
        return item.id === editingId;
      });
      if (index === -1) {
        LoveStore.toast('这篇记录已经不存在了');
        close();
        return;
      }
      saved = Object.assign({}, list[index], { title: title, date: date, content: content });
      list[index] = saved;
    } else {
      saved = {
        id: LoveStore.uid('a'),
        title: title,
        author: 'Dean',
        date: date,
        content: content,
        createdAt: Date.now(),
      };
      list.unshift(saved);
    }
    try {
      LoveStore.articles.save(list);
    } catch (e) {
      LoveStore.toast('保存失败：浏览器存储空间可能不足');
      return;
    }
    close();
    LoveStore.toast(editingId ? '已保存修改' : '已添加到点点滴滴');
    if (typeof onSavedCb === 'function') onSavedCb(saved);
  }

  window.LoveEditor = {
    open: open,
    close: close,
  };
})();
