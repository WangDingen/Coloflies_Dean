/* ============================================================
   小窝 · Glass Den — 交互与渲染
   ============================================================ */
(() => {
  "use strict";

  const C = window.SITE_CONFIG;
  const main = document.getElementById("main");
  const navPill = document.getElementById("nav-pill");
  const themeBtn = document.getElementById("theme-btn");
  const themeIcon = document.getElementById("theme-icon");
  const themeLabel = document.getElementById("theme-label");
  const metaTheme = document.querySelector('meta[name="theme-color"]');

  document.getElementById("brand-name").textContent = C.name;
  document.getElementById("footer-name").textContent = C.name;
  document.title = C.name;

  const NAV_ITEMS = ["home", "about", "devices", "articles", "changelog"];
  const LANG_COLORS = {
    JavaScript: "#f1e05a", TypeScript: "#3178c6", Python: "#3572A5",
    HTML: "#e34c26", CSS: "#563d7c", Vue: "#41b883", Go: "#00ADD8",
    Rust: "#dea584", Java: "#b07219", C: "#555555", "C++": "#f34b7d",
    Shell: "#89e051", Other: "#c084fc",
  };
  const GITHUB_FALLBACK = {
    login: C.profile.github,
    public_repos: 2,
    followers: 0,
    totalStars: 0,
    pushed_at: "2021-06-03T17:50:39Z",
    latestRepo: "Python",
    languages: [{ name: "Python", percent: 100, color: LANG_COLORS.Python }],
    repos: [
      { name: "WangDingen", description: "Config files for my GitHub profile.", language: null, stargazers_count: 0, pushed_at: "2021-06-03T17:33:21Z", html_url: "https://github.com/WangDingen/WangDingen" },
      { name: "Python", description: "All Algorithms implemented in Python (fork).", language: "Python", stargazers_count: 0, pushed_at: "2021-06-03T17:50:39Z", html_url: "https://github.com/WangDingen/Python" },
    ],
    isFallback: true,
  };

  /* ---------- 工具 ---------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[m]));
  const attr = (s) => esc(s);
  const fmtDate = (iso) => {
    if (!iso) return "暂无记录";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "暂无记录";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const relTime = (iso) => {
    if (!iso) return "暂无提交";
    const diff = Date.now() - new Date(iso).getTime();
    if (Number.isNaN(diff)) return "暂无提交";
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "刚刚";
    if (mins < 60) return `${mins} 分钟前`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} 小时前`;
    const days = Math.floor(hrs / 24);
    if (days < 30) return `${days} 天前`;
    if (days < 365) return `${Math.floor(days / 30)} 个月前`;
    return `${Math.floor(days / 365)} 年前`;
  };

  /* ---------- 主题 ---------- */
  function applyTheme(theme, persist = true) {
    document.documentElement.dataset.theme = theme;
    const dark = theme === "dark";
    themeIcon.textContent = dark ? "☀" : "☾";
    themeLabel.textContent = dark ? "浅色" : "深色";
    metaTheme.setAttribute("content", dark ? "#191436" : "#fff1f6");
    if (persist) try { localStorage.setItem("glass-den-theme", theme); } catch (_) {}
    if (window.__fluidSetTheme) window.__fluidSetTheme(dark);
  }
  let savedTheme = "light";
  try { savedTheme = localStorage.getItem("glass-den-theme") || "light"; } catch (_) {}
  applyTheme(savedTheme, false);
  themeBtn.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
  });

  /* ---------- 导航胶囊 ---------- */
  function movePill(active) {
    const el = document.querySelector(`.desktop-nav a[data-nav="${active}"]`);
    if (!el || !navPill) return;
    navPill.style.width = `${el.offsetWidth}px`;
    navPill.style.transform = `translateX(${el.offsetLeft - 6}px)`;
  }
  function setActiveNav(section) {
    document.querySelectorAll("[data-nav]").forEach((a) => {
      a.classList.toggle("is-active", a.dataset.nav === section);
    });
    movePill(section);
  }
  window.addEventListener("resize", () => {
    const active = document.querySelector(".desktop-nav a.is-active");
    if (active) movePill(active.dataset.nav);
  });

  /* ---------- 页面模板 ---------- */
  function viewHead(eyebrow, title, desc) {
    return `<div class="view-head">
      <span class="eyebrow">${esc(eyebrow)}</span>
      <h2>${esc(title)}</h2>
      <p>${esc(desc)}</p>
    </div>`;
  }

  function renderHome() {
    const cards = C.collection.map((item) => `
      <a class="collection-card glass" href="${attr(item.url)}" ${item.url.startsWith("http") ? 'target="_blank" rel="noopener noreferrer"' : ""}>
        <div class="card-top">
          <span class="card-icon" aria-hidden="true">${esc(item.icon || "✦")}</span>
          <span class="card-tag">${esc(item.tag || "收藏")}</span>
        </div>
        <div>
          <h3>${esc(item.title)}</h3>
          <p>${esc(item.desc)}</p>
        </div>
        <span class="card-arrow" aria-hidden="true">↗</span>
      </a>`).join("");

    return `<section class="view" aria-label="首页">
      <div class="hero glass">
        <div class="hero__hello" aria-hidden="true">Hello</div>
        <div class="hero__tagline">${esc(C.tagline)}</div>
        <h1>${esc(C.heroTitle)}</h1>
        <p>${esc(C.heroSubtitle)}</p>
        <div class="hero__actions">
          <a class="btn btn--accent" href="#/about">认识一下 ↗</a>
          <a class="btn" href="#/articles">读点东西</a>
        </div>
        <div class="hero__blob" aria-hidden="true"></div>
      </div>
      <div class="scroll-hint" aria-hidden="true">向下慢慢逛</div>
      ${viewHead("Collection", "收藏与推荐", "常用的工具、规范与灵感入口，示例内容可在 config.js 中替换。")}
      <div class="collection-grid">${cards}</div>
    </section>`;
  }

  function renderAbout() {
    const p = C.profile;
    return `<section class="view" aria-label="关于">
      ${viewHead("About", "关于我", "个人资料、标签与实时 GitHub 数据")}
      <div class="profile-card glass">
        <img class="profile-card__avatar" src="${attr(C.avatar)}" alt="${attr(p.name)} 的头像" />
        <div>
          <h3 class="profile-card__name">${esc(p.name)}</h3>
          <div class="profile-card__role">${esc(p.role)}</div>
          <p class="profile-card__bio">${esc(p.bio)}</p>
          <ul class="tags">${p.tags.map((t) => `<li># ${esc(t)}</li>`).join("")}</ul>
          <div class="profile-card__actions">
            <a class="btn btn--accent" href="https://github.com/${attr(p.github)}" target="_blank" rel="noopener noreferrer">GitHub 主页 ↗</a>
            <a class="btn" href="mailto:${attr(p.email)}">发邮件 ✉</a>
          </div>
        </div>
      </div>

      <div class="section-title">
        <h3>⌘ GitHub 数据</h3>
        <button class="ghost-btn" id="gh-refresh" type="button">刷新数据 ↻</button>
      </div>
      <div id="gh-content">
        <div class="github-grid">
          <div class="gh-card glass"><div class="gh-card__label">加载中</div><div class="gh-card__value">···</div><div class="gh-card__sub">正在读取 GitHub 公开数据</div></div>
          <div class="gh-card glass"><div class="gh-card__label">加载中</div><div class="gh-card__value">···</div><div class="gh-card__sub">正在读取 GitHub 公开数据</div></div>
          <div class="gh-card glass"><div class="gh-card__label">摸鱼状态</div><div class="gh-card__value">···</div><div class="gh-card__sub">正在读取最近提交</div></div>
        </div>
      </div>
    </section>`;
  }

  function renderDevices(filter = "all") {
    const cats = [
      ["all", "全部"], ["laptop", "笔记本"], ["phone", "手机"],
      ["tablet", "平板"], ["other", "其他"],
    ];
    const chips = cats.map(([key, label]) =>
      `<button class="filter-chip ${filter === key ? "is-active" : ""}" type="button" data-filter="${key}">${label}</button>`).join("");
    const list = C.devices.filter((d) => filter === "all" || d.category === filter);
    const cards = list.length ? list.map((d) => `
      <article class="device-card glass">
        <div class="device-art" aria-hidden="true">${deviceArt(d.category)}</div>
        <div>
          <div class="device-card__cat">${esc(d.categoryLabel)}</div>
          <h3>${esc(d.name)}</h3>
          <p class="device-card__spec">${esc(d.spec)}</p>
          <p class="device-card__note">${esc(d.note)}</p>
          <a class="device-card__link" href="${attr(d.url)}" target="_blank" rel="noopener noreferrer">${esc(d.urlLabel || "官网入口")} ↗</a>
        </div>
      </article>`).join("") : `<div class="empty-state glass"><h3>这个分类还是空的</h3><p>在 config.js 的 devices 里补充设备即可。</p></div>`;

    return `<section class="view" aria-label="设备">
      ${viewHead("Devices", "设备清单", "按使用场景放着目前陪在身边的机器，型号与来源都写了清楚。")}
      <div class="filter-bar" role="group" aria-label="设备分类">${chips}</div>
      <div class="device-grid">${cards}</div>
    </section>`;
  }

  function deviceArt(type) {
    if (type === "laptop") return `<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="20" width="68" height="46" rx="6"/><path d="M8 74h80l-6-8H14l-6 8Z"/><path d="M42 70h12"/></svg>`;
    if (type === "phone") return `<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="28" y="10" width="40" height="76" rx="9"/><path d="M42 18h12"/><path d="M44 78h8"/><circle cx="48" cy="48" r="10" opacity=".55"/></svg>`;
    if (type === "tablet") return `<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="15" y="16" width="66" height="64" rx="8"/><path d="M44 74h8"/><path d="M27 30h42v34H27z" opacity=".45"/></svg>`;
    return `<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M22 52v-8a26 26 0 0 1 52 0v8"/><rect x="16" y="48" width="16" height="28" rx="8"/><rect x="64" y="48" width="16" height="28" rx="8"/><path d="M32 70c6 6 26 6 32 0"/></svg>`;
  }

  function renderArticles() {
    const rows = C.articles.map((a) => `
      <a class="article-row glass" href="#/article/${attr(a.id)}">
        <div>
          <div class="article-row__meta"><span class="article-row__cat">${esc(a.category)}</span><time>${esc(a.date)}</time></div>
          <h3>${esc(a.title)}</h3>
          <p>${esc(a.summary)}</p>
        </div>
        <span class="article-row__arrow" aria-hidden="true">↗</span>
      </a>`).join("");
    return `<section class="view" aria-label="文章">
      ${viewHead("Journal", "文章", "记录开发过程、想法和日常折腾。")}
      <div class="article-list">${rows || `<div class="empty-state glass"><h3>还没有文章</h3><p>第一篇文章发布后会显示在这里。</p></div>`}</div>
    </section>`;
  }

  function renderArticle(id) {
    const a = C.articles.find((x) => x.id === id);
    if (!a) return render404();
    return `<section class="view article-detail" aria-label="文章详情">
      <a class="btn article-detail__back" href="#/articles">← 返回列表</a>
      <div class="article-detail__header glass">
        <div class="article-row__meta"><span class="article-row__cat">${esc(a.category)}</span><time>${esc(a.date)}</time></div>
        <h1>${esc(a.title)}</h1>
        <ul class="tags">${(a.tags || []).map((t) => `<li># ${esc(t)}</li>`).join("")}</ul>
      </div>
      <div class="article-detail__body glass">
        ${a.body.map((para) => `<p>${esc(para)}</p>`).join("")}
      </div>
    </section>`;
  }

  let bookIndex = 0;
  function renderChangelog(direction = 0) {
    const total = C.changelog.length;
    bookIndex = Math.max(0, Math.min(total - 1, bookIndex));
    const item = C.changelog[bookIndex];
    return `<section class="view" aria-label="更新日志">
      ${viewHead("Changelog", "更新日志", "记录每次生长，像翻一本小册子。可用键盘左右键翻页。")}
      <div class="book-wrap">
        <div class="book">
          <button class="book-nav glass" id="book-prev" type="button" aria-label="上一版本" ${bookIndex === 0 ? "disabled" : ""}>‹</button>
          <div class="book-sheet glass" style="--turn-x:${direction >= 0 ? "22px" : "-22px"}">
            <div class="book-sheet__version">${esc(item.version)} <time>${esc(item.date)}</time></div>
            <h3>${esc(item.title)}</h3>
            <ul>${item.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          </div>
          <button class="book-nav glass" id="book-next" type="button" aria-label="下一版本" ${bookIndex === total - 1 ? "disabled" : ""}>›</button>
        </div>
        <div class="book-footer">
          <span>${bookIndex + 1} / ${total}</span>
          <span class="book-dots">${C.changelog.map((_, i) => `<button type="button" data-page="${i}" class="${i === bookIndex ? "is-active" : ""}" aria-label="第 ${i + 1} 页"></button>`).join("")}</span>
        </div>
      </div>
    </section>`;
  }

  function render404() {
    return `<section class="view empty-state glass" aria-label="页面不存在">
      <div style="font-size:44px;color:var(--accent);margin-bottom:8px">◌</div>
      <h3>页面走丢了</h3>
      <p>这个地址不存在，或者内容已经移动到别处。</p>
      <a class="btn btn--accent" href="#/home" style="margin-top:14px">返回首页</a>
    </section>`;
  }

  /* ---------- GitHub 实时数据 ---------- */
  function renderGithub(data) {
    const el = document.getElementById("gh-content");
    if (!el) return;
    const repos = [...data.repos].sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));
    const langMap = {};
    repos.forEach((r) => {
      const name = r.language || "Other";
      langMap[name] = (langMap[name] || 0) + 1;
    });
    const total = Object.values(langMap).reduce((a, b) => a + b, 0) || 1;
    const langs = Object.entries(langMap)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({
        name, percent: Math.round(count / total * 100),
        color: LANG_COLORS[name] || LANG_COLORS.Other,
      }));

    el.innerHTML = `
      <div class="github-grid">
        <div class="gh-card glass">
          <div class="gh-card__label">GitHub 概览</div>
          <div class="gh-card__value">${data.public_repos}</div>
          <div class="gh-card__sub">仓库 · <b>${data.totalStars}</b> Star · <b>${data.followers}</b> 关注者</div>
        </div>
        <div class="gh-card glass">
          <div class="gh-card__label">常用语言</div>
          <div class="gh-card__value" style="font-size:22px">${langs[0] ? esc(langs[0].name) : "暂无"}</div>
          <div class="gh-card__sub">按仓库主要语言统计占比</div>
        </div>
        <div class="gh-card glass gh-status">
          <div class="gh-card__label">摸鱼状态</div>
          <div class="gh-status__line"><span class="status-dot"></span>最近提交 <strong>${esc(relTime(data.pushed_at))}</strong></div>
          <div class="gh-status__line">最近活跃仓库 <strong>${esc(data.latestRepo)}</strong></div>
          <div class="gh-card__sub">最后提交于 ${esc(fmtDate(data.pushed_at))}</div>
        </div>
      </div>
      <div class="section-title">
        <h3>◈ 常用语言占比</h3>
        <small>数据来自 GitHub API</small>
      </div>
      <div class="gh-card glass">
        <div class="lang-bar">${langs.map((l) => `<span style="width:${l.percent}%;background:${l.color}" title="${esc(l.name)} ${l.percent}%"></span>`).join("")}</div>
        <ul class="lang-list">${langs.map((l) => `<li><i style="background:${l.color}"></i>${esc(l.name)} <b>${l.percent}%</b></li>`).join("")}</ul>
      </div>
      <div class="section-title">
        <h3>▤ 仓库动态</h3>
        <a class="ghost-btn" href="https://github.com/${attr(data.login)}?tab=repositories" target="_blank" rel="noopener noreferrer">查看主页 ↗</a>
      </div>
      <div class="repo-list">${repos.map((r) => `
        <a class="repo-row glass" href="${attr(r.html_url)}" target="_blank" rel="noopener noreferrer">
          <div>
            <div class="repo-row__name">${esc(r.name)} ↗</div>
            <p class="repo-row__desc">${esc(r.description || "暂无描述")}</p>
          </div>
          <div class="repo-row__meta">
            ${r.language ? `<span class="lang-chip"><i style="background:${LANG_COLORS[r.language] || LANG_COLORS.Other}"></i>${esc(r.language)}</span>` : ""}
            <span>★ ${r.stargazers_count ?? 0}</span>
            <span>更新于 ${esc(fmtDate(r.pushed_at))}</span>
          </div>
        </a>`).join("")}</div>
      <p class="data-note">${data.isFallback
        ? "当前无法连接 GitHub API（可能触发限流），已显示本地快照。<button type=\"button\" id=\"gh-retry\">重试刷新</button>"
        : `数据实时来自 github.com/${esc(data.login)}，每次打开页面自动刷新。`}</p>
    `;
    const retry = document.getElementById("gh-retry");
    if (retry) retry.addEventListener("click", loadGithub);
  }

  async function loadGithub() {
    if (document.getElementById("gh-refresh")) {
      document.getElementById("gh-refresh").textContent = "刷新中…";
    }
    const login = encodeURIComponent(C.profile.github);
    try {
      const [userRes, repoRes] = await Promise.all([
        fetch(`https://api.github.com/users/${login}`, { headers: { Accept: "application/vnd.github+json" } }),
        fetch(`https://api.github.com/users/${login}/repos?per_page=100&sort=updated`, { headers: { Accept: "application/vnd.github+json" } }),
      ]);
      if (!userRes.ok || !repoRes.ok) throw new Error("GitHub API 返回异常");
      const [user, repos] = await Promise.all([userRes.json(), repoRes.json()]);
      const publicRepos = (repos || []).filter((r) => !r.private);
      const latest = [...publicRepos].sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at))[0];
      renderGithub({
        login: user.login,
        public_repos: user.public_repos,
        followers: user.followers,
        totalStars: publicRepos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0),
        pushed_at: latest?.pushed_at || user.updated_at,
        latestRepo: latest?.name || "暂无",
        repos: publicRepos,
        isFallback: false,
      });
    } catch (_) {
      renderGithub(GITHUB_FALLBACK);
    } finally {
      const btn = document.getElementById("gh-refresh");
      if (btn) btn.textContent = "刷新数据 ↻";
    }
  }

  /* ---------- 路由 ---------- */
  function parseHash() {
    const raw = (location.hash || "#/home").replace(/^#\/?/, "");
    const parts = raw.split("/").filter(Boolean);
    return { section: parts[0] || "home", id: parts[1] || null };
  }

  function route() {
    const { section, id } = parseHash();
    let dir = 0;
    if (section === "article" && id) {
      main.innerHTML = renderArticle(id);
      setActiveNav("articles");
    } else if (NAV_ITEMS.includes(section)) {
      if (section === "home") main.innerHTML = renderHome();
      else if (section === "about") { main.innerHTML = renderAbout(); loadGithub(); }
      else if (section === "devices") main.innerHTML = renderDevices();
      else if (section === "articles") main.innerHTML = renderArticles();
      else if (section === "changelog") { main.innerHTML = renderChangelog(dir); }
      setActiveNav(section);
    } else {
      main.innerHTML = render404();
      setActiveNav("");
    }
    window.scrollTo({ top: 0, behavior: "instant" });
    bindViewEvents();
  }

  function bindViewEvents() {
    const refresh = document.getElementById("gh-refresh");
    if (refresh) refresh.addEventListener("click", loadGithub);

    document.querySelectorAll("[data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        main.innerHTML = renderDevices(btn.dataset.filter);
        bindViewEvents();
      });
    });

    const prev = document.getElementById("book-prev");
    const next = document.getElementById("book-next");
    const turn = (delta) => {
      bookIndex = Math.max(0, Math.min(C.changelog.length - 1, bookIndex + delta));
      main.innerHTML = renderChangelog(delta);
      bindViewEvents();
    };
    if (prev) prev.addEventListener("click", () => turn(-1));
    if (next) next.addEventListener("click", () => turn(1));
    document.querySelectorAll("[data-page]").forEach((dot) => {
      dot.addEventListener("click", () => {
        const delta = Number(dot.dataset.page) - bookIndex;
        bookIndex = Number(dot.dataset.page);
        main.innerHTML = renderChangelog(delta);
        bindViewEvents();
      });
    });
  }

  document.addEventListener("keydown", (e) => {
    if (parseHash().section !== "changelog") return;
    if (e.key === "ArrowLeft" && bookIndex > 0) {
      bookIndex--; main.innerHTML = renderChangelog(-1); bindViewEvents();
    } else if (e.key === "ArrowRight" && bookIndex < C.changelog.length - 1) {
      bookIndex++; main.innerHTML = renderChangelog(1); bindViewEvents();
    }
  });

  window.addEventListener("hashchange", route);
  route();
  requestAnimationFrame(() => {
    const active = document.querySelector(".desktop-nav a.is-active");
    if (active) movePill(active.dataset.nav);
  });

  /* ---------- WebGL 动态流体背景 ---------- */
  (function initFluid() {
    const canvas = document.getElementById("fluid");
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!gl) return;

    const vs = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
    const fs = `
      precision mediump float;
      uniform vec2 uRes;
      uniform float uTime;
      uniform vec2 uMouse;
      uniform vec3 uA, uB, uC;
      float field(vec2 p, float t){
        float v = 0.0;
        v += sin(p.x * 1.6 + t * 0.42) * cos(p.y * 1.3 - t * 0.31);
        v += 0.55 * sin(p.x * 2.7 - p.y * 2.1 + t * 0.26);
        v += 0.35 * cos(length(p - vec2(sin(t * 0.18), cos(t * 0.15))) * 3.2 - t * 0.5);
        return v;
      }
      void main(){
        vec2 uv = gl_FragCoord.xy / uRes;
        vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y) * 2.2;
        float t = uTime;
        float f1 = field(p, t);
        float f2 = field(p * 0.75 + vec2(1.7, -1.2), t * 0.8 + 3.1);
        float m = smoothstep(0.0, 1.0, 0.5 + 0.35 * f1);
        float n = smoothstep(0.0, 1.0, 0.5 + 0.35 * f2);
        vec3 col = mix(uA, uB, m);
        col = mix(col, uC, n * 0.42);
        vec2 mp = (uMouse - 0.5) * 2.2;
        float glow = exp(-2.4 * length(p - mp));
        col += (uB - uA) * glow * 0.22;
        float vignette = smoothstep(1.8, 0.25, length(p * 0.72));
        col = mix(uA * 0.94, col, 0.4 + 0.6 * vignette);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }`;
    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
      return sh;
    }
    const prog = gl.createProgram();
    const vsSh = compile(gl.VERTEX_SHADER, vs);
    const fsSh = compile(gl.FRAGMENT_SHADER, fs);
    if (!vsSh || !fsSh) return;
    gl.attachShader(prog, vsSh); gl.attachShader(prog, fsSh); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const U = {
      res: gl.getUniformLocation(prog, "uRes"),
      time: gl.getUniformLocation(prog, "uTime"),
      mouse: gl.getUniformLocation(prog, "uMouse"),
      a: gl.getUniformLocation(prog, "uA"),
      b: gl.getUniformLocation(prog, "uB"),
      c: gl.getUniformLocation(prog, "uC"),
    };
    const PALETTE = {
      light: { a: [1.00, .945, .965], b: [1.00, .855, .920], c: [.875, .925, 1.00] },
      dark:  { a: [.098, .078, .212], b: [.215, .125, .330], c: [.105, .185, .345] },
    };
    let target = PALETTE[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
    let current = { a: [...target.a], b: [...target.b], c: [...target.c] };
    window.__fluidSetTheme = (dark) => { target = PALETTE[dark ? "dark" : "light"]; };

    const mouse = [0.5, 0.5];
    window.addEventListener("pointermove", (e) => {
      mouse[0] = e.clientX / window.innerWidth;
      mouse[1] = 1 - e.clientY / window.innerHeight;
    }, { passive: true });

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.4);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    resize();
    window.addEventListener("resize", resize);

    let raf = 0, last = 0;
    const start = performance.now();
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (document.hidden || now - last < 32) return; // 约 30fps，后台暂停
      last = now;
      for (const k of ["a", "b", "c"]) {
        for (let i = 0; i < 3; i++) current[k][i] += (target[k][i] - current[k][i]) * 0.05;
      }
      gl.uniform2f(U.res, canvas.width, canvas.height);
      gl.uniform1f(U.time, (now - start) * 0.001);
      gl.uniform2f(U.mouse, mouse[0], mouse[1]);
      gl.uniform3fv(U.a, current.a);
      gl.uniform3fv(U.b, current.b);
      gl.uniform3fv(U.c, current.c);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    document.body.classList.add("webgl-ready");
    raf = requestAnimationFrame(frame);
  })();
})();
