import { useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Heart, Lock, UserRound } from 'lucide-react';
import LiquidSurface from './LiquidSurface.jsx';
import './LoveLogin.css';

const AUTH_KEY = 'love_space_auth_v1';
const CONFIG_SCRIPT_ID = 'love-space-config';

function loadLoveConfig() {
  if (window.LOVE_SPACE_CONFIG) return Promise.resolve(window.LOVE_SPACE_CONFIG);
  return new Promise((resolve, reject) => {
    const old = document.getElementById(CONFIG_SCRIPT_ID);
    if (old) old.remove();

    const script = document.createElement('script');
    script.id = CONFIG_SCRIPT_ID;
    script.src = `${new URL('love/accounts.js', document.baseURI).href}?v=${Date.now()}`;
    script.async = true;
    script.onload = () => {
      if (window.LOVE_SPACE_CONFIG) resolve(window.LOVE_SPACE_CONFIG);
      else reject(new Error('账号配置为空'));
    };
    script.onerror = () => reject(new Error('账号配置加载失败'));
    document.head.appendChild(script);
  });
}

function readSession() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.username ? parsed : null;
  } catch {
    return null;
  }
}

function accountPasswords(account) {
  if (!account) return [];
  const raw = account.passwords != null ? account.passwords : account.password;
  const list = Array.isArray(raw) ? raw : raw == null ? [] : [raw];
  return list.map((item) => String(item));
}

function findAccount(config, name, pass) {
  const accounts = Array.isArray(config && config.accounts) ? config.accounts : [];
  return accounts.find(
    (account) =>
      account &&
      String(account.username || '').trim() === name &&
      accountPasswords(account).includes(pass),
  );
}

function albumHref(config) {
  const raw =
    config && typeof config.albumUrl === 'string' && config.albumUrl.trim()
      ? config.albumUrl.trim()
      : 'love/index.html';
  try {
    return new URL(raw, document.baseURI).href;
  } catch {
    return new URL('love/index.html', document.baseURI).href;
  }
}

export default function LoveLogin() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [errorKey, setErrorKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState(null);

  useEffect(() => {
    setSession(readSession());
  }, []);

  const fail = (message) => {
    setError(message);
    setErrorKey((key) => key + 1);
    setLoading(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    const name = username.trim();
    const pass = password;
    if (!name || !pass) {
      fail('请输入账号和密码');
      return;
    }
    setLoading(true);
    setError('');
    let config;
    try {
      config = await loadLoveConfig();
    } catch {
      fail('登录配置加载失败，请刷新页面重试');
      return;
    }
    const matched = findAccount(config, name, pass);
    if (!matched) {
      fail('账号或密码错误');
      return;
    }
    try {
      localStorage.setItem(
        AUTH_KEY,
        JSON.stringify({ username: matched.username, at: Date.now() }),
      );
    } catch {
      /* 本地存储不可用时仍允许进入 */
    }
    setSession({ username: matched.username });
    try {
      window.location.assign(albumHref(config));
    } catch {
      fail('无法打开情侣空间，请稍后重试');
    }
  };

  const handleContinue = async () => {
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const config = await loadLoveConfig();
      window.location.assign(albumHref(config));
    } catch {
      window.location.assign(new URL('love/index.html', document.baseURI).href);
    }
  };

  return (
    <section className="page page-us" aria-label="我们">
      <div className="love-login">
        <LiquidSurface className="love-login__card" cornerRadius={32}>
          <span className="love-login__badge" aria-hidden="true">
            <Heart size={24} strokeWidth={2} />
          </span>
          <p className="love-login__eyebrow">OUR LITTLE SPACE</p>
          <h1 className="love-login__title">欢迎来到我们的情侣空间</h1>
          <p className="love-login__lead">
            输入账号和密码，推开门，看看只属于 Coloflies 与 Dean 的小世界。
          </p>

          {session ? (
            <div className="love-login__session">
              <span>
                当前已登录：<strong>{session.username}</strong>
              </span>
              <button
                className="love-login__continue"
                type="button"
                onClick={handleContinue}
                disabled={loading}
              >
                直接进入
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          ) : null}

          <form className="love-login__form" onSubmit={handleSubmit} noValidate>
            <label className="love-login__field">
              <span className="love-login__label">账号</span>
              <span className="love-login__input-wrap">
                <UserRound size={18} strokeWidth={1.9} aria-hidden="true" />
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  placeholder="请输入账号"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  disabled={loading}
                />
              </span>
            </label>

            <label className="love-login__field">
              <span className="love-login__label">密码</span>
              <span className="love-login__input-wrap">
                <Lock size={18} strokeWidth={1.9} aria-hidden="true" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  placeholder="请输入密码"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={loading}
                />
                <button
                  className="love-login__eye"
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? '隐藏密码' : '显示密码'}
                  title={showPassword ? '隐藏密码' : '显示密码'}
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff size={17} strokeWidth={1.9} aria-hidden="true" />
                  ) : (
                    <Eye size={17} strokeWidth={1.9} aria-hidden="true" />
                  )}
                </button>
              </span>
            </label>

            {error ? (
              <p className="love-login__error" role="alert" key={errorKey}>
                {error}
              </p>
            ) : null}

            <button className="love-login__submit" type="submit" disabled={loading}>
              {loading ? '正在验证…' : '进入情侣空间'}
              {loading ? null : <ArrowRight size={18} strokeWidth={2.1} aria-hidden="true" />}
            </button>
          </form>
        </LiquidSurface>
      </div>
    </section>
  );
}
