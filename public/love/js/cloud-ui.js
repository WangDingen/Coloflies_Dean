/* 情侣空间 · 云同步状态胶囊与登录面板 */
(function () {
  'use strict';

  function init() {
    var Cloud = window.LoveCloud;
    if (!Cloud || !Cloud.enabled) return;

    var pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'cloud-pill';
    pill.innerHTML = '<span class="cloud-pill__dot"></span><span class="cloud-pill__text">开启同步</span>';
    document.body.appendChild(pill);

    var modal = document.createElement('div');
    modal.className = 'cloud-modal';
    modal.hidden = true;
    modal.innerHTML = [
      '<div class="cloud-card" role="dialog" aria-modal="true" aria-label="跨设备云同步">',
      '  <div class="cloud-card__head"><h2>跨设备云同步</h2><button type="button" class="cloud-card__close" aria-label="关闭">×</button></div>',
      '  <div class="cloud-card__body">',
      '    <div class="cloud-view cloud-view--login">',
      '      <p class="cloud-card__desc">登录云端后，Coloflies 与 Dean 在手机、电脑上看到的点点滴滴、Love Photo、Love List 和地图相册都是同一份。</p>',
      '      <div class="cloud-tabs"><button type="button" data-channel="phone" class="is-active">手机号</button><button type="button" data-channel="email">邮箱</button></div>',
      '      <div class="cloud-step cloud-step--account">',
      '        <div class="cloud-field"><label class="cloud-label">手机号</label><input class="cloud-account" type="tel" inputmode="numeric" autocomplete="tel" placeholder="请输入 11 位手机号"></div>',
      '        <button type="button" class="cloud-btn cloud-getcode" style="width:100%">获取验证码</button>',
      '      </div>',
      '      <div class="cloud-step cloud-step--code" hidden>',
      '        <div class="cloud-field"><label>验证码</label><input class="cloud-token" type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="输入收到的验证码"></div>',
      '        <div class="cloud-actions"><button type="button" class="cloud-btn cloud-btn--ghost cloud-resend">重新获取</button><button type="button" class="cloud-btn cloud-verify">登录并同步</button></div>',
      '      </div>',
      '      <p class="cloud-msg"></p>',
      '      <div class="cloud-tip">只需在每台设备验证一次；之后照片、视频与文字会自动同步。</div>',
      '    </div>',
      '    <div class="cloud-view cloud-view--done" hidden>',
      '      <div class="cloud-status"><span>已连接云端，两人共享同一份相册</span></div>',
      '      <div class="cloud-actions"><button type="button" class="cloud-btn cloud-btn--ghost cloud-sync-now">立即同步</button><button type="button" class="cloud-btn cloud-btn--ghost cloud-signout">退出云同步</button></div>',
      '      <p class="cloud-msg"></p>',
      '      <div class="cloud-tip">退出后本机数据仍保留，重新登录即可继续同步。</div>',
      '    </div>',
      '  </div>',
      '</div>',
    ].join('');
    document.body.appendChild(modal);

    var textEl = pill.querySelector('.cloud-pill__text');
    var msgEl = modal.querySelector('.cloud-msg');
    var channel = 'phone';
    var codeSent = false;

    function setMessage(msg, ok) {
      msgEl.textContent = msg || '';
      msgEl.classList.toggle('is-ok', !!ok);
    }

    function renderStatus(status) {
      pill.classList.remove('is-online', 'is-syncing', 'is-error');
      if (status === 'signed-in' || status === 'synced' || status === 'merged') {
        pill.classList.add('is-online');
        textEl.textContent = '云端已同步';
      } else if (status === 'syncing') {
        pill.classList.add('is-syncing');
        textEl.textContent = '同步中…';
      } else if (status === 'error') {
        pill.classList.add('is-error');
        textEl.textContent = '同步异常';
      } else {
        textEl.textContent = '开启同步';
      }
      var signed = !!Cloud.getSession();
      modal.querySelector('.cloud-view--login').hidden = signed;
      modal.querySelector('.cloud-view--done').hidden = !signed;
    }

    Cloud.onStatus(renderStatus);
    renderStatus(Cloud.getSession() ? 'signed-in' : 'signed-out');

    function openModal() {
      modal.hidden = false;
      setMessage('');
    }
    function closeModal() {
      modal.hidden = true;
    }

    pill.addEventListener('click', openModal);
    modal.querySelector('.cloud-card__close').addEventListener('click', closeModal);
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal();
    });

    modal.querySelectorAll('.cloud-tabs button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        channel = btn.getAttribute('data-channel');
        modal.querySelectorAll('.cloud-tabs button').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        var label = modal.querySelector('.cloud-label');
        var input = modal.querySelector('.cloud-account');
        label.textContent = channel === 'phone' ? '手机号' : '邮箱';
        input.type = channel === 'phone' ? 'tel' : 'email';
        input.placeholder = channel === 'phone' ? '请输入 11 位手机号' : '请输入邮箱';
        input.value = '';
        codeSent = false;
        modal.querySelector('.cloud-step--account').hidden = false;
        modal.querySelector('.cloud-step--code').hidden = true;
        setMessage('');
      });
    });

    async function sendCode() {
      var value = modal.querySelector('.cloud-account').value.trim();
      if (channel === 'phone' && !/^1\d{10}$/.test(value)) {
        setMessage('请输入正确的 11 位手机号');
        return;
      }
      if (channel === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        setMessage('请输入正确的邮箱地址');
        return;
      }
      var btn = modal.querySelector('.cloud-getcode');
      btn.disabled = true;
      setMessage('正在发送验证码…');
      try {
        await Cloud.sendCode(channel, value);
        codeSent = true;
        modal.querySelector('.cloud-step--account').hidden = true;
        modal.querySelector('.cloud-step--code').hidden = false;
        modal.querySelector('.cloud-token').focus();
        setMessage('验证码已发送', true);
      } catch (err) {
        setMessage(err.message || '发送失败，请稍后重试');
      } finally {
        btn.disabled = false;
      }
    }

    modal.querySelector('.cloud-getcode').addEventListener('click', sendCode);
    modal.querySelector('.cloud-resend').addEventListener('click', function () {
      codeSent = false;
      modal.querySelector('.cloud-step--code').hidden = true;
      modal.querySelector('.cloud-step--account').hidden = false;
      setMessage('请重新获取验证码');
    });

    modal.querySelector('.cloud-verify').addEventListener('click', async function () {
      var btn = this;
      if (!codeSent) {
        setMessage('请先获取验证码');
        return;
      }
      var token = modal.querySelector('.cloud-token').value.trim();
      if (!token) {
        setMessage('请输入验证码');
        return;
      }
      btn.disabled = true;
      setMessage('正在登录并同步…');
      try {
        await Cloud.verifyCode(token);
        await Cloud.syncNow();
        window.dispatchEvent(new Event('love:cloud-ready'));
        setMessage('已登录，开始跨设备同步', true);
        renderStatus('synced');
      } catch (err) {
        setMessage(err.message || '登录失败，请重试');
      } finally {
        btn.disabled = false;
      }
    });

    modal.querySelector('.cloud-sync-now').addEventListener('click', async function () {
      var btn = this;
      btn.disabled = true;
      setMessage('正在同步…');
      try {
        await Cloud.syncNow();
        window.dispatchEvent(new Event('love:cloud-ready'));
        setMessage('同步完成', true);
      } catch (err) {
        setMessage(err.message || '同步失败');
      } finally {
        btn.disabled = false;
      }
    });

    modal.querySelector('.cloud-signout').addEventListener('click', async function () {
      await Cloud.signOut();
      setMessage('已退出云同步', true);
      renderStatus('signed-out');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
