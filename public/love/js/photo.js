/* Love Photo · 相册页 */
(function () {
  'use strict';

  var PAGE_SIZE = 6;
  var HEART_SVG =
    '<svg class="icon" viewBox="0 0 1024 1024" aria-hidden="true"><path fill="currentColor" d="M866.944 256.768c-95.488-95.488-250.496-95.488-345.984 0l-13.312 13.312-9.472-9.472c-93.824-93.824-246.656-100.736-343.68-10.368-101.888 94.976-104.064 254.592-6.4 352.256l13.568 13.568 299.264 299.264c25.728 25.728 67.584 25.728 93.44 0l312.576-312.576c95.488-95.488 95.488-250.368 0-345.984zM335.36 352.64c-20.48 0-40.832 6.016-56.704 18.944a85.4912 85.4912 0 0 0-6.912 126.976c9.984 9.984 9.984 26.24 0 36.224l-3.2 3.2c-8.192 8.192-21.632 8.192-29.952 0-52.608-52.608-57.216-138.496-6.528-192.896 26.112-28.032 61.952-43.52 100.096-43.52 14.08 0 25.6 11.52 25.6 25.6v3.072c0 12.416-9.984 22.4-22.4 22.4z"></path></svg>';

  var grid = document.getElementById('photoGallery');
  var emptyEl = document.getElementById('photoEmpty');
  var loadMoreWrap = document.getElementById('loadMoreWrap');
  var loadMoreBtn = document.getElementById('loadMoreBtn');
  var addBtn = document.getElementById('photoAddBtn');
  var modal = document.getElementById('photoModal');
  var fileInput = document.getElementById('photoFiles');
  var pickList = document.getElementById('photoPickList');
  var dateInput = document.getElementById('photoDate');
  var captionInput = document.getElementById('photoCaption');
  var saveBtn = document.getElementById('photoSaveBtn');
  var lightbox = document.getElementById('photoLightbox');
  var lightboxImg = lightbox.querySelector('img');

  var visibleCount = PAGE_SIZE;
  var picked = []; // { file, previewUrl }
  var saving = false;
  var renderSeq = 0;

  function revokePicked() {
    picked.forEach(function (item) {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    picked = [];
  }

  function renderPickList() {
    pickList.innerHTML = '';
    picked.forEach(function (item) {
      var cell = document.createElement('div');
      cell.className = 'photo-pick__item';
      var media;
      if (item.kind === 'video') {
        media = document.createElement('video');
        media.src = item.previewUrl;
        media.muted = true;
        media.playsInline = true;
      } else {
        media = document.createElement('img');
        media.src = item.previewUrl;
        media.alt = item.file.name;
      }
      var name = document.createElement('span');
      name.textContent = item.file.name;
      cell.appendChild(media);
      cell.appendChild(name);
      pickList.appendChild(cell);
    });
  }

  function closeModal() {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    revokePicked();
    renderPickList();
    fileInput.value = '';
  }

  function openModal() {
    revokePicked();
    renderPickList();
    fileInput.value = '';
    captionInput.value = '';
    dateInput.value = LoveStore.todayStr();
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function openLightbox(src) {
    lightboxImg.src = src;
    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
  }

  function closeLightbox() {
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
  }

  function updateLoadMore(total) {
    if (!total) {
      loadMoreWrap.hidden = true;
      return;
    }
    loadMoreWrap.hidden = false;
    if (visibleCount >= total) {
      loadMoreBtn.disabled = true;
      loadMoreBtn.innerHTML = HEART_SVG + ' 暂无更多数据';
    } else {
      loadMoreBtn.disabled = false;
      loadMoreBtn.textContent = '加载更多';
    }
  }

  function createCard(photo, index) {
    var caption = photo.caption || '';
    var card = document.createElement('div');
    card.className = 'img_card col-lg-4 col-md-6 photo-item';
    card.setAttribute('data-id', photo.id);

    var media;
    if (photo.kind === 'video') {
      media = document.createElement('video');
      media.setAttribute('data-media', photo.mediaId);
      media.controls = true;
      media.playsInline = true;
      media.preload = 'metadata';
    } else {
      media = document.createElement('img');
      media.className = 'spotlight';
      media.setAttribute('data-media', photo.mediaId);
      media.alt = caption || '照片';
      media.loading = 'lazy';
    }

    var loveImg = document.createElement('div');
    loveImg.className = 'love_img';
    loveImg.appendChild(media);

    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'tile-delete';
    del.setAttribute('data-delete', photo.id);
    del.title = '删除';
    del.setAttribute('aria-label', '删除');
    del.textContent = '×';
    loveImg.appendChild(del);

    var words = document.createElement('div');
    words.className = 'words';
    if (caption) words.title = caption;
    var date = document.createElement('i');
    date.textContent = photo.date || '';
    var text = document.createElement('span');
    text.textContent = caption;
    words.appendChild(date);
    words.appendChild(text);
    loveImg.appendChild(words);

    card.appendChild(loveImg);

    setTimeout(function () {
      card.classList.add('show');
    }, Math.min(index * 90, 540));
    return card;
  }

  function render() {
    var seq = ++renderSeq;
    var all = LoveStore.photos.list();
    var total = all.length;
    var slice = all.slice(0, visibleCount);

    grid.innerHTML = '';
    emptyEl.hidden = total !== 0;
    updateLoadMore(total);

    if (!total) return;

    slice.forEach(function (photo, index) {
      grid.appendChild(createCard(photo, index));
    });

    LoveStore.hydrateMedia(grid).then(function () {
      if (seq !== renderSeq) return;
    });
  }

  async function savePhotos() {
    if (saving) return;
    if (!picked.length) {
      LoveStore.toast('请先选择图片或视频');
      return;
    }
    saving = true;
    saveBtn.disabled = true;
    var date = dateInput.value || LoveStore.todayStr();
    var caption = captionInput.value.trim();
    var list = LoveStore.photos.list();
    var added = 0;

    for (var i = 0; i < picked.length; i += 1) {
      var item = picked[i];
      try {
        var mediaId = await LoveStore.saveMedia(item.file);
        var name = item.file.name.replace(/\.[^.]+$/, '');
        list.unshift({
          id: LoveStore.uid('p'),
          mediaId: mediaId,
          kind: item.kind,
          caption: caption || name,
          date: date,
          createdAt: Date.now() + i,
        });
        added += 1;
      } catch (error) {
        LoveStore.toast('「' + item.file.name + '」保存失败，可能是浏览器存储空间不足');
      }
    }

    try {
      LoveStore.photos.save(list);
    } catch (e) {
      LoveStore.toast('保存失败：浏览器存储空间可能不足');
    }

    saving = false;
    saveBtn.disabled = false;

    if (added > 0) {
      visibleCount = Math.max(PAGE_SIZE, visibleCount);
      closeModal();
      render();
      LoveStore.toast('已添加 ' + added + ' 个瞬间');
    }
  }

  /* ---------- 事件绑定 ---------- */
  if (addBtn) addBtn.addEventListener('click', openModal);
  saveBtn.addEventListener('click', savePhotos);

  modal.addEventListener('click', function (event) {
    if (event.target.closest('[data-photo-close]')) closeModal();
  });

  fileInput.addEventListener('change', function () {
    var files = Array.prototype.slice.call(fileInput.files || []);
    var rejected = 0;
    files.forEach(function (file) {
      var kind = LoveStore.kindFromType(file.type);
      if (!kind) {
        rejected += 1;
        return;
      }
      picked.push({ file: file, kind: kind, previewUrl: URL.createObjectURL(file) });
    });
    if (rejected > 0) LoveStore.toast('已忽略 ' + rejected + ' 个不支持的文件');
    fileInput.value = '';
    renderPickList();
  });

  loadMoreBtn.addEventListener('click', function () {
    visibleCount += PAGE_SIZE;
    render();
  });

  grid.addEventListener('click', function (event) {
    var delBtn = event.target.closest('[data-delete]');
    if (delBtn) {
      event.stopPropagation();
      var id = delBtn.getAttribute('data-delete');
      var list = LoveStore.photos.list();
      var target = list.find(function (item) {
        return item.id === id;
      });
      if (!target) return;
      if (!window.confirm('确定删除这个瞬间吗？删除后无法恢复。')) return;
      var rest = list.filter(function (item) {
        return item.id !== id;
      });
      LoveStore.photos.save(rest);
      LoveStore.deleteMedia(target.mediaId);
      LoveStore.toast('已删除');
      render();
      return;
    }
    var img = event.target.closest('img.spotlight');
    if (img && img.src) openLightbox(img.src);
  });

  lightbox.addEventListener('click', closeLightbox);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      if (lightbox.classList.contains('is-open')) closeLightbox();
      if (modal.classList.contains('is-open')) closeModal();
    }
  });

  window.addEventListener('storage', function (event) {
    if (!event.key || event.key === LoveStore.KEYS.photos) render();
  });
  window.addEventListener('love:cloud-ready', render);

  render();
})();
