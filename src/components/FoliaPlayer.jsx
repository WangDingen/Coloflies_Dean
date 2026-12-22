import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Disc3,
  Image as ImageIcon,
  ListMusic,
  Music2,
  Palette,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Upload,
  X,
} from 'lucide-react';
import {
  getTracks,
  nextTrack,
  prevTrack,
  seekTo,
  selectTrack,
  togglePlay,
  usePlayerState,
} from '../audio/playerStore.js';
import './FoliaPlayer.css';

const formatTime = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

export const parseLrc = (text) => {
  const lines = [];
  for (const raw of text.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    const content = raw.replace(/\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/g, '').trim();
    if (!content) continue;
    if (stamps.length) {
      for (const stamp of stamps) {
        const minutes = Number(stamp[1]);
        const seconds = Number(stamp[2]);
        const fraction = Number(`0.${stamp[3] || '0'}`);
        lines.push({ time: minutes * 60 + seconds + fraction, text: content });
      }
    } else {
      lines.push({ time: null, text: content });
    }
  }
  return lines.sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity));
};

const BG_MODES = [
  { key: 'cover', label: '歌曲照片' },
  { key: 'color', label: '纯色' },
  { key: 'image', label: '自定义图片' },
];

const COLOR_PRESETS = [
  '#0d1930', '#101828', '#1d1636', '#3a1c2e',
  '#0d2626', '#2b1c12', '#1a2634', '#241b2e',
];

const storageGet = (key, fallback) => {
  try {
    return localStorage.getItem(key) || fallback;
  } catch (_) {
    return fallback;
  }
};

const storageSet = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch (_) {
    // 存储空间不足时静默忽略，不影响播放
  }
};

/**
 * 装饰性频谱。全局共用的 audio 元素不能被 Web Audio 接管
 * （一旦接管，AudioContext 挂起或关闭时主页播放会静音），
 * 所以这里用程序化波形还原流光主题的金色频谱观感。
 */
function useVisualizer(active) {
  const canvasRef = useRef(null);
  useEffect(() => {
    if (!active) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    let raf = 0;
    let phase = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      raf = requestAnimationFrame(draw);
      phase += 0.045;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);
      const bars = 48;
      const barW = w / bars;
      for (let i = 0; i < bars; i += 1) {
        const wave =
          Math.abs(Math.sin(phase * 0.9 + i * 0.37)) * 0.55 +
          Math.abs(Math.cos(phase * 0.52 + i * 0.19)) * 0.3 +
          Math.abs(Math.sin(phase * 1.7 + i * 0.08)) * 0.15;
        const value = 0.12 + wave * 0.8;
        const barH = Math.max(2, value * h * 0.8);
        const x = i * barW;
        const grad = ctx.createLinearGradient(0, h - barH, 0, h);
        grad.addColorStop(0, 'rgba(245, 206, 122, 0.55)');
        grad.addColorStop(1, 'rgba(245, 206, 122, 0.04)');
        ctx.fillStyle = grad;
        ctx.fillRect(x + 1, h - barH, Math.max(1, barW - 2), barH);
      }
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [active]);
  return canvasRef;
}

export default function FoliaPlayer({ onExit }) {
  const tracks = getTracks();
  const { index, playing, time, duration, error } = usePlayerState();
  const [showCover, setShowCover] = useState(false);
  const [lyrics, setLyrics] = useState([]);

  const [panel, setPanel] = useState(null); // 'playlist' | 'settings' | null
  const [bgMode, setBgMode] = useState(() => storageGet('folia-bg-mode', 'cover'));
  const [bgColor, setBgColor] = useState(() => storageGet('folia-bg-color', '#0d1930'));
  const [bgImage, setBgImage] = useState(() => storageGet('folia-bg-image', ''));
  const [imageError, setImageError] = useState(false);
  const fileInputRef = useRef(null);

  const visualizerRef = useVisualizer(true);

  const track = tracks[index] || null;
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;

  useEffect(() => { storageSet('folia-bg-mode', bgMode); }, [bgMode]);
  useEffect(() => { storageSet('folia-bg-color', bgColor); }, [bgColor]);
  useEffect(() => { storageSet('folia-bg-image', bgImage); }, [bgImage]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        if (panel) setPanel(null);
        else onExit?.();
        return;
      }
      if (event.code === 'Space' && event.target.tagName !== 'INPUT' && event.target.tagName !== 'BUTTON') {
        event.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onExit, panel]);

  useEffect(() => {
    if (!track?.lrc) {
      setLyrics(track?.lyrics?.map((text) => ({ time: null, text })) || []);
      return undefined;
    }
    let cancelled = false;
    fetch(track.lrc)
      .then((res) => {
        if (!res.ok) throw new Error('lyrics failed');
        return res.text();
      })
      .then((text) => {
        if (!cancelled) setLyrics(parseLrc(text));
      })
      .catch(() => {
        if (!cancelled) setLyrics(track.lyrics?.map((text) => ({ time: null, text })) || []);
      });
    return () => { cancelled = true; };
  }, [track]);

  useEffect(() => {
    setShowCover(false);
  }, [index]);

  const activeLine = useMemo(() => {
    if (!lyrics.length) return -1;
    let current = -1;
    for (let i = 0; i < lyrics.length; i += 1) {
      if (lyrics[i].time === null) continue;
      if (time >= lyrics[i].time) current = i;
      else break;
    }
    return current;
  }, [time, lyrics]);

  const changeTrack = (delta) => {
    if (delta > 0) nextTrack();
    else prevTrack();
  };

  const seek = (event) => {
    if (!safeDuration) return;
    const next = Math.min(safeDuration, Math.max(0, Number(event.target.value)));
    seekTo(next);
  };

  const handlePickImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 1600;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        setBgImage(dataUrl);
        setBgMode('image');
        setImageError(false);
      };
      img.onerror = () => setImageError(true);
      img.src = reader.result;
    };
    reader.onerror = () => setImageError(true);
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const hasTimedLyrics = lyrics.some((line) => line.time !== null);
  const currentLine = activeLine >= 0 ? lyrics[activeLine] : null;
  const prevLine = activeLine > 0 ? lyrics[activeLine - 1] : null;
  const nextLine = activeLine >= 0 && activeLine < lyrics.length - 1 ? lyrics[activeLine + 1] : null;
  const lineProgress = (() => {
    if (!currentLine || currentLine.time === null || !nextLine || nextLine.time === null) return 0;
    const span = nextLine.time - currentLine.time;
    return span > 0 ? Math.min(1, Math.max(0, (time - currentLine.time) / span)) : 0;
  })();

  const renderLyrics = () => {
    if (!track) return <p className="folia-lyric-empty">music/ 文件夹里还没有曲目</p>;
    if (!lyrics.length) {
      return (
        <div className="folia-lyric-empty">
          <p>{track.title}</p>
          <small>暂无歌词，静静听吧</small>
        </div>
      );
    }
    if (!hasTimedLyrics) {
      return <p className="folia-lyric-static">{lyrics[0]?.text}</p>;
    }
    const chars = currentLine ? [...currentLine.text] : [...track.title];
    const litCount = Math.floor(chars.length * lineProgress);
    return (
      <div className="folia-lumi-lyrics">
        {prevLine ? <p className="folia-lumi-lyrics__prev">{prevLine.text}</p> : null}
        <p className="folia-lumi-lyrics__current">
          {chars.map((char, i) => (
            <span key={`${i}-${char}`} className={i <= litCount ? 'is-lit' : ''}>{char}</span>
          ))}
        </p>
        <p className="folia-lumi-lyrics__translation">{track.translation || ' '}</p>
        {nextLine ? <p className="folia-lumi-lyrics__next">{nextLine.text}</p> : null}
      </div>
    );
  };

  const backgroundStyle = (() => {
    if (bgMode === 'color') return { backgroundColor: bgColor };
    if (bgMode === 'image' && bgImage) return { backgroundImage: `url("${bgImage}")` };
    if (track?.cover) return { backgroundImage: `url("${track.cover}")` };
    return {};
  })();
  const backgroundKind = bgMode === 'color'
    ? 'folia-bg-layer--color'
    : (bgMode === 'image' && bgImage) || track?.cover
      ? 'folia-bg-layer--image'
      : 'folia-bg-layer--color';

  return (
    <div className={`folia-player folia-player--lumi ${playing ? 'is-playing' : ''}`} role="dialog" aria-label="沉浸式音乐播放器">
      <div className="folia-player__bg" aria-hidden="true">
        <div className={`folia-bg-layer ${backgroundKind}`} style={backgroundStyle} />
        <div className="folia-bg-veil" />
        <div className="folia-glow folia-glow--a" />
        <div className="folia-glow folia-glow--b" />
        <div className="folia-geometry">
          <span className="folia-geometry__circle folia-geometry__circle--1" />
          <span className="folia-geometry__circle folia-geometry__circle--2" />
          <span className="folia-geometry__triangle" />
          <span className="folia-geometry__ring folia-geometry__ring--1" />
          <span className="folia-geometry__ring folia-geometry__ring--2" />
        </div>
        <canvas className="folia-visualizer" ref={visualizerRef} />
      </div>

      <header className="folia-topbar">
        <button className="folia-topbar__back" type="button" onClick={onExit}>
          <ArrowLeft size={18} strokeWidth={1.9} aria-hidden="true" />
          <span>返回小窝</span>
        </button>
        <span className="folia-topbar__tag">流光 · Lumi</span>
      </header>

      <div className="folia-stage">
        <div className="folia-stage__meta">
          <Music2 size={14} strokeWidth={1.8} aria-hidden="true" />
          <span>{track ? `${track.title} · ${track.artist || ''}` : 'Folia'}</span>
        </div>
        {renderLyrics()}
        {error ? <p className="folia-error" role="alert">音频加载失败，请检查 music/ 文件夹中的文件。</p> : null}
        {showCover && track?.cover ? (
          <div className="folia-cover-pop">
            <img src={track.cover} alt="专辑封面" />
            <span>{track.title}</span>
          </div>
        ) : null}
      </div>

      {panel ? (
        <div className="folia-panel-backdrop" onClick={() => setPanel(null)} aria-hidden="true" />
      ) : null}

      {panel === 'playlist' ? (
        <section className="folia-drawer folia-playlist" aria-label="播放目录">
          <div className="folia-drawer__head">
            <div>
              <ListMusic size={16} strokeWidth={1.8} aria-hidden="true" />
              <h3>播放目录</h3>
              <small>{tracks.length} 首曲目</small>
            </div>
            <button type="button" onClick={() => setPanel(null)} aria-label="关闭播放目录"><X size={16} /></button>
          </div>
          <div className="folia-playlist__list">
            {tracks.length ? tracks.map((item, i) => (
              <button
                type="button"
                key={`${item.src}-${i}`}
                className={`folia-playlist__item ${i === index ? 'is-active' : ''}`}
                onClick={() => selectTrack(i)}
              >
                <span className="folia-playlist__cover">
                  {item.cover ? <img src={item.cover} alt="" /> : <Music2 size={16} />}
                </span>
                <span className="folia-playlist__info">
                  <strong>{item.title}</strong>
                  <small>{item.artist}</small>
                </span>
                <span className="folia-playlist__state">
                  {i === index && playing ? <span className="folia-bars"><i /><i /><i /></span> : <span className="folia-playlist__num">{String(i + 1).padStart(2, '0')}</span>}
                </span>
              </button>
            )) : <p className="folia-playlist__empty">music/ 文件夹里还没有曲目</p>}
          </div>
        </section>
      ) : null}

      {panel === 'settings' ? (
        <section className="folia-drawer folia-settings" aria-label="界面设置">
          <div className="folia-drawer__head">
            <div>
              <Palette size={16} strokeWidth={1.8} aria-hidden="true" />
              <h3>界面设置</h3>
              <small>自定义播放器背景</small>
            </div>
            <button type="button" onClick={() => setPanel(null)} aria-label="关闭界面设置"><X size={16} /></button>
          </div>
          <div className="folia-settings__body">
            <div className="folia-settings__row">
              <label>背景模式</label>
              <div className="folia-segmented" role="group" aria-label="背景模式">
                {BG_MODES.map((mode) => (
                  <button
                    type="button"
                    key={mode.key}
                    className={bgMode === mode.key ? 'is-active' : ''}
                    onClick={() => {
                      setBgMode(mode.key);
                      if (mode.key === 'image' && !bgImage) fileInputRef.current?.click();
                    }}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {bgMode === 'cover' ? (
              <p className="folia-settings__hint">默认使用当前歌曲的封面照片作为全屏背景，切歌时自动跟随变化。</p>
            ) : null}

            {bgMode === 'color' ? (
              <div className="folia-settings__row folia-settings__row--stack">
                <label htmlFor="folia-bg-color">背景颜色</label>
                <div className="folia-color-row">
                  <input
                    id="folia-bg-color"
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    aria-label="选择背景颜色"
                  />
                  <span className="folia-color-value">{bgColor.toUpperCase()}</span>
                  <div className="folia-swatches">
                    {COLOR_PRESETS.map((color) => (
                      <button
                        type="button"
                        key={color}
                        className={bgColor.toLowerCase() === color ? 'is-active' : ''}
                        style={{ backgroundColor: color }}
                        onClick={() => setBgColor(color)}
                        aria-label={`使用颜色 ${color}`}
                        title={color}
                      >
                        {bgColor.toLowerCase() === color ? <Check size={12} /> : null}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {bgMode === 'image' ? (
              <div className="folia-settings__row folia-settings__row--stack">
                <label>背景图片</label>
                <div className="folia-image-row">
                  {bgImage ? <img className="folia-image-preview" src={bgImage} alt="当前背景图片" /> : (
                    <span className="folia-image-preview folia-image-preview--empty"><ImageIcon size={20} /></span>
                  )}
                  <div className="folia-image-actions">
                    <button type="button" className="folia-upload-btn" onClick={() => fileInputRef.current?.click()}>
                      <Upload size={14} /> {bgImage ? '更换图片' : '选择图片'}
                    </button>
                    {bgImage ? (
                      <button type="button" className="folia-reset-btn" onClick={() => {
                        setBgImage('');
                        setBgMode('cover');
                      }}>恢复歌曲照片</button>
                    ) : null}
                  </div>
                </div>
                {imageError ? <p className="folia-error">图片读取失败，请换一张试试。</p> : null}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="folia-file-input"
        onChange={handlePickImage}
        aria-label="上传背景图片"
      />

      <footer className="folia-controls folia-controls--lumi">
        <div className="folia-controls__main">
          <button className="folia-play-btn" type="button" onClick={togglePlay} aria-label={playing ? '暂停' : '播放'}>
            {playing ? <Pause size={18} strokeWidth={2.2} fill="currentColor" /> : <Play size={18} strokeWidth={2.2} fill="currentColor" />}
          </button>
          <button
            type="button"
            className={`folia-tool-btn ${panel === 'playlist' ? 'is-active' : ''}`}
            onClick={() => setPanel((p) => (p === 'playlist' ? null : 'playlist'))}
            aria-label="播放目录"
            title="播放目录"
          >
            <ListMusic size={17} />
          </button>
          <button
            type="button"
            className={`folia-tool-btn ${panel === 'settings' ? 'is-active' : ''}`}
            onClick={() => setPanel((p) => (p === 'settings' ? null : 'settings'))}
            aria-label="界面设置"
            title="界面设置"
          >
            <Palette size={17} />
          </button>
          <div className="folia-controls__track">
            <div className="folia-controls__title">
              <strong>{track?.title || '暂无曲目'}</strong>
              <small>{track?.artist}</small>
            </div>
            <div className="folia-controls__seek">
              <span>{formatTime(time)}</span>
              <input
                type="range"
                min="0"
                max={safeDuration}
                step="0.1"
                value={Math.min(time, safeDuration)}
                style={{ '--range-progress': safeDuration ? `${(time / safeDuration) * 100}%` : '0%' }}
                onChange={seek}
                aria-label="播放进度"
              />
              <span>{formatTime(safeDuration)}</span>
            </div>
          </div>
          <div className="folia-controls__actions">
            <button type="button" onClick={() => changeTrack(-1)} aria-label="上一首"><SkipBack size={16} fill="currentColor" /></button>
            <button type="button" onClick={() => changeTrack(1)} aria-label="下一首"><SkipForward size={16} fill="currentColor" /></button>
            {track?.cover ? (
              <button
                type="button"
                className={showCover ? 'is-active' : ''}
                onClick={() => setShowCover((v) => !v)}
                aria-label="显示或隐藏封面"
              >
                <Disc3 size={16} className={playing ? 'is-spin' : ''} />
              </button>
            ) : null}
          </div>
        </div>
      </footer>
    </div>
  );
}
