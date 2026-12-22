import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Disc3, ListMusic, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import LiquidSurface from './LiquidSurface.jsx';
import {
  getTracks,
  nextTrack,
  prevTrack,
  seekTo,
  selectTrack,
  togglePlay,
  usePlayerState,
} from '../audio/playerStore.js';
import './MusicButton.css';

const formatTime = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const rest = String(whole % 60).padStart(2, '0');
  return `${minutes}:${rest}`;
};

export default function MusicButton({ onOpenFull = null }) {
  const [open, setOpen] = useState(false);
  const [titleOverflow, setTitleOverflow] = useState(false);
  const { index, playing, time, duration, error } = usePlayerState();
  const playlist = getTracks();
  const track = playlist[index] || null;
  const rootRef = useRef(null);
  const panelRef = useRef(null);
  const titleRef = useRef(null);
  const listRef = useRef(null);
  const clickTimerRef = useRef(null);
  const panelId = `music-panel-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;

  useEffect(() => {
    const closePanel = () => setOpen(false);
    window.addEventListener('sardine:close-music', closePanel);
    return () => {
      window.removeEventListener('sardine:close-music', closePanel);
      clearTimeout(clickTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    window.dispatchEvent(new Event('sardine:background-pause'));
    return () => window.dispatchEvent(new Event('sardine:background-resume'));
  }, [open]);

  useLayoutEffect(() => {
    const checkTitle = () => {
      const el = titleRef.current;
      if (!el) return;
      setTitleOverflow(el.scrollWidth > el.clientWidth + 1);
    };
    const frame = requestAnimationFrame(checkTitle);
    window.addEventListener('resize', checkTitle);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', checkTitle);
    };
  }, [track?.title, open]);

  // 歌单自动把当前曲目滚动到可见区域
  useLayoutEffect(() => {
    if (!open || !listRef.current) return;
    const active = listRef.current.querySelector('[data-active="true"]');
    if (!active) return;
    const box = listRef.current;
    const top = active.offsetTop - box.clientHeight / 2 + active.clientHeight / 2;
    box.scrollTo({
      top: Math.max(0, top),
      behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }, [open, index]);

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const panel = panelRef.current;
    const previous = document.activeElement;
    const first = panel?.querySelector('button:not([disabled]), input:not([disabled]), [href]');
    first?.focus({ preventScroll: true });

    return () => {
      if (panel?.contains(document.activeElement)) {
        previous?.focus?.({ preventScroll: true });
      }
    };
  }, [open]);

  const toggleOpen = () => setOpen((value) => !value);

  const handleToggleClick = (event) => {
    if (!onOpenFull) {
      toggleOpen();
      return;
    }
    clearTimeout(clickTimerRef.current);
    if (event.detail >= 2) {
      setOpen(false);
      onOpenFull();
      return;
    }
    clickTimerRef.current = window.setTimeout(toggleOpen, 230);
  };

  const seek = (event) => {
    const next = Math.min(safeDuration, Math.max(0, Number(event.target.value)));
    if (!Number.isFinite(next)) return;
    seekTo(next);
  };

  return (
    <div className={`music-button ${playing ? 'is-playing' : ''}`} ref={rootRef}>
      <button
        className="music-toggle"
        type="button"
        aria-label={open ? '关闭音乐播放器' : '打开音乐播放器'}
        aria-controls={panelId}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={onOpenFull ? '单击展开播放 · 双击进入沉浸播放器' : undefined}
        onClick={handleToggleClick}
      >
        <span className="music-toggle__glass" aria-hidden="true" />
        <Disc3 size={18} strokeWidth={1.8} aria-hidden="true" />
      </button>

      <LiquidSurface
        surfaceRef={panelRef}
        id={panelId}
        className={`music-panel ${open ? 'is-open' : ''}`}
        cornerRadius={24}
        role="dialog"
        ariaLabel="音乐播放器"
        ariaHidden={open ? undefined : true}
      >
        {track ? (
          <div className="music-player">
            <div className="music-player__top">
              <div className="music-player__cover">
                <img src={track.cover} alt="" width="720" height="720" />
              </div>
              <div className="music-player__info">
                <strong
                  ref={titleRef}
                  className={`music-player__title ${titleOverflow ? 'is-marquee' : ''}`}
                  title={track.title}
                >
                  {titleOverflow ? (
                    <span className="music-player__marquee">
                      <span className="music-player__marquee-track">{track.title}</span>
                      <span className="music-player__marquee-track" aria-hidden="true">
                        {track.title}
                      </span>
                    </span>
                  ) : (
                    track.title
                  )}
                </strong>
                <small>{track.artist}</small>
                <div className="music-player__controls">
                  <button
                    className="music-player__skip"
                    type="button"
                    aria-label="上一曲"
                    title="上一曲"
                    onClick={prevTrack}
                  >
                    <SkipBack size={15} strokeWidth={2} fill="currentColor" aria-hidden="true" />
                  </button>
                  <button
                    className="music-player__play"
                    type="button"
                    aria-label={playing ? '暂停' : '播放'}
                    onClick={togglePlay}
                  >
                    {playing ? (
                      <Pause size={16} strokeWidth={2.2} aria-hidden="true" />
                    ) : (
                      <Play size={16} strokeWidth={2.2} aria-hidden="true" fill="currentColor" />
                    )}
                  </button>
                  <button
                    className="music-player__skip"
                    type="button"
                    aria-label="下一曲"
                    title="下一曲"
                    onClick={nextTrack}
                  >
                    <SkipForward size={15} strokeWidth={2} fill="currentColor" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            <div className="music-player__seek">
              <span>{formatTime(time)}</span>
              <input
                className="music-player__range"
                type="range"
                min="0"
                max={safeDuration}
                step="0.1"
                value={Math.min(time, safeDuration)}
                style={{
                  '--range-progress': safeDuration
                    ? `${Math.min(100, (Math.min(time, safeDuration) / safeDuration) * 100)}%`
                    : '0%',
                }}
                aria-label="播放进度"
                onChange={seek}
              />
              <span>{formatTime(safeDuration)}</span>
            </div>

            {error ? (
              <p className="music-player__error" role="alert">
                无法播放这首歌，请检查音频资源或网络。
              </p>
            ) : null}

            <div className="music-player__playlist">
              <span className="music-player__playlist-title">
                <ListMusic size={13} strokeWidth={1.9} aria-hidden="true" />
                播放目录 · {playlist.length} 首
              </span>
              <div className="music-player__playlist-list" ref={listRef}>
                {playlist.map((item, i) => (
                  <button
                    type="button"
                    key={`${item.src}-${i}`}
                    className={`music-player__playlist-item ${i === index ? 'is-active' : ''}`}
                    data-active={i === index ? 'true' : undefined}
                    aria-current={i === index ? 'true' : undefined}
                    onClick={() => selectTrack(i)}
                  >
                    <span className="music-player__playlist-num">
                      {i === index && playing ? (
                        <span className="music-player__bars" aria-hidden="true"><i /><i /><i /></span>
                      ) : (
                        String(i + 1).padStart(2, '0')
                      )}
                    </span>
                    <span className="music-player__playlist-cover">
                      {item.cover ? <img src={item.cover} alt="" loading="lazy" /> : <Disc3 size={13} />}
                    </span>
                    <span className="music-player__playlist-text">
                      <strong>{item.title}</strong>
                      <small>{item.artist}</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="music-panel__empty">
            <Disc3 size={22} strokeWidth={1.5} aria-hidden="true" />
            <p>还没有曲目</p>
          </div>
        )}
      </LiquidSurface>
    </div>
  );
}
