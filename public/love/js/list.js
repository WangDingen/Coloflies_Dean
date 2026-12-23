/* Love List · 恋爱列表（编辑 / 添加 / 删除 / 打勾完成） */
(function () {
  'use strict';

  var CHECK_SVG =
    '<svg viewBox="0 0 1024 1024" aria-hidden="true"><path fill="currentColor" d="M512 64C264.6 64 64 264.6 64 512s200.6 448 448 448 448-200.6 448-448S759.4 64 512 64zm0 820c-205.4 0-372-166.6-372-372s166.6-372 372-372 372 166.6 372 372-166.6 372-372 372zm188.5-508.9c-7.8-7.8-20.5-7.8-28.3 0L491.9 555.4l-60.1-60.1c-7.8-7.8-20.5-7.8-28.3 0s-7.8 20.5 0 28.3l74.2 74.2c7.8 7.8 20.5 7.8 28.3 0l194.5-194.4c7.8-7.9 7.8-20.5 0-28.3z"></path></svg>';

  var card = document.getElementById('listCard');
  var listEl = document.getElementById('loveList');
  var editBtn = document.getElementById('editListBtn');
  var addBtn = document.getElementById('addListItemBtn');
  var addForm = document.getElementById('listAddForm');
  var addText = document.getElementById('listAddText');
  var addMedia = document.getElementById('listAddMedia');
  var addMediaName = document.getElementById('listAddMediaName');
  var addConfirm = document.getElementById('listAddConfirm');
  var addCancel = document.getElementById('listAddCancel');

  var editing = false;
  var pendingFile = null;

  function render() {
    var list = LoveStore.loveList.list();
    listEl.innerHTML = '';
    list.forEach(function (item) {
      var done = !!item.done;
      var row = document.createElement('div');
      row.className = 'cike';
      row.setAttribute('data-id', item.id);
      row.innerHTML =
        '<button class="love-check' +
        (done ? ' com' : '') +
        '" type="button" data-toggle="' +
        LoveStore.escapeHtml(item.id) +
        '" title="' +
        (done ? '标记为未完成' : '标记为已完成') +
        '" aria-pressed="' +
        (done ? 'true' : 'false') +
        '">' +
        CHECK_SVG +
        '</button>' +
        '<span class="' +
        (done ? 'success' : 'unfinished') +
        '">' +
        LoveStore.escapeHtml(item.text) +
        '</span>' +
        '<button class="love-del" type="button" data-delete="' +
        LoveStore.escapeHtml(item.id) +
        '" title="删除" aria-label="删除">×</button>';
      listEl.appendChild(row);

      if (item.mediaId) {
        var mediaWrap = document.createElement('div');
        mediaWrap.className = 'love-row-media';
        var media;
        if (item.mediaKind === 'video') {
          media = document.createElement('video');
          media.controls = true;
          media.playsInline = true;
          media.preload = 'metadata';
        } else {
          media = document.createElement('img');
          media.alt = item.text || '图片';
        }
        media.setAttribute('data-media', item.mediaId);
        mediaWrap.appendChild(media);
        listEl.appendChild(mediaWrap);
      }
    });
    LoveStore.hydrateMedia(listEl);
  }

  function setEditing(next) {
    editing = next;
    card.classList.toggle('is-editing', editing);
    editBtn.textContent = editing ? '完成' : '编辑';
    addBtn.hidden = !editing;
    if (!editing) resetAddForm();
  }

  function resetAddForm() {
    addForm.hidden = true;
    addText.value = '';
    addMedia.value = '';
    addMediaName.textContent = '未选择';
    pendingFile = null;
  }

  editBtn.addEventListener('click', function () {
    setEditing(!editing);
  });

  addBtn.addEventListener('click', function () {
    addForm.hidden = false;
    addText.focus();
  });

  addCancel.addEventListener('click', resetAddForm);

  addMedia.addEventListener('change', function () {
    var file = addMedia.files && addMedia.files[0];
    if (!file) {
      pendingFile = null;
      addMediaName.textContent = '未选择';
      return;
    }
    if (!LoveStore.kindFromType(file.type)) {
      LoveStore.toast('只支持图片或视频文件');
      addMedia.value = '';
      pendingFile = null;
      addMediaName.textContent = '未选择';
      return;
    }
    pendingFile = file;
    addMediaName.textContent = file.name;
  });

  addConfirm.addEventListener('click', async function () {
    var text = addText.value.trim();
    if (!text) {
      LoveStore.toast('先写下想一起完成的事吧');
      addText.focus();
      return;
    }
    var item = {
      id: LoveStore.uid('l'),
      text: text,
      done: false,
      mediaId: null,
      mediaKind: null,
      createdAt: Date.now(),
    };

    if (pendingFile) {
      var kind = LoveStore.kindFromType(pendingFile.type);
      if (!kind) {
        LoveStore.toast('只支持图片或视频文件');
        return;
      }
      addConfirm.disabled = true;
      try {
        item.mediaId = await LoveStore.saveMedia(pendingFile);
        item.mediaKind = kind;
      } catch (error) {
        LoveStore.toast('文件保存失败，请换个文件再试');
        addConfirm.disabled = false;
        return;
      }
      addConfirm.disabled = false;
    }

    var list = LoveStore.loveList.list();
    list.push(item);
    LoveStore.loveList.save(list);
    resetAddForm();
    render();
    LoveStore.toast('已添加到恋爱列表');
  });

  addText.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      addConfirm.click();
    }
  });

  listEl.addEventListener('click', function (event) {
    var toggleBtn = event.target.closest('[data-toggle]');
    if (toggleBtn) {
      if (!editing) {
        LoveStore.toast('点击下方「编辑」后就可以打勾完成啦');
        return;
      }
      var toggleId = toggleBtn.getAttribute('data-toggle');
      var list = LoveStore.loveList.list();
      var target = list.find(function (item) {
        return item.id === toggleId;
      });
      if (!target) return;
      target.done = !target.done;
      LoveStore.loveList.save(list);
      render();
      if (target.done) LoveStore.toast('已完成 ✓');
      return;
    }

    var delBtn = event.target.closest('[data-delete]');
    if (delBtn) {
      if (!editing) return;
      var delId = delBtn.getAttribute('data-delete');
      var all = LoveStore.loveList.list();
      var found = all.find(function (item) {
        return item.id === delId;
      });
      if (!found) return;
      if (!window.confirm('确定删除「' + found.text + '」吗？删除后无法恢复。')) return;
      var rest = all.filter(function (item) {
        return item.id !== delId;
      });
      LoveStore.loveList.save(rest);
      if (found.mediaId) LoveStore.deleteMedia(found.mediaId);
      render();
      LoveStore.toast('已删除');
    }
  });

  window.addEventListener('storage', function (event) {
    if (!event.key || event.key === LoveStore.KEYS.list) render();
  });
  window.addEventListener('love:cloud-ready', render);

  render();
})();
