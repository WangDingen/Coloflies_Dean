import { lazy, memo, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Code2,
  Disc3,
  ExternalLink,
  FileText,
  Fish,
  FolderGit2,
  Github,
  Home,
  Laptop,
  Mail,
  Moon,
  RefreshCw,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import LiquidSurface from './components/LiquidSurface.jsx';
import GlassDefs from './components/GlassDefs.jsx';
import MusicButton from './components/MusicButton.jsx';
import HelloStroke from './components/HelloStroke.jsx';
import DockLens from './components/DockLens.jsx';
import UpdateBook from './components/UpdateBook.jsx';
import ScrollHint from './components/ScrollHint.jsx';
import FoliaPlayer from './components/FoliaPlayer.jsx';
import LoveLogin from './components/LoveLogin.jsx';
import {
  favorites,
  site,
  themePalettes,
} from './data/site.js';

const LiquidEther = lazy(() => import('./components/reactbits/LiquidEther.jsx'));
const StrokeText = lazy(() => import('./components/reactbits/StrokeText.jsx'));

const ROUTES = ['home', 'about', 'articles', 'devices', 'player'];

const navItems = [
  { key: 'home', label: '首页', href: '#/', icon: Home },
  { key: 'devices', label: '我们', href: '#/devices', icon: Laptop },
  { key: 'about', label: '关于', href: '#/about', icon: UserRound },
];

const routeHash = (key) => (key === 'home' ? '#/' : `#/${key}`);

const contactItems = [
  {
    label: 'GitHub',
    href: site.github,
    target: '_blank',
    color: 'var(--accent)',
    icon: <Github size={22} strokeWidth={1.8} aria-hidden="true" />,
  },
  {
    label: '邮箱',
    href: `mailto:${site.email}`,
    color: 'var(--accent-2)',
    icon: <Mail size={22} strokeWidth={1.8} aria-hidden="true" />,
  },
];

const profileTags = ['佛系', '羽毛球党', '社恐', '焦虑中...'];

const aboutName = '予李';

const GITHUB_USER = 'WangDingen';
const GITHUB_REPO = 'Coloflies_Dean';
const GITHUB_CACHE_KEY = 'sardine-den:github-summary:v4';
const GITHUB_CACHE_TTL = 15 * 60 * 1000;

const githubFallback = {
  publicRepos: 1,
  stars: 0,
  followers: 0,
  idleTime: '00:00:00',
  lastCommit: '刚刚',
  lastCommitAt: new Date().toISOString(),
  activeRepo: GITHUB_REPO,
  updatedAt: '--:--',
  languages: [
    { name: 'JavaScript', percent: 93 },
    { name: 'HTML', percent: 4 },
    { name: 'CSS', percent: 3 },
  ],
  recentRepos: [],
};

const languageColors = {
  Rust: '#e37d59',
  JavaScript: '#f2cf3c',
  TypeScript: '#4f8fd8',
  Python: '#5c9bd6',
  CSS: '#b879dd',
  HTML: '#ef8d72',
  其他: '#98a2b3',
};

const THEME_CYCLE = ['light', 'dark'];
const THEME_META = {
  light: { label: '浅色', icon: Sun },
  dark: { label: '深色', icon: Moon },
};

function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia?.(query).matches ?? false);

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    if (media.addEventListener) {
      media.addEventListener('change', update);
      return () => media.removeEventListener('change', update);
    }
    media.addListener(update);
    return () => media.removeListener(update);
  }, [query]);

  return matches;
}

function usePrefersReducedMotion() {
  return useMediaQuery('(prefers-reduced-motion: reduce)');
}

function useFinePointer() {
  return useMediaQuery('(hover: hover) and (pointer: fine)');
}

function useCompactNav() {
  return useMediaQuery('(max-width: 760px)');
}

function readNavViewport() {
  const screen = window.screen;
  const rawAvailWidth = Number.isFinite(screen?.availWidth) ? screen.availWidth : 0;
  const rawScreenWidth = Number.isFinite(screen?.width) ? screen.width : 0;
  const rawScreenHeight = Number.isFinite(screen?.height) ? screen.height : 0;
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    screenWidth: rawScreenWidth > 0 ? rawScreenWidth : window.innerWidth,
    screenHeight: rawScreenHeight > 0 ? rawScreenHeight : window.innerHeight,
    screenX: Number.isFinite(window.screenX) ? window.screenX : 0,
    availWidth: rawAvailWidth > 0 ? rawAvailWidth : window.innerWidth,
  };
}

function getNavSide({ width, screenX, availWidth }) {
  if (!Number.isFinite(availWidth) || availWidth <= 0) return 'right';
  const narrowWindow = width < availWidth * 0.82;
  const nearLeftEdge = screenX <= availWidth * 0.18;
  return narrowWindow && nearLeftEdge ? 'left' : 'right';
}

function useNavMode() {
  const coarse = useMediaQuery('(pointer: coarse)');
  const [viewport, setViewport] = useState(readNavViewport);

  useEffect(() => {
    const update = () => setViewport(readNavViewport());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, []);

  const ua = navigator.userAgent || '';
  const knownFlip = /Flip|SM-F7\d{2}/i.test(ua);
  const knownDuo = /\bDuo\b/i.test(ua);
  const knownXiaomi18Fold = /Xiaomi 18 Fold|18 Fold/i.test(ua);
  const knownFoldable = knownFlip || knownDuo || knownXiaomi18Fold || /Fold|SM-F9\d{2}/i.test(ua);
  const tabletLike = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua));
  const adaptiveTouch = coarse && (tabletLike || knownFoldable || (viewport.width >= 600 && viewport.height > 560));
  const tabletViewport = !coarse
    && viewport.width >= 600
    && viewport.width <= 1200
    && viewport.height >= 700
    && viewport.width / viewport.height <= 1.6;
  const adaptiveLayout = adaptiveTouch || tabletViewport;
  const side = getNavSide(viewport);
  const mobileUa = /Android|iPhone|iPad|Mobile/i.test(ua);
  const touchDevice = coarse || navigator.maxTouchPoints > 0 || mobileUa;
  const stableWidth = Math.min(viewport.screenWidth, viewport.availWidth);
  const stableHeight = viewport.screenHeight;
  const stableDiagonal = Math.hypot(viewport.screenWidth, stableHeight);
  const stableRatio = Math.min(viewport.screenWidth, stableHeight) / Math.max(viewport.screenWidth, stableHeight);
  const coverScreen = touchDevice && stableWidth < 600 && (
    stableWidth <= 300
    || (stableRatio >= 0.55 && stableDiagonal >= 350)
  );

  if (coverScreen) return { mode: 'rail', side, adaptive: true, cover: true };
  if (knownFlip) return { mode: 'legacy', side: 'right', adaptive: false };

  if (!adaptiveLayout) return { mode: 'legacy', side: 'right', adaptive: false };
  if (viewport.height <= 560) return { mode: 'adaptive-dock', side, adaptive: true };

  if (viewport.width < 600) {
    return knownDuo || knownXiaomi18Fold
      ? { mode: 'rail', side, adaptive: true }
      : { mode: 'legacy', side: 'right', adaptive: false };
  }

  return { mode: 'rail', side, adaptive: true };
}

function useNavMorph({ compact, desktopRef, dockRef, topbarRef, reduced }) {
  const topRectsRef = useRef([]);
  const dockRectsRef = useRef([]);
  const previousRef = useRef(compact);
  const animationsRef = useRef([]);
  const topbarWideRef = useRef(0);
  const topbarCompactRef = useRef(0);

  const readTopRects = () => {
    const nav = desktopRef.current;
    if (!nav) return [];
    return Array.from(nav.querySelectorAll('.nav-link')).map((el) => {
      const rect = el.getBoundingClientRect();
      return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    });
  };

  const readDockRects = () => {
    const dock = dockRef.current;
    if (!dock) return [];
    return Array.from(dock.querySelectorAll('.dock-link')).map((el) => {
      const rect = el.getBoundingClientRect();
      return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    });
  };

  const cancelAnimations = () => {
    animationsRef.current.forEach((animation) => {
      try {
        animation.cancel();
      } catch {
        void 0;
      }
    });
    animationsRef.current = [];
  };

  const cacheTopbarWidth = () => {
    const el = topbarRef.current;
    if (!el) return;
    const width = el.getBoundingClientRect().width;
    if (compact) topbarCompactRef.current = width;
    else topbarWideRef.current = width;
  };

  const animateTopbarWidth = (fromPx, toPx) => {
    if (!fromPx || !toPx) return;
    const el = topbarRef.current;
    if (!el) return;

    el.style.overflow = 'hidden';
    el.style.width = `${fromPx}px`;
    const animation = el.animate(
      [{ width: `${fromPx}px` }, { width: `${toPx}px` }],
      { duration: 620, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'both' },
    );
    animationsRef.current.push(animation);

    const restore = () => {
      el.style.width = '';
      el.style.overflow = '';
    };
    animation.finished.then(restore).catch(restore);
  };

  const flyLinks = (from, to, source) => {
    const nodes = source ? Array.from(source.querySelectorAll('.nav-link, .dock-link')) : [];
    const ease = 'cubic-bezier(0.32, 0.72, 0, 1)';
    const duration = 620;
    const stagger = 26;

    nodes.forEach((node, index) => {
      const start = from[index];
      const end = to[index];
      if (!node || !start || !end) return;

      const clone = node.cloneNode(true);
      clone.removeAttribute('id');
      clone.setAttribute('aria-hidden', 'true');
      Object.assign(clone.style, {
        position: 'fixed',
        left: `${start.left}px`,
        top: `${start.top}px`,
        width: `${start.width}px`,
        height: `${start.height}px`,
        margin: '0',
        zIndex: '70',
        pointerEvents: 'none',
        transformOrigin: '50% 50%',
        willChange: 'transform, opacity',
      });
      document.body.appendChild(clone);

      const dx = end.left - start.left;
      const dy = end.top - start.top;
      const scaleX = end.width / start.width;
      const scaleY = end.height / start.height;
      const animation = clone.animate(
        [
          { transform: 'translate(0px, 0px) scale(1, 1)', opacity: 1, offset: 0 },
          {
            transform: `translate(${dx}px, ${dy}px) scale(${scaleX}, ${scaleY})`,
            opacity: 1,
            offset: 0.78,
          },
          {
            transform: `translate(${dx}px, ${dy}px) scale(${scaleX}, ${scaleY})`,
            opacity: 0,
            offset: 1,
          },
        ],
        { duration, delay: index * stagger, easing: ease, fill: 'both' },
      );

      animationsRef.current.push(animation);
      animation.finished
        .then(() => clone.remove())
        .catch(() => clone.remove());
    });

    window.setTimeout(() => cancelAnimations(), duration + nodes.length * stagger + 140);
  };

  useLayoutEffect(() => {
    const previous = previousRef.current;
    const goingCompact = compact && !previous;
    const goingWide = !compact && previous;

    if (compact) dockRectsRef.current = readDockRects();
    if (!compact) topRectsRef.current = readTopRects();
    cacheTopbarWidth();

    if (!reduced && (goingCompact || goingWide)) {
      const start = goingCompact ? topRectsRef.current : dockRectsRef.current;
      const end = goingCompact ? dockRectsRef.current : topRectsRef.current;
      const source = goingCompact ? desktopRef.current : dockRef.current;
      flyLinks(start, end, source);

      const wideStart = Math.min(topbarWideRef.current, window.innerWidth - 24);
      const from = goingCompact ? wideStart : topbarCompactRef.current;
      const to = goingCompact ? topbarCompactRef.current : topbarWideRef.current;
      animateTopbarWidth(from, to);
    }

    previousRef.current = compact;

    const cacheRects = () => {
      if (compact) dockRectsRef.current = readDockRects();
      else topRectsRef.current = readTopRects();
      cacheTopbarWidth();
    };

    window.addEventListener('resize', cacheRects);
    return () => {
      window.removeEventListener('resize', cacheRects);
      cancelAnimations();
    };
  }, [compact, reduced]);
}

function useDesktopNavDrag({ navRef, activeKey, reduced, enabled }) {
  const stRef = useRef({});
  const activeKeyRef = useRef(activeKey);

  useEffect(() => {
    activeKeyRef.current = activeKey;
  }, [activeKey]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || reduced || !enabled) return undefined;

    const st = stRef.current;
    let pill = null;
    let moveFrame = 0;
    let pendingX = 0;

    const readItems = () =>
      Array.from(nav.querySelectorAll('.nav-link')).map((el) => {
        const left = el.offsetLeft;
        const width = el.offsetWidth;
        return { key: el.getAttribute('data-nav'), left, width, center: left + width / 2 };
      });

    const readActive = () => {
      const activeEl = nav.querySelector('.nav-link.is-active');
      const list = readItems();
      const key = activeEl?.getAttribute('data-nav');
      return list.find((item) => item.key === key) || list[0];
    };

    const nearest = (x, list) => {
      let best = list[0];
      let minDistance = Infinity;
      list.forEach((item) => {
        const distance = Math.abs(item.center - x);
        if (distance < minDistance) {
          minDistance = distance;
          best = item;
        }
      });
      return best;
    };

    const place = (left, width, animate) => {
      if (!pill) return;
      pill.style.transition = animate ? '' : 'none';
      pill.style.transform = `translateX(${left}px)`;
      pill.style.width = `${width}px`;
      pill.style.opacity = '1';
    };

    const onPointerDown = (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (moveFrame) cancelAnimationFrame(moveFrame);
      moveFrame = 0;
      const active = readActive();
      pill = nav.querySelector('.desktop-nav__pill');
      if (!active || !pill) return;

      const rect = nav.getBoundingClientRect();
      Object.assign(st, {
        down: true,
        dragging: false,
        wasDrag: false,
        pointerId: event.pointerId,
        startX: event.clientX,
        navRect: rect,
        grabOffset: event.clientX - rect.left - active.left,
        activeWidth: active.width,
      });
    };

    const onPointerMove = (event) => {
      if (!st.down || event.pointerId !== st.pointerId) return;
      pendingX = event.clientX;
      if (moveFrame) return;
      const pointerId = event.pointerId;
      moveFrame = requestAnimationFrame(() => {
        moveFrame = 0;
        if (!st.down || st.pointerId !== pointerId) return;

        if (!st.dragging && Math.abs(pendingX - st.startX) > 7) {
          st.dragging = true;
          st.wasDrag = true;
          try {
            nav.setPointerCapture(pointerId);
          } catch (err) {
            void 0;
          }
          pill.style.willChange = 'transform, width';
        }

        if (!st.dragging) return;

        const list = readItems();
        const first = list[0];
        const last = list[list.length - 1];
        const pointerX = pendingX - st.navRect.left;
        const maxLeft = last.left + last.width - st.activeWidth;
        const left = Math.min(Math.max(pointerX - st.grabOffset, first.left), maxLeft);
        place(left, st.activeWidth, false);
      });
    };

    const finishDrag = (event) => {
      if (!st.down || event.pointerId !== st.pointerId) return;
      if (moveFrame) cancelAnimationFrame(moveFrame);
      moveFrame = 0;
      const wasDrag = st.wasDrag;
      st.down = false;
      st.dragging = false;

      if (!wasDrag) return;

      try {
        nav.releasePointerCapture(event.pointerId);
      } catch (err) {
        void 0;
      }
      if (pill) pill.style.willChange = 'auto';

      const list = readItems();
      const pointerX = event.clientX - st.navRect.left;
      const pillCenter = pointerX - st.grabOffset + st.activeWidth / 2;
      const target = nearest(pillCenter, list);
      const currentKey = activeKeyRef.current;

      if (target && target.key !== currentKey) {
        place(target.left, target.width, true);
        window.location.hash = `#/${target.key}`;
      } else {
        const active = list.find((item) => item.key === currentKey) || list[0];
        place(active.left, active.width, true);
      }
    };

    const cancelDrag = () => {
      if (!st.down) return;
      if (moveFrame) cancelAnimationFrame(moveFrame);
      moveFrame = 0;
      const wasDrag = st.wasDrag;
      st.down = false;
      st.dragging = false;
      st.wasDrag = false;
      if (wasDrag && pill) {
        pill.style.willChange = 'auto';
        const active = readActive();
        place(active.left, active.width, true);
      }
    };

    const onClickCapture = (event) => {
      if (!st.wasDrag) return;
      event.preventDefault();
      event.stopPropagation();
      st.wasDrag = false;
    };

    const passive = { passive: true };
    nav.addEventListener('pointerdown', onPointerDown, passive);
    nav.addEventListener('pointermove', onPointerMove, passive);
    nav.addEventListener('pointerup', finishDrag, passive);
    nav.addEventListener('pointercancel', cancelDrag, passive);
    nav.addEventListener('click', onClickCapture, true);

    return () => {
      if (moveFrame) cancelAnimationFrame(moveFrame);
      nav.removeEventListener('pointerdown', onPointerDown);
      nav.removeEventListener('pointermove', onPointerMove);
      nav.removeEventListener('pointerup', finishDrag);
      nav.removeEventListener('pointercancel', cancelDrag);
      nav.removeEventListener('click', onClickCapture, true);
      if (pill) {
        pill.style.transition = '';
        pill.style.willChange = 'auto';
      }
    };
  }, [navRef, reduced, enabled]);
}

function useRoute() {
  const readRoute = () => {
    const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0];
    const [routeName, articleId] = raw.split('/');
    const known = ROUTES.includes(routeName);
    return {
      route: known ? routeName : 'home',
      articleId: known && routeName === 'articles' && articleId ? decodeURIComponent(articleId) : null,
      notFound: Boolean(raw) && !known,
    };
  };

  const [location, setLocation] = useState(readRoute);

  const navigate = (nextRoute, nextArticleId = null) => {
    if (!ROUTES.includes(nextRoute)) return;
    const nextHash = nextRoute === 'articles' && nextArticleId
      ? `#/articles/${encodeURIComponent(nextArticleId)}`
      : routeHash(nextRoute);
    window.history.pushState(null, '', nextHash);
    setLocation({
      route: nextRoute,
      articleId: nextRoute === 'articles' ? nextArticleId : null,
      notFound: false,
    });
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    if (!window.location.hash) window.history.replaceState(null, '', '#/');
    const update = () => {
      setLocation(readRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
    };
  }, []);

  return { ...location, navigate };
}

function useSwipePages({ route, disabled = false }) {
  const pointerRef = useRef(null);
  const suppressClickRef = useRef(false);
  const settleTimerRef = useRef(null);
  const [swiping, setSwiping] = useState(false);
  const [swipeSlot, setSwipeSlot] = useState(null);

  useLayoutEffect(() => {
    const main = document.querySelector('.site-main');
    const track = main?.querySelector('.page-track');
    if (!main || !track) return undefined;
    if (disabled) return undefined;

    const shouldTrack = () =>
      window.matchMedia?.('(max-width: 760px)').matches ||
      window.matchMedia?.('(pointer: coarse)').matches;

    const order = navItems.map((item) => item.key);
    const routeIndex = order.indexOf(route);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let pendingX = 0;

    const setTrack = (x) => {
      track.style.transform = `translate3d(${x}px, 0, 0)`;
      track.style.setProperty(
        '--swipe-progress',
        Math.min(1, Math.abs(x) / Math.max(1, main.clientWidth)),
      );
    };

    const scheduleTrack = (x) => {
      pendingX = x;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setTrack(pendingX);
      });
    };

    const cancelFrame = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };

    const resetTrack = () => {
      cancelFrame();
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
      track.style.transition = 'none';
      setTrack(0);
      main.classList.remove('is-dragging-pages');
      main.classList.remove('is-swiping');
      setSwiping(false);
      setSwipeSlot(null);
    };

    const settle = (x, nextRoute) => {
      cancelFrame();
      const duration = reduced ? 0 : 260;
      main.classList.remove('is-dragging-pages');
      main.classList.add('is-swiping');
      track.style.transition = duration
        ? 'transform 260ms cubic-bezier(0.25, 0.1, 0.25, 1)'
        : 'none';
      setTrack(x);
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = window.setTimeout(() => {
        if (nextRoute) window.location.hash = routeHash(nextRoute);
        requestAnimationFrame(resetTrack);
      }, duration);
    };

    const onPointerDown = (event) => {
      if (!shouldTrack()) return;
      const target = event.target.closest?.(
        '.mobile-dock, .nav-controls, .side-rail, .music-panel, .music-button, .theme-toggle, .update-book',
      );
      if (target) {
        pointerRef.current = null;
        return;
      }
      resetTrack();
      pointerRef.current = {
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        lastX: event.clientX,
        lastTime: performance.now(),
        velocity: 0,
        locked: null,
      };
    };

    const onPointerMove = (event) => {
      const pointer = pointerRef.current;
      if (!pointer || event.pointerId !== pointer.pointerId) return;
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;

      if (!pointer.locked && Math.abs(dx) > 8) {
        if (Math.abs(dx) > Math.abs(dy)) {
          pointer.locked = 'horizontal';
          setSwipeSlot(dx < 0 ? 'next' : 'prev');
          setSwiping(true);
          main.classList.add('is-dragging-pages');
          try {
            main.setPointerCapture(event.pointerId);
          } catch (err) {
            void 0;
          }
        } else if (Math.abs(dy) > Math.abs(dx)) {
          pointer.locked = 'vertical';
          pointerRef.current = null;
        }
      }
      if (pointer.locked === 'horizontal') {
        const atStart = dx > 0 && routeIndex <= 0;
        const atEnd = dx < 0 && routeIndex >= order.length - 1;
        scheduleTrack(atStart || atEnd ? dx * 0.24 : dx);
        const now = performance.now();
        const elapsed = Math.max(1, now - pointer.lastTime);
        pointer.velocity = (event.clientX - pointer.lastX) / elapsed;
        pointer.lastX = event.clientX;
        pointer.lastTime = now;
      }
    };

    const onPointerUp = (event) => {
      const pointer = pointerRef.current;
      pointerRef.current = null;
      if (!pointer || event.pointerId !== pointer.pointerId) return;
      if (pointer.locked !== 'horizontal') return;

      const dx = event.clientX - pointer.x;
      const idle = performance.now() - pointer.lastTime;
      const velocity = idle > 120 ? 0 : pointer.velocity;
      const threshold = Math.min(64, Math.max(36, main.clientWidth * 0.14));
      const movement = Math.abs(dx) >= threshold ? dx : velocity;
      const direction = movement < 0 ? 'left' : 'right';
      const nextIndex = direction === 'left' ? routeIndex + 1 : routeIndex - 1;
      const next = order[nextIndex];
      if ((Math.abs(dx) < threshold && Math.abs(velocity) < 0.35) || !next) {
        settle(0);
        return;
      }

      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 450);
      settle(direction === 'left' ? -main.clientWidth : main.clientWidth, next);
    };

    const onPointerCancel = () => {
      const pointer = pointerRef.current;
      pointerRef.current = null;
      if (pointer?.locked === 'horizontal') settle(0);
      else resetTrack();
    };

    const onClickCapture = (event) => {
      if (!suppressClickRef.current) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClickRef.current = false;
    };

    const passive = { passive: true };
    main.addEventListener('pointerdown', onPointerDown, passive);
    main.addEventListener('pointermove', onPointerMove, passive);
    main.addEventListener('pointerup', onPointerUp, passive);
    main.addEventListener('pointercancel', onPointerCancel, passive);
    document.addEventListener('click', onClickCapture, true);

    return () => {
      cancelFrame();
      main.removeEventListener('pointerdown', onPointerDown, passive);
      main.removeEventListener('pointermove', onPointerMove, passive);
      main.removeEventListener('pointerup', onPointerUp, passive);
      main.removeEventListener('pointercancel', onPointerCancel, passive);
      document.removeEventListener('click', onClickCapture, true);
      resetTrack();
    };
  }, [route, disabled]);

  return { swiping, swipeSlot };
}

function useScrollBounce() {
  useEffect(() => {
    const stack = document.querySelector('.site-stack');
    if (!stack) return undefined;

    const shouldTrack = () =>
      window.matchMedia?.('(max-width: 760px)').matches ||
      window.matchMedia?.('(pointer: coarse)').matches;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const state = { active: false, locked: null, applied: false };
    let resetTimer;
    let frame = 0;
    let pendingY = 0;

    const cancelFrame = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };

    const reset = () => {
      cancelFrame();
      if (!state.applied) return;
      state.applied = false;
      stack.style.transition = reduced
        ? 'none'
        : 'transform 300ms cubic-bezier(0.32, 0.72, 0, 1)';
      stack.style.transform = 'translate3d(0, 0, 0)';
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        stack.style.transition = 'none';
        stack.style.willChange = 'auto';
      }, reduced ? 0 : 320);
    };

    const onTouchStart = (event) => {
      if (!shouldTrack() || event.touches.length !== 1) return;
      if (event.target.closest?.('.mobile-dock, .nav-controls, .side-rail, .music-panel, .music-button, .theme-toggle, .update-book')) return;
      state.active = true;
      state.locked = null;
      state.startX = event.touches[0].clientX;
      state.startY = event.touches[0].clientY;
    };

    const onTouchMove = (event) => {
      if (!state.active || event.touches.length !== 1) return;
      const dx = event.touches[0].clientX - state.startX;
      const dy = event.touches[0].clientY - state.startY;

      if (!state.locked) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        state.locked = Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
      }
      if (state.locked !== 'vertical') return;

      const scroller = document.scrollingElement || document.documentElement;
      const atTop = scroller.scrollTop <= 0;
      const atBottom = scroller.scrollTop + window.innerHeight >= scroller.scrollHeight - 1;
      if (!(atTop && dy > 0) && !(atBottom && dy < 0)) {
        reset();
        return;
      }

      if (event.cancelable) event.preventDefault();
      state.applied = true;
      stack.style.transition = 'none';
      stack.style.willChange = 'transform';
      pendingY = Math.sign(dy) * Math.min(96, Math.abs(dy) * 0.45);
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          stack.style.transform = `translate3d(0, ${pendingY}px, 0)`;
        });
      }
    };

    const onTouchEnd = () => {
      state.active = false;
      state.locked = null;
      reset();
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      cancelFrame();
      window.clearTimeout(resetTimer);
      stack.style.transform = 'translate3d(0, 0, 0)';
      stack.style.willChange = 'auto';
    };
  }, []);
}

function ThemeButton({ theme, onCycle, title }) {
  const meta = THEME_META[theme];
  const Icon = meta.icon;

  return (
    <button
      className="theme-toggle"
      type="button"
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        onCycle({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
      }}
      aria-label={title}
      title={title}
    >
      <span className="theme-toggle__glass" aria-hidden="true" />
      <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}

function NavControls({ side = 'right', theme, onCycleTheme, themeTitle, onOpenPlayer }) {
  return (
    <div className={`nav-controls nav-controls--rail nav-controls--${side}`}>
      <MusicButton onOpenFull={onOpenPlayer} />
      <ThemeButton theme={theme} onCycle={onCycleTheme} title={themeTitle} />
    </div>
  );
}

function SideRailNav({ activeKey, notFound, onNavClick, side }) {
  const navRef = useRef(null);
  const [geom, setGeom] = useState({ y: 0, h: 0 });
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;

    const update = () => {
      const item = nav.querySelector('.rail-link.is-active');
      if (!item) return;
      const y = item.offsetTop;
      const h = item.offsetHeight;
      setGeom((prev) => (prev.y === y && prev.h === h ? prev : { y, h }));
    };

    update();
    const frame = requestAnimationFrame(update);
    document.fonts?.ready?.then(update).catch(() => {});
    const observer = new ResizeObserver(update);
    observer.observe(nav);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [activeKey, notFound]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <aside className={`side-rail side-rail--${side}`} aria-label="平板和折叠屏导航">
      <LiquidSurface className="side-rail__nav" cornerRadius={999}>
        <nav className="rail-nav" ref={navRef} aria-label="主导航">
          <span
            className={`rail-glass ${ready ? '' : 'is-init'}`}
            aria-hidden="true"
            style={{
              height: `${geom.h}px`,
              transform: `translateY(${geom.y}px)`,
              opacity: geom.h ? 1 : 0,
            }}
          />
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.key}
                className={`rail-link ${!notFound && activeKey === item.key ? 'is-active' : ''}`}
                href={item.href}
                data-nav={item.key}
                aria-current={!notFound && activeKey === item.key ? 'page' : undefined}
                aria-label={item.label}
                onClick={(event) => onNavClick(event, item.key)}
              >
                <Icon size={20} strokeWidth={2} aria-hidden="true" />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>
      </LiquidSurface>

    </aside>
  );
}

function FluidBackground({ resolvedTheme, reduced, fine, focused, interacting, running, ready }) {
  const useWebGL = !reduced && ready;
  const lowPower = !fine;

  return (
    <div className={reduced ? 'static-ambient' : 'css-liquid'} aria-hidden="true">
      {useWebGL ? (
        <Suspense fallback={null}>
          <LiquidEther
            className="liquid-background"
            colors={themePalettes[resolvedTheme]}
            lightMode={resolvedTheme === 'light'}
            backgroundColor={resolvedTheme === 'light' ? '#fff0f7' : '#191436'}
            resolution={lowPower ? 0.28 : 0.5}
            mouseForce={lowPower ? 12 : 20}
            cursorSize={lowPower ? 64 : 100}
            iterationsPoisson={lowPower ? 16 : 32}
            iterationsViscous={lowPower ? 8 : 32}
            dt={0.014}
            interactive={fine}
            maxFPS={lowPower ? 30 : focused ? interacting ? 60 : 30 : 30}
            autoDemo
            autoSpeed={lowPower ? 0.32 : 0.5}
            autoIntensity={lowPower ? 1.4 : 2.2}
            takeoverDuration={0.25}
            autoResumeDelay={3000}
            autoRampDuration={0.6}
            running={running}
          />
        </Suspense>
      ) : null}
    </div>
  );
}

function EmptyState({ icon: Icon, title, lead }) {
  return (
    <LiquidSurface className="empty-glass" cornerRadius={28}>
      <div className="empty-state">
        <span className="empty-state__icon" aria-hidden="true">
          <Icon size={24} strokeWidth={1.7} />
        </span>
        <h2>{title}</h2>
        <p>{lead}</p>
      </div>
    </LiquidSurface>
  );
}

function ArticleImage({ block }) {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const thumbRef = useRef(null);
  const lightboxImageRef = useRef(null);
  const closeRef = useRef(null);
  const animationRef = useRef(null);
  const reduced = usePrefersReducedMotion();

  const stopAnimation = () => {
    animationRef.current?.cancel();
    animationRef.current = null;
  };

  const closeImage = () => {
    if (!visible) return;
    setClosing(true);
    const image = lightboxImageRef.current;
    const thumb = thumbRef.current;
    if (reduced || !image || !thumb) {
      stopAnimation();
      setVisible(false);
      setOpen(false);
      return;
    }

    const currentTransform = getComputedStyle(image).transform;
    stopAnimation();
    image.style.transformOrigin = 'top left';
    image.style.willChange = 'transform';
    const base = image.getBoundingClientRect();
    const target = thumb.getBoundingClientRect();
    if (!base.width || !base.height) {
      setVisible(false);
      setOpen(false);
      return;
    }

    const endTransform = `translate3d(${target.left - base.left}px, ${target.top - base.top}px, 0) scale(${target.width / base.width}, ${target.height / base.height})`;
    const animation = image.animate(
      [
        { transform: currentTransform === 'none' ? 'none' : currentTransform },
        { transform: endTransform },
      ],
      {
        duration: 420,
        easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
        fill: 'forwards',
      },
    );
    animationRef.current = animation;
    animation.finished
      .then(() => {
        if (animationRef.current !== animation) return;
        animationRef.current = null;
        setVisible(false);
        setOpen(false);
      })
      .catch(() => {
        if (animationRef.current !== animation) return;
        animationRef.current = null;
        setVisible(false);
        setOpen(false);
      });
  };

  const openImage = () => {
    if (!thumbRef.current) return;
    stopAnimation();
    setClosing(false);
    setOpen(true);
  };

  useLayoutEffect(() => {
    if (!open) return undefined;
    const image = lightboxImageRef.current;
    const thumb = thumbRef.current;
    setVisible(true);
    if (reduced || !image || !thumb) return undefined;

    stopAnimation();
    image.style.transformOrigin = 'top left';
    const base = image.getBoundingClientRect();
    const target = thumb.getBoundingClientRect();
    if (!base.width || !base.height) return undefined;

    const startTransform = `translate3d(${target.left - base.left}px, ${target.top - base.top}px, 0) scale(${target.width / base.width}, ${target.height / base.height})`;
    const animation = image.animate(
      [{ transform: startTransform }, { transform: 'none' }],
      {
        duration: 460,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      },
    );
    animationRef.current = animation;
    animation.finished
      .then(() => {
        if (animationRef.current !== animation) return;
        animationRef.current = null;
        image.style.transform = '';
        image.style.transformOrigin = '';
      })
      .catch(() => {});

    return () => {
      if (animationRef.current === animation) stopAnimation();
    };
  }, [open, reduced]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const previousOverflow = document.documentElement.style.overflow;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeImage();
    };

    document.addEventListener('keydown', onKeyDown);
    document.documentElement.style.overflow = 'hidden';
    document.documentElement.classList.add('has-lightbox');
    window.dispatchEvent(new Event('sardine:background-pause'));
    window.dispatchEvent(new Event('sardine:close-music'));
    closeRef.current?.focus({ preventScroll: true });

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.documentElement.style.overflow = previousOverflow;
      document.documentElement.classList.remove('has-lightbox');
      window.dispatchEvent(new Event('sardine:background-resume'));
      previous?.focus?.({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => () => stopAnimation(), []);

  if (!block.src) return null;

  return (
    <>
      <figure className="article__figure">
        <button
          className={`article__thumb ${open ? 'is-vt-hidden' : ''}`}
          type="button"
          onClick={openImage}
          aria-label={`查看原图：${block.alt || '文章图片'}`}
          aria-haspopup="dialog"
        >
          <img
            ref={thumbRef}
            className="article__img"
            src={block.thumb || block.src}
            alt={block.alt}
            width="1600"
            height="1000"
            loading="lazy"
            decoding="async"
          />
        </button>
        {block.caption ? <figcaption className="article__caption">{block.caption}</figcaption> : null}
      </figure>

      {open
        ? createPortal(
            <div
              className={`article-lightbox ${visible ? 'is-visible' : ''} ${closing ? 'is-closing' : ''}`}
              role="dialog"
              aria-modal="true"
              aria-label="原图预览"
              onClick={closeImage}
            >
              <div className="article-lightbox__inner" onClick={(event) => event.stopPropagation()}>
                <div className="article-lightbox__viewport">
                  <img
                    ref={lightboxImageRef}
                    className="article-lightbox__image"
                    src={block.src}
                    alt={block.alt}
                    width="1600"
                    height="1000"
                    draggable="false"
                  />
                </div>
                <button
                  ref={closeRef}
                  className="theme-toggle article-lightbox__close"
                  type="button"
                  onClick={closeImage}
                  aria-label="关闭原图"
                >
                  <span className="theme-toggle__glass" aria-hidden="true" />
                  <X size={20} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function ArticleBlock({ block }) {
  switch (block.type) {
    case 'h2':
      return <h2 className="article__h2">{block.text}</h2>;
    case 'p':
      return <p className="article__p">{block.text}</p>;
    case 'list':
      return (
        <ul className="article__list">
          {block.items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      );
    case 'note':
      return <aside className="article__note">{block.text}</aside>;
    case 'img':
      return <ArticleImage block={block} />;
    default:
      return null;
  }
}

function ArticleView({ article, onBack }) {
  return (
    <article className="article">
      <button className="article__back" type="button" onClick={onBack}>
        <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
        <span>返回列表</span>
      </button>
      <header className="article__head">
        <span className="eyebrow">{article.tag}</span>
        <h1 className="article__title">{article.title}</h1>
        <p className="article__date">{article.date}</p>
        <p className="article__summary">{article.summary}</p>
      </header>
      <LiquidSurface className="article__card is-vt-target" cornerRadius={28}>
        <div className="article__body">
          {article.body.map((block, index) => (
            <ArticleBlock key={index} block={block} />
          ))}
        </div>
      </LiquidSurface>
    </article>
  );
}

function PageIntro({ eyebrow, title, lead }) {
  return (
    <div className="page-intro">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      {lead ? <p>{lead}</p> : null}
    </div>
  );
}

const hostOf = (href) => {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

function HeroTitlePending() {
  return (
    <div className="hero__title-pending" aria-hidden="true">
      <span>{site.headlineLead}</span>
      <strong className="hero__brand-pending">
        {site.headlineBrand}
        <img className="hero__butterfly" src={site.butterfly} alt="" />
      </strong>
    </div>
  );
}

function HomePage({ ready, onOpenPlayer }) {
  return (
    <>
      <section className="hero">
        <h1 className="visually-hidden">{site.headline}</h1>
        <div className="hero__copy">
          <p className="hero__kicker">{site.latinName}</p>
          {ready ? (
            <Suspense fallback={<HeroTitlePending />}>
              <div className="hero__title" aria-hidden="true">
                <StrokeText
                  className="hero__title-line hero__title-line--lead"
                  text={site.headlineLead}
                  strokeColor="var(--accent)"
                  fillColor="var(--ink)"
                  strokeWidth={1.2}
                  drawDuration={1.45}
                  fillDelay={0.35}
                  stagger={0.05}
                  ease="expo.out"
                  fillEase="expo.out"
                  fontSize={54}
                  fontWeight={600}
                  letterSpacing={0}
                />
                <div className="hero__title-brand-row">
                  <StrokeText
                    className="hero__title-line hero__title-line--brand"
                    text={site.headlineBrand}
                    strokeColor="var(--accent)"
                    fillColor="var(--accent)"
                    strokeWidth={1.3}
                    drawDuration={1.7}
                    fillDelay={0.4}
                    stagger={0.06}
                    ease="expo.out"
                    fillEase="expo.out"
                    fontSize={80}
                    fontWeight={600}
                    letterSpacing={0}
                  />
                  <img className="hero__butterfly" src={site.butterfly} alt="" />
                </div>
              </div>
            </Suspense>
          ) : (
            <HeroTitlePending />
          )}
          <p className="hero__intro">{site.intro}</p>
        </div>
        <ScrollHint />
      </section>

      <section className="section home-section" aria-labelledby="favorites-title">
        <div className="section-heading">
          <div className="section-heading__title">
            <Star size={20} strokeWidth={1.8} aria-hidden="true" />
            <h2 id="favorites-title">收藏与推荐</h2>
          </div>
        </div>
        <div className="favorite-grid">
          <LiquidSurface className="favorite-tile favorite-tile--music" cornerRadius={20}>
            <button className="favorite-tile__link favorite-tile__music" type="button" onClick={onOpenPlayer}>
              <span className="favorite-tile__domain">MUSIC PLAYER</span>
              <strong>
                <Disc3 size={18} strokeWidth={1.8} aria-hidden="true" />
                音乐播放器
              </strong>
              <p>点击进入沉浸式播放界面，聆听 music/ 文件夹里的曲目。</p>
            </button>
          </LiquidSurface>
          {favorites.map((item, index) => (
            <LiquidSurface className="favorite-tile" key={item.href ?? `pending-${index}`} cornerRadius={20}>
              {item.href ? (
                <a className="favorite-tile__link" href={item.href} target="_blank" rel="noreferrer">
                  <span className="favorite-tile__domain">{hostOf(item.href)}</span>
                  <strong>{item.name}</strong>
                  <p>{item.description}</p>
                </a>
              ) : (
                <div className="favorite-tile__link favorite-tile__link--pending" aria-disabled="true">
                  <span className="favorite-tile__domain">COMING SOON</span>
                  <strong>{item.name}</strong>
                </div>
              )}
            </LiquidSurface>
          ))}
        </div>
      </section>

    </>
  );
}

function formatRelativeTime(value) {
  if (!value) return githubFallback.lastCommit;
  const minutes = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} 天前`;
  return `${Math.round(days / 30)} 个月前`;
}

function formatIdleTime(value, now = Date.now()) {
  if (!value) return githubFallback.idleTime;
  const seconds = Math.max(0, Math.floor((now - new Date(value).getTime()) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function useIdleTime(value) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return formatIdleTime(value, now);
}

function formatClock(date = new Date()) {
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

function readGithubCache() {
  try {
    const cached = JSON.parse(window.sessionStorage.getItem(GITHUB_CACHE_KEY));
    if (cached?.savedAt && Date.now() - cached.savedAt < GITHUB_CACHE_TTL) return cached.data;
  } catch {
    void 0;
  }
  return null;
}

function buildGithubSummary(user, repos, languageMaps = [], latestCommits = []) {
  const sorted = [...repos].sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));
  const latest = sorted[0];
  const pushedAt = latest?.pushed_at;
  const commitAt = latestCommits[0]?.commit?.committer?.date;
  const useCommitAt = commitAt && (!pushedAt || new Date(commitAt) > new Date(pushedAt));
  const lastCommitAt = useCommitAt ? commitAt : pushedAt || githubFallback.lastCommitAt;
  const languageBytes = sorted.reduce((counts, repo, index) => {
    const repoLanguages = languageMaps[index] || (repo.language ? { [repo.language]: 1 } : {});
    Object.entries(repoLanguages).forEach(([language, bytes]) => {
      counts[language] = (counts[language] || 0) + bytes;
    });
    return counts;
  }, {});
  const languageTotal = Object.values(languageBytes).reduce((sum, bytes) => sum + bytes, 0);
  const sortedLanguages = Object.entries(languageBytes)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);
  let allocated = 0;
  const languages = sortedLanguages.map(([name, bytes], index) => {
    const remaining = 100 - allocated;
    const percent = index === sortedLanguages.length - 1
      ? remaining
      : Math.round((bytes / languageTotal) * 100);
    allocated += percent;
    return { name, percent: Math.max(0, percent) };
  });

  return {
    publicRepos: user.public_repos ?? repos.length,
    stars: repos.reduce((sum, repo) => sum + (repo.stargazers_count || 0), 0),
    followers: user.followers ?? 0,
    idleTime: formatIdleTime(lastCommitAt),
    lastCommit: formatRelativeTime(lastCommitAt),
    lastCommitAt,
    activeRepo: useCommitAt ? GITHUB_REPO : latest?.name || githubFallback.activeRepo,
    updatedAt: formatClock(),
    languages: languages.length ? languages : githubFallback.languages,
    recentRepos: sorted.slice(0, 4).map((repo) => ({
      name: repo.name,
      description: repo.description || '暂无描述',
      language: repo.language || '其他',
      stars: repo.stargazers_count || 0,
      updated: formatRelativeTime(repo.pushed_at),
      href: repo.html_url,
    })),
  };
}

function useGithubDashboard() {
  const [data, setData] = useState(() => readGithubCache() || githubFallback);
  const [refreshing, setRefreshing] = useState(false);
  const [status, setStatus] = useState('idle');
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    let alive = true;
    setRefreshing(true);
    setStatus('loading');
    const stamp = Date.now();
    Promise.all([
      fetch(`https://api.github.com/users/${GITHUB_USER}?stamp=${stamp}`, { cache: 'no-store' }),
      fetch(`https://api.github.com/users/${GITHUB_USER}/repos?sort=pushed&per_page=100&stamp=${stamp}`, { cache: 'no-store' }),
    ])
      .then(([userResponse, reposResponse]) => {
        if (!userResponse.ok || !reposResponse.ok) throw new Error('GitHub request failed');
        return Promise.all([userResponse.json(), reposResponse.json()]);
      })
      .then(([user, repos]) => Promise.all([
        Promise.resolve(user),
        Promise.resolve(repos),
        fetch(`https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}/commits?per_page=1&stamp=${stamp}`, {
          cache: 'no-store',
        })
          .then((response) => (response.ok ? response.json() : []))
          .catch(() => []),
        Promise.all(repos.map((repo) => fetch(`${repo.languages_url}?stamp=${stamp}`, {
          cache: 'no-store',
        })
          .then((response) => (response.ok ? response.json() : {}))
          .catch(() => ({})))),
      ]))
      .then(([user, repos, latestCommits, languageMaps]) => {
        if (!alive) return;
        const next = buildGithubSummary(user, repos, languageMaps, latestCommits);
        setData(next);
        setStatus('success');
        try {
          window.sessionStorage.setItem(
            GITHUB_CACHE_KEY,
            JSON.stringify({ savedAt: Date.now(), data: next }),
          );
        } catch {
          void 0;
        }
      })
      .catch(() => {
        if (!alive) return;
        setData((current) => ({ ...current, updatedAt: formatClock() }));
        setStatus('fallback');
      })
      .finally(() => {
        if (alive) setRefreshing(false);
      });

    return () => {
      alive = false;
    };
  }, [refreshToken]);

  return {
    data,
    refreshing,
    status,
    refresh: () => {
      setData((current) => ({ ...current, updatedAt: formatClock() }));
      setRefreshToken((value) => value + 1);
    },
  };
}

function GithubDashboard() {
  const { data, refreshing, status, refresh } = useGithubDashboard();
  const idleTime = useIdleTime(data.lastCommitAt);

  return (
    <section className="github-dashboard" aria-labelledby="github-dashboard-title">
      <div className="github-dashboard__heading">
        <div>
          <Github size={20} strokeWidth={1.8} aria-hidden="true" />
          <h2 id="github-dashboard-title">GitHub</h2>
        </div>
        <a href={site.github} target="_blank" rel="noreferrer">
          查看主页
          <ChevronRight size={16} strokeWidth={1.8} aria-hidden="true" />
        </a>
      </div>

      <div className="github-summary-grid" aria-busy={refreshing}>
        <LiquidSurface className="github-card github-card--idle" cornerRadius={24}>
          <div className="github-card__heading">
            <Fish size={17} strokeWidth={1.8} aria-hidden="true" />
            <h3>摸鱼状态</h3>
          </div>
          <strong className="github-card__timer">{idleTime}</strong>
          <div className="github-card__meta">
            <span>最后提交 {data.lastCommit}</span>
            <span>{data.activeRepo}</span>
          </div>
        </LiquidSurface>

        <LiquidSurface className="github-card github-card--overview" cornerRadius={24}>
          <div className="github-card__heading">
            <FolderGit2 size={17} strokeWidth={1.8} aria-hidden="true" />
            <h3>GitHub 概览</h3>
          </div>
          <div className="github-metrics">
            <div>
              <span>仓库</span>
              <strong>{data.publicRepos}</strong>
            </div>
            <div>
              <span>Star</span>
              <strong>{data.stars}</strong>
            </div>
            <div>
              <span>关注者</span>
              <strong>{data.followers}</strong>
            </div>
          </div>
          <small>数据来自 GitHub API</small>
        </LiquidSurface>

        <LiquidSurface className="github-card github-card--languages" cornerRadius={24}>
          <div className="github-card__heading">
            <Code2 size={17} strokeWidth={1.8} aria-hidden="true" />
            <h3>常用语言</h3>
          </div>
          <div className="github-language-list">
            {data.languages.map((language) => (
              <div className="github-language" key={language.name}>
                <span className="github-language__name">
                  <i style={{ background: languageColors[language.name] || languageColors['其他'] }} />
                  {language.name}
                </span>
                <span className="github-language__track" aria-hidden="true">
                  <span style={{ width: `${Math.max(4, language.percent)}%` }} />
                </span>
                <strong>{language.percent}%</strong>
              </div>
            ))}
          </div>
        </LiquidSurface>
      </div>

    </section>
  );
}

function AboutPage() {
  return (
    <>
      <section className="page page-about">
        <PageIntro
          eyebrow="ABOUT"
          title="关于"
          lead="终其一生，钟情于李"
        />
        <LiquidSurface className="profile-card" cornerRadius={28}>
          <img
            className="profile-card__avatar"
            src={site.avatar}
            alt={aboutName}
            width="400"
            height="400"
            loading="lazy"
            decoding="async"
          />
          <div className="profile-card__body">
            <h2>{aboutName}</h2>
            <p className="profile-card__tagline">终其一生，钟情于李</p>
            <ul className="profile-card__tags" aria-label="个性标签">
              {profileTags.map((tag) => <li key={tag}>{tag}</li>)}
            </ul>
          </div>
          <div className="profile-card__actions">
            {contactItems.map((item) => (
              <a
                className="profile-card__action"
                href={item.href}
                key={item.label}
                target={item.target}
                rel={item.target ? 'noreferrer' : undefined}
              >
                {item.icon}
                <span>{item.label}</span>
              </a>
            ))}
          </div>
        </LiquidSurface>

        <GithubDashboard />
      </section>
    </>
  );
}

function ArticlesPage({ articleId, onNavigateArticle }) {
  const [articles, setArticles] = useState(null);
  const [pendingArticleId, setPendingArticleId] = useState(null);

  useEffect(() => {
    let alive = true;
    import('./data/articles.js')
      .then((module) => {
        if (alive) setArticles(module.allArticles);
      })
      .catch(() => {
        if (alive) setArticles([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  const active = articles?.find((article) => article.id === articleId);

  const openArticle = (article) => {
    flushSync(() => setPendingArticleId(article.id));
    if (onNavigateArticle) onNavigateArticle(article.id, 'forward');
    else window.location.hash = `#/articles/${encodeURIComponent(article.id)}`;
  };

  const closeArticle = () => {
    if (active) flushSync(() => setPendingArticleId(active.id));
    if (onNavigateArticle) onNavigateArticle(null, 'back');
    else window.location.hash = '#/articles';
  };

  if (active) {
    return <ArticleView article={active} onBack={closeArticle} />;
  }

  return (
    <section className="page">
      <PageIntro eyebrow="ARTICLES" title="文章" lead="记录开发过程、想法和日常折腾。" />
      {articles?.length ? (
          <div className="article-list">
            {articles.map((article) => (
              <LiquidSurface
                className={`article-row-glass ${pendingArticleId === article.id ? 'is-vt-source' : ''}`}
                key={article.id}
                cornerRadius={20}
              >
                <button
                  className="article-row"
                  type="button"
                  onClick={() => openArticle(article)}
                >
                  <span className="article-row__tag">{article.tag}</span>
                  <span className="article-row__title">{article.title}</span>
                  <span className="article-row__summary">{article.summary}</span>
                  <span className="article-row__meta">
                    <span className="article-row__date">{article.date}</span>
                    <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
                  </span>
                </button>
              </LiquidSurface>
            ))}
          </div>
        ) : articles ? (
          <EmptyState icon={FileText} title="还没有文章" lead="第一篇文章发布后会显示在这里。" />
        ) : null}
    </section>
  );
}

function DevicesPage() {
  return <LoveLogin />;
}

function NotFoundPage() {
  return (
    <section className="page">
      <PageIntro
        eyebrow="404"
        title="页面走丢了"
        lead="这个地址不存在，或者内容已经移动到别处。"
      />
      <EmptyState icon={Sparkles} title="没有找到这个页面" lead="返回首页继续逛逛，或者从顶部导航重新选择。" />
      <a className="not-found__link" href="#/">
        返回首页
      </a>
    </section>
  );
}

function Page({ route, ready, articleId, notFound, onNavigateArticle, onOpenPlayer, onExitPlayer }) {
  if (route === 'player') {
    return createPortal(<FoliaPlayer onExit={onExitPlayer} />, document.body);
  }
  if (notFound) return <NotFoundPage />;
  if (route === 'about') return <MemoAboutPage />;
  if (route === 'articles') {
    return <MemoArticlesPage articleId={articleId} onNavigateArticle={onNavigateArticle} />;
  }
  if (route === 'devices') return <MemoDevicesPage />;
  return <MemoHomePage ready={ready} onOpenPlayer={onOpenPlayer} />;
}

const MemoHomePage = memo(HomePage);
const MemoAboutPage = memo(AboutPage);
const MemoArticlesPage = memo(ArticlesPage);
const MemoDevicesPage = memo(DevicesPage);

export default function App() {
  const { route, articleId, notFound, navigate } = useRoute();
  const compactNav = useCompactNav();
  const navMode = useNavMode();
  const landscapeTouch = useMediaQuery('(orientation: landscape) and (max-height: 560px) and (pointer: coarse)');
  const allowPageSwipe = compactNav || navMode.mode === 'adaptive-dock' || landscapeTouch;
  const pageSwipe = useSwipePages({ route, disabled: !allowPageSwipe });
  const pageSwipeActive = pageSwipe.swiping;
  const pageSwipeSlot = pageSwipe.swipeSlot;
  useScrollBounce();
  const reduced = usePrefersReducedMotion();
  const fine = useFinePointer();
  const railNav = navMode.mode === 'rail';
  const coverNav = Boolean(navMode.cover);
  const adaptiveDock = navMode.mode === 'adaptive-dock';
  const shellCompact = compactNav || railNav || adaptiveDock;
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('sardine-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [ready, setReady] = useState(false);
  const [backgroundReady, setBackgroundReady] = useState(() => fine);
  const [backgroundActive, setBackgroundActive] = useState(true);
  const [windowFocused, setWindowFocused] = useState(() => document.hasFocus?.() ?? true);
  const [interacting, setInteracting] = useState(true);
  const interactTimerRef = useRef(null);
  const backgroundPauseRef = useRef(0);
  const navTransitionRef = useRef(0);
  const articleTransitionRef = useRef(0);
  const mainRef = useRef(null);
  const hasMountedRef = useRef(false);
  const routeKeys = navItems.map((item) => item.key);
  const routeIndex = routeKeys.indexOf(route);
  const pageSlots = [
    { slot: 'prev', route: routeKeys[routeIndex - 1] },
    { slot: 'current', route },
    { slot: 'next', route: routeKeys[routeIndex + 1] },
  ];
  const swipeRoute = pageSwipeActive && pageSwipeSlot
    ? pageSlots.find(({ slot }) => slot === pageSwipeSlot)?.route
    : null;
  const navVisualKey = compactNav || navMode.mode === 'adaptive-dock' ? (swipeRoute || route) : route;

  const nextTheme = THEME_CYCLE[(THEME_CYCLE.indexOf(theme) + 1) % THEME_CYCLE.length];
  const themeTitle = `切换到${THEME_META[nextTheme].label}主题`;

  const navigateTo = (nextRoute) => {
    if (nextRoute === route) return;
    if (nextRoute === 'player') {
      navigate('player');
      return;
    }

    const nextIndex = routeKeys.indexOf(nextRoute);
    if (nextIndex < 0) return;
    let committed = false;
    const commit = () => {
      if (committed) return;
      committed = true;
      navigate(nextRoute);
    };

    if (reduced || document.hidden || !document.startViewTransition) {
      commit();
      return;
    }

    const root = document.documentElement;
    const transitionId = ++navTransitionRef.current;
    window.dispatchEvent(new Event('sardine:background-pause'));
    root.dataset.navDirection = nextIndex > routeIndex ? 'forward' : 'back';
    const transition = document.startViewTransition(() => flushSync(commit));
    const fallbackTimer = window.setTimeout(commit, 120);
    const clearDirection = () => {
      window.clearTimeout(fallbackTimer);
      if (navTransitionRef.current === transitionId) delete root.dataset.navDirection;
      window.dispatchEvent(new Event('sardine:background-resume'));
    };
    transition.finished.then(clearDirection, clearDirection);
  };

  const navigateArticle = (nextArticleId, direction) => {
    const commit = () => navigate('articles', nextArticleId);
    if (reduced || document.hidden || !document.startViewTransition) {
      commit();
      return;
    }

    const root = document.documentElement;
    const transitionId = ++articleTransitionRef.current;
    window.dispatchEvent(new Event('sardine:background-pause'));
    root.dataset.articleDirection = direction;
    const transition = document.startViewTransition(() => flushSync(commit));
    const clearDirection = () => {
      if (articleTransitionRef.current === transitionId) delete root.dataset.articleDirection;
      window.dispatchEvent(new Event('sardine:background-resume'));
    };
    transition.finished.then(clearDirection, clearDirection);
  };

  const handleNavClick = (event, nextRoute) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    navigateTo(nextRoute);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      hasMountedRef.current = true;
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hasMountedRef.current) return;
    mainRef.current?.focus({ preventScroll: true });
  }, [route, articleId, notFound]);

  useEffect(() => {
    const wake = () => {
      setInteracting(true);
      clearTimeout(interactTimerRef.current);
      interactTimerRef.current = window.setTimeout(() => setInteracting(false), 1600);
    };
    const events = ['pointermove', 'pointerdown', 'wheel', 'keydown'];
    events.forEach((name) => window.addEventListener(name, wake, { passive: true }));
    return () => {
      events.forEach((name) => window.removeEventListener(name, wake));
      clearTimeout(interactTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onFocus = () => setWindowFocused(true);
    const onBlur = () => setWindowFocused(false);
    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content',
      theme === 'dark' ? '#191436' : '#fff1f6',
    );
    localStorage.setItem('sardine-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.navLayout = railNav ? 'vertical' : 'horizontal';
    return () => {
      delete document.documentElement.dataset.navLayout;
    };
  }, [railNav]);

  useEffect(() => {
    const delay = reduced ? 0 : 4200;
    const timer = window.setTimeout(() => setReady(true), delay);
    return () => window.clearTimeout(timer);
  }, [reduced]);

  useEffect(() => {
    if (backgroundReady || !ready) return undefined;
    const schedule = window.requestIdleCallback?.bind(window) || ((callback) => window.setTimeout(callback, 200));
    const cancel = window.cancelIdleCallback?.bind(window) || window.clearTimeout;
    const idle = schedule(() => setBackgroundReady(true), { timeout: 1200 });
    return () => cancel(idle);
  }, [backgroundReady, ready]);

  useEffect(() => {
    if (fine) import('./components/reactbits/StrokeText.jsx').catch(() => {});
  }, [fine]);

  useEffect(() => {
    const connection = navigator.connection;
    if (connection?.saveData || connection?.effectiveType?.includes('2g')) return undefined;
    const schedule = window.requestIdleCallback?.bind(window) || ((callback) => window.setTimeout(callback, 1500));
    const cancel = window.cancelIdleCallback?.bind(window) || window.clearTimeout;
    const idle = schedule(() => {
      import('./data/articles.js').catch(() => {});
    }, { timeout: 2500 });
    return () => cancel(idle);
  }, []);

  useEffect(() => {
    const pause = () => {
      backgroundPauseRef.current += 1;
      setBackgroundActive(false);
    };
    const resume = () => {
      backgroundPauseRef.current = Math.max(0, backgroundPauseRef.current - 1);
      if (backgroundPauseRef.current === 0) setBackgroundActive(true);
    };
    window.addEventListener('sardine:background-pause', pause);
    window.addEventListener('sardine:background-resume', resume);
    return () => {
      window.removeEventListener('sardine:background-pause', pause);
      window.removeEventListener('sardine:background-resume', resume);
    };
  }, []);

  useEffect(() => {
    let resumeTimer;
    let gesturePaused = false;
    const isMobileGesture = () =>
      window.matchMedia?.('(max-width: 760px)').matches ||
      window.matchMedia?.('(pointer: coarse)').matches;
    const pause = () => {
      if (!gesturePaused) {
        gesturePaused = true;
        window.dispatchEvent(new Event('sardine:background-pause'));
      }
      window.clearTimeout(resumeTimer);
    };
    const resume = () => {
      window.clearTimeout(resumeTimer);
      resumeTimer = window.setTimeout(() => {
        if (!gesturePaused) return;
        gesturePaused = false;
        window.dispatchEvent(new Event('sardine:background-resume'));
      }, 180);
    };
    const pauseWhileScrolling = () => {
      pause();
      resume();
    };
    const onPointerDown = () => {
      if (isMobileGesture()) pause();
    };
    const onPointerUp = () => {
      if (isMobileGesture()) resume();
    };

    window.addEventListener('scroll', pauseWhileScrolling, { passive: true });
    window.addEventListener('touchmove', pauseWhileScrolling, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    return () => {
      window.removeEventListener('scroll', pauseWhileScrolling);
      window.removeEventListener('touchmove', pauseWhileScrolling);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.clearTimeout(resumeTimer);
    };
  }, []);

  const cycleTheme = (origin) => {
    const index = THEME_CYCLE.indexOf(theme);
    const next = THEME_CYCLE[(index + 1) % THEME_CYCLE.length];
    const root = document.documentElement;

    if (origin && !reduced && document.startViewTransition) {
      root.style.setProperty('--theme-origin-x', `${origin.x}px`);
      root.style.setProperty('--theme-origin-y', `${origin.y}px`);
      const transition = document.startViewTransition(() => {
        root.dataset.theme = next;
        setTheme(next);
      });
      transition.finished.finally(() => {
        root.style.removeProperty('--theme-origin-x');
        root.style.removeProperty('--theme-origin-y');
      });
      return;
    }

    root.dataset.theme = next;
    setTheme(next);
  };

  const topbarInnerRef = useRef(null);
  const desktopNavRef = useRef(null);
  const [pillGeom, setPillGeom] = useState({ x: 0, w: 0 });
  const [pillReady, setPillReady] = useState(false);
  const lastPillGeomRef = useRef({ x: 0, w: 0 });
  const pillBoostTimerRef = useRef(null);

  useLayoutEffect(() => {
    const nav = desktopNavRef.current;
    if (!nav) return undefined;

    const update = () => {
      const active = nav.querySelector('.nav-link.is-active');
      if (!active) return;

      const x = active.offsetLeft;
      const w = active.offsetWidth;
      const changed = lastPillGeomRef.current.x !== x || lastPillGeomRef.current.w !== w;
      lastPillGeomRef.current = { x, w };
      setPillGeom((prev) => (prev.x === x && prev.w === w ? prev : { x, w }));
      if (changed) {
        const pill = nav.querySelector('.desktop-nav__pill');
        if (pill) {
          pill.style.willChange = 'transform, width';
          clearTimeout(pillBoostTimerRef.current);
          pillBoostTimerRef.current = window.setTimeout(() => {
            if (pill.isConnected) pill.style.willChange = 'auto';
          }, 420);
        }
      }
    };

    update();
    const raf = requestAnimationFrame(update);
    document.fonts?.ready?.then(update).catch(() => {});
    window.addEventListener('resize', update);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', update);
      clearTimeout(pillBoostTimerRef.current);
    };
  }, [navVisualKey, fine, ready]);

  useEffect(() => {
    requestAnimationFrame(() => setPillReady(true));
  }, []);

  const dockNavRef = useRef(null);
  const [dockGeom, setDockGeom] = useState({ x: 0, w: 0 });
  const [dockReady, setDockReady] = useState(false);
  const lastDockGeomRef = useRef({ x: 0, w: 0 });
  const dockBoostTimerRef = useRef(null);

  useLayoutEffect(() => {
    const dock = dockNavRef.current;
    if (!dock) return undefined;

    const update = () => {
      const active = dock.querySelector('.dock-link.is-active');
      if (!active) return;

      const x = active.offsetLeft;
      const w = active.offsetWidth;
      const changed = lastDockGeomRef.current.x !== x || lastDockGeomRef.current.w !== w;
      lastDockGeomRef.current = { x, w };
      setDockGeom((prev) => (prev.x === x && prev.w === w ? prev : { x, w }));
      if (changed) {
        const glass = dock.querySelector('.dock-glass');
        if (glass) {
          glass.style.willChange = 'transform, width';
          clearTimeout(dockBoostTimerRef.current);
          dockBoostTimerRef.current = window.setTimeout(() => {
            if (glass.isConnected) glass.style.willChange = 'auto';
          }, 400);
        }
      }
    };

    update();
    const raf = requestAnimationFrame(update);
    document.fonts?.ready?.then(update).catch(() => {});
    window.addEventListener('resize', update);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', update);
      clearTimeout(dockBoostTimerRef.current);
    };
  }, [navVisualKey, fine, ready]);

  useEffect(() => {
    requestAnimationFrame(() => setDockReady(true));
  }, []);

  useNavMorph({
    compact: compactNav,
    desktopRef: desktopNavRef,
    dockRef: dockNavRef,
    topbarRef: topbarInnerRef,
    reduced,
  });

  useDesktopNavDrag({
    navRef: desktopNavRef,
    activeKey: navVisualKey,
    reduced,
    enabled: fine,
  });

  const background = useMemo(
    () => (
      <FluidBackground
        resolvedTheme={theme}
        reduced={reduced}
        fine={fine}
        focused={windowFocused}
        interacting={interacting}
        running={backgroundActive}
        ready={backgroundReady}
      />
    ),
    [theme, reduced, fine, windowFocused, interacting, backgroundActive, backgroundReady],
  );

  return (
    <div
      className={`app-shell ${ready ? 'is-ready' : 'is-booting'} ${shellCompact ? 'is-nav-compact' : ''} ${railNav ? 'is-nav-rail' : ''} ${coverNav ? 'is-nav-cover' : ''} ${adaptiveDock ? 'is-nav-adaptive-dock' : ''} ${railNav ? (navMode.side === 'left' ? 'is-rail-left' : 'is-rail-right') : ''}`}
    >
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      {background}
      <GlassDefs />
      <div className="welcome-overlay" aria-hidden={ready}>
        <HelloStroke />
      </div>

      <header className="topbar">
        <div className="topbar__inner container">
          <LiquidSurface className="topbar__brand" cornerRadius={999} surfaceRef={topbarInnerRef}>
            <a className="brand" href="#/" aria-label={site.name}>
              <span>{site.name}</span>
              <img className="brand__butterfly" src={site.butterfly} alt="" />
            </a>
          </LiquidSurface>
          <LiquidSurface className="topbar__nav" cornerRadius={999}>
            <nav className="desktop-nav" ref={desktopNavRef} aria-label="主导航">
              <span
                className={`desktop-nav__pill ${pillReady ? '' : 'is-init'}`}
                aria-hidden="true"
                style={{
                  width: `${pillGeom.w}px`,
                  height: '42px',
                  transform: `translateX(${pillGeom.x}px)`,
                  opacity: pillGeom.w ? 1 : 0,
                }}
              />
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <a
                    key={item.key}
                    className={`nav-link ${!notFound && navVisualKey === item.key ? 'is-active' : ''}`}
                    href={item.href}
                    data-nav={item.key}
                    aria-current={!notFound && navVisualKey === item.key ? 'page' : undefined}
                    onClick={(event) => handleNavClick(event, item.key)}
                  >
                    <Icon size={16} strokeWidth={2.1} aria-hidden="true" />
                    <span>{item.label}</span>
                  </a>
                );
              })}
            </nav>
          </LiquidSurface>
          {!railNav ? (
            <div className="topbar__actions">
              <MusicButton onOpenFull={() => navigateTo('player')} />
              <ThemeButton theme={theme} onCycle={cycleTheme} title={themeTitle} />
            </div>
          ) : null}
        </div>
      </header>

      <div className="site-stack">
        <main className="site-main" id="main" ref={mainRef} tabIndex={-1}>
          <div className="page-track">
            {pageSlots.map(({ slot, route: pageRoute }) =>
              pageRoute &&
              (slot === 'current' || (pageSwipeActive && pageSwipeSlot === slot)) ? (
                <div
                  key={pageRoute}
                  className={`page-pane container ${slot === 'current' ? 'is-active' : ''}`}
                  data-slot={slot}
                  aria-hidden={slot === 'current' ? undefined : true}
                  inert={slot === 'current' ? undefined : true}
                >
                  <Page
                    route={pageRoute}
                    ready={ready}
                    articleId={pageRoute === route ? articleId : null}
                    notFound={pageRoute === route && notFound}
                    onNavigateArticle={navigateArticle}
                    onOpenPlayer={() => navigateTo('player')}
                    onExitPlayer={() => navigateTo('home')}
                  />
                </div>
              ) : null,
            )}
          </div>
        </main>

        <footer className="site-footer container">
          <p className="site-footer__brand">
            {site.name}
            <img className="brand__butterfly" src={site.butterfly} alt="" />
          </p>
        </footer>
      </div>

      <LiquidSurface
        className="mobile-dock"
        cornerRadius={999}
        surfaceRef={dockNavRef}
        role="navigation"
        ariaLabel="移动端导航"
      >
        <span
          className={`dock-glass ${dockReady ? '' : 'is-init'}`}
          aria-hidden="true"
          style={{
            width: `${dockGeom.w}px`,
            height: '44px',
            transform: `translateX(${dockGeom.x}px)`,
            opacity: dockGeom.w ? 1 : 0,
            left: 0,
          }}
        />
        <DockLens active={navVisualKey} items={navItems} reduced={reduced} />
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <a
              key={item.key}
              className={`dock-link ${!notFound && navVisualKey === item.key ? 'is-active' : ''}`}
              href={item.href}
              data-nav={item.key}
              aria-label={item.label}
              aria-current={!notFound && navVisualKey === item.key ? 'page' : undefined}
              onClick={(event) => handleNavClick(event, item.key)}
            >
              <Icon size={20} strokeWidth={2} aria-hidden="true" />
              <span className="dock-link__label">{item.label}</span>
            </a>
          );
        })}
      </LiquidSurface>

      {railNav ? (
        <SideRailNav
          activeKey={navVisualKey}
          notFound={notFound}
          onNavClick={handleNavClick}
          side={navMode.side}
        />
      ) : null}

      {railNav ? (
        <NavControls
          side={navMode.side}
          theme={theme}
          onCycleTheme={cycleTheme}
          themeTitle={themeTitle}
          onOpenPlayer={() => navigateTo('player')}
        />
      ) : null}

    </div>
  );
}
