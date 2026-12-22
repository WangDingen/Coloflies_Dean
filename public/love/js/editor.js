/* 点点滴滴 · 添加 / 编辑回忆（OUR MOMENTS 模板风格，支持照片与视频） */
(function () {
  'use strict';

  var M = window.LoveMoments;

  var modal = null;
  var els = {};
  var editing = null;
  var onSavedCb = null;
  var items = [];
  var category = '日常';
  var saving = false;
  var keySeq = 0;

  function esc(value) {
    return LoveStore.escapeHtml(value);
  }

  function kindOf(file) {
    var byType = LoveStore.kindFromType(file.type);
    if (byType) return byType;
    if (/\.(mp4|m4v|webm|mov|ogv|avi)$/i.test(file.name || '')) return 'video';
    if (/\.(jpe?g|png|gif|webp|bmp|svg|avif|heic)$/i.test(file.name || '')) return 'image';
    return '';
  }

  function buildModal() {
    modal = document.createElement('div');
    modal.className = 'm-modal';
    modal.id = 'loveEditorModal';
    modal.hidden = true;
    modal.innerHTML =
      '<div class="m-modal__mask" data-editor-close></div>' +
      '<div class="m-modal__panel" role="dialog" aria-modal="true" aria-labelledby="loveEditorHeading">' +
      '  <header class="m-modal__head">' +
      '    <div>' +
      '      <p class="m-modal__eyebrow">OUR MOMENTS</p>' +
      '      <h3 id="loveEditorHeading">添加点点滴滴</h3>' +
      '    </div>' +
      '    <button class="m-modal__close" type="button" data-editor-close aria-label="关闭">×</button>' +
      '  </header>' +
      '  <div class="m-modal__body">' +
      '    <label class="m-field">' +
      '      <span class="m-field__label">标题</span>' +
      '      <input type="text" id="loveEditorTitle" maxlength="60" placeholder="给这段回忆起个标题" autocomplete="off">' +
      '    </label>' +
      '    <div class="m-field-row">' +
      '      <label class="m-field">' +
      '        <span class="m-field__label">日期</span>' +
      '        <input type="date" id="loveEditorDate">' +
      '      </label>' +
      '      <div class="m-field">' +
      '        <span class="m-field__label">分类</span>' +
      '        <div class="m-cats" id="loveEditorCats" role="group" aria-label="分类"></div>' +
      '      </div>' +
      '    </div>' +
      '    <label class="m-field">' +
      '      <span class="m-field__label">正文</span>' +
      '      <textarea id="loveEditorText" rows="5" placeholder="写下这一刻想记住的话…"></textarea>' +
      '    </label>' +
      '    <div class="m-field">' +
      '      <span class="m-field__label">照片 / 视频</span>' +
      '      <div class="m-picker">' +
      '        <div class="m-picker__list" id="loveEditorMediaList"></div>' +
      '        <button type="button" class="m-picker__add" id="loveEditorAddMedia">' + M.icon('image') + '添加照片或视频</button>' +
      '      </div>' +
      '      <input type="file" id="loveEditorFile" accept="image/*,video/*" multiple hidden>' +
      '    </div>' +
      '  </div>' +
      '  <footer class="m-modal__foot">' +
      '    <span class="m-modal__hint">照片和视频保存在当前浏览器里</span>' +
      '    <button class="m-btn m-btn--ghost" type="button" data-editor-close>取消</button>' +
      '    <button class="m-btn m-btn--primary" type="button" id="loveEditorSave">保存这段回忆</button>' +
      '  </footer>' +
      '</div>';
    document.body.appendChild(modal);

    els = {
      heading: modal.querySelector('#loveEditorHeading'),
      title: modal.querySelector('#loveEditorTitle'),
      date: modal.querySelector('#loveEditorDate'),
      cats: modal.querySelector('#loveEditorCats'),
      text: modal.querySelector('#loveEditorText'),
      mediaList: modal.querySelector('#loveEditorMediaList'),
      addMedia: modal.querySelector('#loveEditorAddMedia'),
      file: modal.querySelector('#loveEditorFile'),
      save: modal.querySelector('#loveEditorSave'),
    };

    els.cats.innerHTML = M.CATEGORIES.map(function (c) {
      return '<button class="m-cat" type="button" data-cat="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');

    modal.addEventListener('click', function (event) {
      if (event.target.closest('[data-editor-close]')) {
        close();
        return;
      }
      var catBtn = event.target.closest('[data-cat]');
      if (catBtn) {
        setCategory(catBtn.getAttribute('data-cat'));
        return;
      }
      var removeBtn = event.target.closest('[data-remove]');
      if (removeBtn) {
        removeItem(removeBtn.getAttribute('data-remove'));
      }
    });

    els.addMedia.addEventListener('click', function () {
      els.file.click();
    });
    els.file.addEventListener('change', onPickFiles);
    els.save.addEventListener('click', save);

    /* 视频缩略图取第一帧（loadedmetadata 不冒泡，用捕获监听） */
    els.mediaList.addEventListener(
      'loadedmetadata',
      function (event) {
        var video = event.target;
        if (!video || video.tagName !== 'VIDEO' || video.dataset.seeked) return;
        video.dataset.seeked = '1';
        try {
          if (isFinite(video.duration) && video.duration > 0.1) video.currentTime = 0.1;
        } catch (e) {
          /* 忽略取帧失败 */
        }
      },
      true,
    );
  }

  function setCategory(value) {
    category = value || '日常';
    Array.prototype.forEach.call(els.cats.querySelectorAll('[data-cat]'), function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-cat') === category);
    });
  }

  function renderMedia() {
    els.mediaList.innerHTML = items
      .map(function (it) {
        var thumb = '';
        if (!it.previewUrl) {
          thumb = '<span class="m-picker__pending">…</span>';
        } else if (it.kind === 'video') {
          thumb = '<video src="' + esc(it.previewUrl) + '" muted playsinline preload="metadata"></video>';
        } else {
          thumb = '<img src="' + esc(it.previewUrl) + '" alt="">';
        }
        return (
          '<div class="m-picker__item">' +
          thumb +
          '<span class="m-picker__kind">' + (it.kind === 'video' ? '视频' : '照片') + '</span>' +
          '<button class="m-picker__remove" type="button" data-remove="' + esc(it.key) + '" aria-label="移除">×</button>' +
          '</div>'
        );
      })
      .join('');
    els.mediaList.hidden = !items.length;
  }

  function onPickFiles() {
    var files = Array.prototype.slice.call(els.file.files || []);
    files.forEach(function (file) {
      var kind = kindOf(file);
      if (!kind) return;
      items.push({
        key: 'k' + (++keySeq),
        file: file,
        kind: kind,
        previewUrl: URL.createObjectURL(file),
        isNew: true,
      });
    });
    els.file.value = '';
    renderMedia();
  }

  function removeItem(key) {
    items = items.filter(function (it) {
      if (it.key !== key) return true;
      if (it.isNew && it.previewUrl) URL.revokeObjectURL(it.previewUrl);
      return false;
    });
    renderMedia();
  }

  function cleanupPreviews() {
    items.forEach(function (it) {
      if (it.isNew && it.previewUrl) URL.revokeObjectURL(it.previewUrl);
    });
    items = [];
  }

  function open(options) {
    if (!modal) buildModal();
    options = options || {};
    editing = options.article || null;
    onSavedCb = options.onSaved || null;

    cleanupPreviews();

    els.heading.textContent = editing ? '编辑这段回忆' : '添加点点滴滴';
    els.title.value = editing ? editing.title || '' : '';
    els.date.value = editing && editing.date ? editing.date : LoveStore.todayStr();
    els.text.value = editing ? editing.text || '' : '';
    setCategory(editing && editing.category ? editing.category : '日常');

    modal.hidden = false;
    document.body.classList.add('m-modal-open');
    renderMedia();

    var existing = ((editing && editing.media) || []).map(function (m) {
      return {
        key: 'k' + (++keySeq),
        mediaId: m.mediaId,
        kind: m.kind === 'video' ? 'video' : 'image',
        previewUrl: '',
        isNew: false,
      };
    });
    items = existing;
    renderMedia();

    /* 已有媒体的预览地址异步取回 */
    existing.forEach(function (it) {
      LoveStore.getMediaUrl(it.mediaId).then(function (url) {
        if (!url || items.indexOf(it) === -1) return;
        it.previewUrl = url;
        renderMedia();
      });
    });

    setTimeout(function () {
      if (els.title) els.title.focus();
    }, 60);
  }

  function close() {
    if (!modal || modal.hidden || saving) return;
    modal.hidden = true;
    document.body.classList.remove('m-modal-open');
    cleanupPreviews();
    editing = null;
    onSavedCb = null;
  }

  async function save() {
    if (saving) return;
    var title = els.title.value.trim();
    var date = els.date.value || LoveStore.todayStr();
    var text = els.text.value.replace(/\r\n/g, '\n').trim();

    if (!title) {
      LoveStore.toast('先给这段回忆起个标题吧');
      els.title.focus();
      return;
    }
    if (!text && !items.length) {
      LoveStore.toast('写点什么，或者添加一张照片 / 视频吧');
      els.text.focus();
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      LoveStore.toast('请选择一个日期');
      els.date.focus();
      return;
    }

    saving = true;
    els.save.disabled = true;
    var oldLabel = els.save.textContent;
    els.save.textContent = '保存中…';
    var isEdit = !!editing;

    try {
      var media = [];
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (it.isNew) {
          var mediaId = await LoveStore.saveMedia(it.file);
          media.push({ mediaId: mediaId, kind: it.kind });
        } else {
          media.push({ mediaId: it.mediaId, kind: it.kind });
        }
      }

      var keptIds = media.map(function (m) {
        return m.mediaId;
      });
      var removedIds = [];
      if (editing && Array.isArray(editing.media)) {
        editing.media.forEach(function (m) {
          if (keptIds.indexOf(m.mediaId) === -1) removedIds.push(m.mediaId);
        });
      }

      var moment = {
        id: editing ? editing.id : LoveStore.uid('a'),
        title: title,
        author: (editing && editing.author) || 'Dean',
        category: category || '日常',
        date: date,
        text: text,
        media: media,
        createdAt: editing && editing.createdAt ? editing.createdAt : Date.now(),
      };

      var list = LoveStore.articles.list();
      if (editing) {
        var found = false;
        list = list.map(function (item) {
          if (item.id === editing.id) {
            found = true;
            return moment;
          }
          return item;
        });
        if (!found) list.unshift(moment);
      } else {
        list.unshift(moment);
      }
      LoveStore.articles.save(list);

      removedIds.forEach(function (id) {
        LoveStore.deleteMedia(id);
      });

      var cb = onSavedCb;
      saving = false;
      els.save.disabled = false;
      els.save.textContent = oldLabel;

      modal.hidden = true;
      document.body.classList.remove('m-modal-open');
      cleanupPreviews();
      editing = null;
      onSavedCb = null;

      LoveStore.toast(isEdit ? '已更新这段回忆' : '已记录下这一刻');
      if (cb) cb(moment);
    } catch (err) {
      saving = false;
      els.save.disabled = false;
      els.save.textContent = oldLabel;
      LoveStore.toast('保存失败了，请再试一次');
      if (window.console) console.error(err);
    }
  }

  window.LoveEditor = {
    open: open,
    close: close,
  };
})();
