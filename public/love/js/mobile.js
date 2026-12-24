/* 情侣空间 · 手机端交互增强
 * 1) 把「可视视口」实时写入 CSS 变量：手机放大、软键盘弹出时，悬浮按钮与弹层依然留在屏幕内
 * 2) 地图照片卡片：下滑关闭、左右滑切换同地点多图
 * 3) 大图灯箱：下滑关闭
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var vv = window.visualViewport || null;
  var frame = 0;
  var cache = {};

  function setVar(name, value) {
    if (cache[name] === value) return;
    cache[name] = value;
    root.style.setProperty(name, value);
  }

  function applyViewport() {
    frame = 0;
    var layoutW = window.innerWidth || root.clientWidth || 0;
    var layoutH = window.innerHeight || root.clientHeight || 0;
    var scale = 1;
    var left = 0;
    var top = 0;
    var w = layoutW;
    var h = layoutH;
    if (vv) {
      scale = vv.scale || 1;
      left = vv.offsetLeft || 0;
      top = vv.offsetTop || 0;
      w = vv.width || layoutW;
      h = vv.height || layoutH;
    }
    var right = Math.max(0, layoutW - left - w);
    var bottom = Math.max(0, layoutH - top - h);
    if (Math.abs(right) < 1) right = 0;
    if (Math.abs(bottom) < 1) bottom = 0;
    if (Math.abs(left) < 1) left = 0;
    if (Math.abs(top) < 1) top = 0;

    setVar('--vv-left', Math.round(left) + 'px');
    setVar('--vv-top', Math.round(top) + 'px');
    setVar('--vv-right', Math.round(right) + 'px');
    setVar('--vv-bottom', Math.round(bottom) + 'px');
    setVar('--vv-w', Math.round(w) + 'px');
    setVar('--vv-h', Math.round(h) + 'px');

    var body = document.body;
    if (!body) return;
    var zoomed = scale > 1.05;
    var keyboard = !zoomed && layoutW <= 900 && layoutH - h > 140;
    body.classList.toggle('is-zoomed', zoomed);
    body.classList.toggle('is-keyboard', keyboard);
  }

  function schedule() {
    if (frame) return;
    frame = window.requestAnimationFrame ? window.requestAnimationFrame(applyViewport) : setTimeout(applyViewport, 16);
  }

  if (vv) {
    vv.addEventListener('resize', schedule);
    vv.addEventListener('scroll', schedule);
  }
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', function () {
    setTimeout(schedule, 60);
    setTimeout(schedule, 350);
  });
  window.addEventListener('pageshow', schedule);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', schedule);
  } else {
    schedule();
  }

  /* ---------- 下滑关闭 / 左右切换工具 ---------- */

  function bindDragDismiss(el, closeSelector, onHorizontal) {
    if (!el) return;
    var startX = 0;
    var startY = 0;
    var dx = 0;
    var dy = 0;
    var active = false;
    var dragging = false;

    el.addEventListener(
      'touchstart',
      function (event) {
        if (event.touches.length !== 1) return;
        if (event.target.closest('button, a, input, textarea, select, video')) {
          active = false;
          return;
        }
        /* 灯箱下半屏的详情面板已经向下滚动时，手势让给面板自己滚动 */
        var scroller = event.target.closest ? event.target.closest('.map-lightbox__info') : null;
        if (scroller && scroller.scrollTop > 0) {
          active = false;
          return;
        }
        var t = event.touches[0];
        startX = t.clientX;
        startY = t.clientY;
        dx = 0;
        dy = 0;
        dragging = false;
        active = true;
      },
      { passive: true },
    );

    el.addEventListener(
      'touchmove',
      function (event) {
        if (!active) return;
        var scroller = event.target.closest ? event.target.closest('.map-lightbox__info') : null;
        if (scroller && scroller.scrollTop > 0 && !dragging) {
          active = false;
          return;
        }
        var t = event.touches[0];
        dx = t.clientX - startX;
        dy = t.clientY - startY;
        if (!dragging) {
          if (onHorizontal && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
            dragging = true;
            active = false;
            return;
          }
          if (dy > 10 && dy > Math.abs(dx)) {
            dragging = true;
            el.classList.add('is-dragging');
          } else if (dy < -8) {
            active = false;
            return;
          }
        }
        if (dragging) {
          var offset = Math.max(0, dy);
          el.style.transform = 'translateY(' + offset + 'px)';
          if (event.cancelable) event.preventDefault();
        }
      },
      { passive: false },
    );

    function finish() {
      if (!active && !dragging) return;
      var movedX = dx;
      var movedY = dy;
      var wasDragging = dragging;
      active = false;
      dragging = false;
      el.classList.remove('is-dragging');
      if (el.style.transform) el.style.transform = '';
      if (wasDragging && movedY > 84) {
        var btn = document.querySelector(closeSelector);
        if (btn) btn.click();
        return;
      }
      if (wasDragging && onHorizontal && Math.abs(movedX) > 50 && Math.abs(movedX) > Math.abs(movedY)) {
        onHorizontal(movedX < 0 ? 1 : -1);
      }
    }

    el.addEventListener('touchend', finish, { passive: true });
    el.addEventListener('touchcancel', finish, { passive: true });
  }

  function initMapCard() {
    var card = document.getElementById('mapCard');
    if (!card) return;
    var startX = 0;
    var startY = 0;
    var dx = 0;
    var dy = 0;
    var active = false;
    var dragging = false;

    card.addEventListener(
      'touchstart',
      function (event) {
        if (event.touches.length !== 1) return;
        if (event.target.closest('button, a, input, textarea, select')) {
          active = false;
          return;
        }
        if (card.scrollTop > 0) {
          active = false;
          return;
        }
        var t = event.touches[0];
        startX = t.clientX;
        startY = t.clientY;
        dx = 0;
        dy = 0;
        dragging = false;
        active = true;
      },
      { passive: true },
    );

    card.addEventListener(
      'touchmove',
      function (event) {
        if (!active) return;
        var t = event.touches[0];
        dx = t.clientX - startX;
        dy = t.clientY - startY;
        if (!dragging) {
          if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy)) {
            /* 横向滑动交给切换照片处理 */
            active = false;
            return;
          }
          if (dy > 10 && dy > Math.abs(dx)) {
            dragging = true;
            card.classList.add('is-dragging');
          } else if (dy < -8) {
            active = false;
            return;
          } else {
            return;
          }
        }
        if (dragging) {
          card.style.transform = 'translateY(' + Math.max(0, dy) + 'px)';
          if (event.cancelable) event.preventDefault();
        }
      },
      { passive: false },
    );

    function end() {
      if (!active && !dragging) return;
      var movedX = dx;
      var movedY = dy;
      var wasDragging = dragging;
      active = false;
      dragging = false;
      card.classList.remove('is-dragging');
      if (card.style.transform) card.style.transform = '';
      if (wasDragging && movedY > 88) {
        var closeBtn = document.getElementById('mapCardClose');
        if (closeBtn) closeBtn.click();
        return;
      }
      if (wasDragging && Math.abs(movedX) > 48 && Math.abs(movedX) > Math.abs(movedY)) {
        var thumbs = card.querySelectorAll('#mapCardStrip img');
        if (thumbs.length > 1) {
          var current = -1;
          for (var i = 0; i < thumbs.length; i += 1) {
            if (thumbs[i].classList.contains('is-active')) {
              current = i;
              break;
            }
          }
          if (current < 0) current = 0;
          var next = movedX < 0 ? current + 1 : current - 1;
          if (next >= 0 && next < thumbs.length) thumbs[next].click();
        }
      }
    }

    card.addEventListener('touchend', end, { passive: true });
    card.addEventListener('touchcancel', end, { passive: true });
  }

  function initLightboxes() {
    var photo = document.getElementById('photoLightbox');
    if (photo && !photo.__loveSwipe) {
      photo.__loveSwipe = true;
      bindDragDismiss(photo, '#photoLightbox');
    }
    var mapLb = document.getElementById('mapLightbox');
    if (mapLb && !mapLb.__loveSwipe) {
      mapLb.__loveSwipe = true;
      bindDragDismiss(mapLb, '.map-lightbox__close');
    }
    var momentLb = document.querySelector('.m-lightbox');
    if (momentLb && !momentLb.__loveSwipe) {
      momentLb.__loveSwipe = true;
      bindDragDismiss(momentLb, '.m-lightbox__close');
    }
  }

  function init() {
    applyViewport();
    initMapCard();
    initLightboxes();
    /* 点点滴滴的灯箱是首次点开时才创建的，动态挂载后补绑下滑关闭 */
    if (window.MutationObserver) {
      var observer = new MutationObserver(function () {
        if (document.querySelector('.m-lightbox:not([hidden])')) initLightboxes();
      });
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
