/* 首页：恋爱计时（从 2026-03-08 13:30 开始） */
(function () {
  'use strict';

  var START = new Date(2026, 2, 8, 13, 30, 0);

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function tick() {
    var tian = document.getElementById('tian');
    if (!tian) return;
    var diff = Math.max(0, Date.now() - START.getTime());
    var totalSeconds = Math.floor(diff / 1000);
    var days = Math.floor(totalSeconds / 86400);
    var hours = Math.floor((totalSeconds % 86400) / 3600);
    var minutes = Math.floor((totalSeconds % 3600) / 60);
    var seconds = totalSeconds % 60;

    tian.textContent = days + '天';
    document.getElementById('shi').textContent = hours + '时';
    document.getElementById('fen').textContent = minutes + '分';
    document.getElementById('miao').textContent = pad2(seconds) + '秒';
  }

  tick();
  setInterval(tick, 1000);
})();
