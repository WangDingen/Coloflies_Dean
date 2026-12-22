import { useSyncExternalStore } from 'react';
import { musicTracks } from '../data/musicTracks.js';

/**
 * 全站共用的音频引擎。
 * 主页小面板与全屏沉浸播放器共享同一个 HTMLAudioElement，
 * 因此在两个界面之间切换时播放进度与播放状态都不会中断。
 */
export const tracks = musicTracks;

const state = {
  index: 0,
  playing: false,
  time: 0,
  duration: 0,
  error: false,
};

let snapshot = { ...state };
let audio = null;
const listeners = new Set();

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getSnapshot = () => snapshot;

const emit = () => {
  snapshot = { ...state };
  listeners.forEach((listener) => listener());
};

const resolveSrc = (src) => {
  try {
    return new URL(src, window.location.href).href;
  } catch (_) {
    return src;
  }
};

export function getAudioEl() {
  if (audio) return audio;
  const element = new Audio();
  element.preload = 'metadata';
  element.src = resolveSrc(tracks[0]?.src || '');

  element.addEventListener('loadedmetadata', () => {
    state.duration = Number.isFinite(element.duration) && element.duration > 0 ? element.duration : 0;
    emit();
  });
  element.addEventListener('durationchange', () => {
    state.duration = Number.isFinite(element.duration) && element.duration > 0 ? element.duration : 0;
    emit();
  });
  element.addEventListener('timeupdate', () => {
    state.time = element.currentTime;
    emit();
  });
  element.addEventListener('play', () => {
    state.playing = true;
    state.error = false;
    emit();
  });
  element.addEventListener('pause', () => {
    state.playing = false;
    emit();
  });
  element.addEventListener('ended', () => {
    // 播放完自动进入下一曲，并继续播放
    loadTrack(state.index + 1, true);
  });
  element.addEventListener('error', () => {
    state.playing = false;
    state.error = true;
    emit();
  });

  audio = element;
  return element;
}

const play = () => {
  const element = getAudioEl();
  const attempt = element.play();
  if (attempt?.catch) {
    attempt.catch(() => {
      state.playing = false;
      state.error = true;
      emit();
    });
  }
};

export function togglePlay() {
  const element = getAudioEl();
  if (element.paused) play();
  else element.pause();
}

export function seekTo(seconds) {
  const element = getAudioEl();
  if (!Number.isFinite(seconds)) return;
  const next = Math.max(0, seconds);
  try {
    element.currentTime = next;
  } catch (_) {
    return;
  }
  state.time = next;
  emit();
}

function loadTrack(nextIndex, autoplay) {
  if (!tracks.length) return;
  const normalized = ((nextIndex % tracks.length) + tracks.length) % tracks.length;
  const element = getAudioEl();
  state.index = normalized;
  state.time = 0;
  state.duration = 0;
  state.error = false;
  const src = resolveSrc(tracks[normalized].src);
  if (element.src !== src) {
    element.src = src;
    element.load();
  } else {
    try {
      element.currentTime = 0;
    } catch (_) {
      // 某些浏览器在元数据未加载时不允许设置 currentTime
    }
  }
  emit();
  if (autoplay) play();
}

export function nextTrack() {
  loadTrack(state.index + 1, state.playing);
}

export function prevTrack() {
  loadTrack(state.index - 1, state.playing);
}

export function selectTrack(index, autoplay = true) {
  if (index === state.index) {
    if (autoplay) togglePlay();
    return;
  }
  loadTrack(index, autoplay || state.playing);
}

export function getTracks() {
  return tracks;
}

export function usePlayerState() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
