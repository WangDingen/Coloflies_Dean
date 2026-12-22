/**
 * 站点内容配置 —— 替换这里即可更新整站文案，无需改动页面代码。
 * 目前为示例内容，标注「示例」的条目建议替换为你的真实信息。
 */
window.SITE_CONFIG = {
  // 基本信息
  name: "小窝 · Glass Den",
  shortName: "Glass Den",
  tagline: "GLASS DEN",
  description: "一个用来收集灵感、设备与日常碎片的小地方。",
  heroTitle: "欢迎来到小窝",
  heroSubtitle: "记录想法、设备与正在折腾的一切，慢慢把这个角落长成自己的样子。",
  avatar: "https://avatars.githubusercontent.com/u/85298438?v=4",

  // 关于页
  profile: {
    name: "WangDingen",
    role: "示例身份 · 热爱折腾的开发者",
    bio: "这里是我的个人主页示例版。页面采用液态玻璃质感与动态流体背景，所有内容都集中在 config.js 中，之后把示例文案换成自己的真实信息就好。",
    location: "示例地点 · 地球",
    tags: ["抽象", "折腾", "代码", "咖啡", "夜猫子"],
    email: "hello@example.com", // 示例邮箱，替换为你的真实邮箱
    github: "WangDingen",      // 关于页 GitHub 实时数据绑定此账号
  },

  // 首页「收藏与推荐」（wide: true 为宽卡，形成宽窄交替的编辑式错位布局）
  collection: [
    {
      title: "Apple 人机界面指南",
      desc: "液态玻璃与材质层次的设计灵感来源，做这页时反复翻的参考。",
      url: "https://developer.apple.com/design/human-interface-guidelines/",
      tag: "设计规范",
      icon: "✦",
      wide: true,
    },
    {
      title: "MDN Web Docs",
      desc: "backdrop-filter、CSS 变量与 WebGL 的查询入口。",
      url: "https://developer.mozilla.org/",
      tag: "文档",
      icon: "◈",
    },
    {
      title: "GitHub",
      desc: "代码、开源项目与本文仓库都在这里。",
      url: "https://github.com/WangDingen",
      tag: "代码",
      icon: "⌘",
    },
    {
      title: "CSS 玻璃拟态实验",
      desc: "搜集完成度高的网页，用来拆布局和交互细节。",
      url: "https://css.glass/",
      tag: "灵感",
      icon: "◌",
      wide: true,
    },
    {
      title: "示例推荐入口",
      desc: "把这里换成你常用的工具、网站或博客，卡片会自动排布。",
      url: "#/about",
      tag: "示例",
      icon: "✧",
    },
  ],

  // 设备页（category: laptop | phone | tablet | other）
  devices: [
    {
      name: "示例笔记本",
      category: "laptop",
      categoryLabel: "笔记本",
      spec: "示例配置 · 16GB / 512GB · 120Hz",
      note: "日常写代码与折腾页面的主力机，替换成你的真实机型与官网链接。",
      url: "https://www.apple.com.cn/macbook-pro/",
      urlLabel: "官网入口",
    },
    {
      name: "示例手机",
      category: "phone",
      categoryLabel: "手机",
      spec: "示例配置 · 6.3 英寸 · 120Hz",
      note: "小屏手感旗舰，随手记录想法与拍照。",
      url: "https://www.apple.com.cn/iphone/",
      urlLabel: "官网入口",
    },
    {
      name: "示例平板",
      category: "tablet",
      categoryLabel: "平板",
      spec: "示例配置 · 11 英寸",
      note: "看文档、读文章与随手画草图。",
      url: "https://www.apple.com.cn/ipad/",
      urlLabel: "官网入口",
    },
    {
      name: "示例耳机",
      category: "other",
      categoryLabel: "其他",
      spec: "示例配件 · 降噪",
      note: "通勤与专注时的固定搭子。",
      url: "https://www.apple.com.cn/airpods/",
      urlLabel: "官网入口",
    },
  ],

  // 文章页（正文段落用数组表示，支持简单排版）
  articles: [
    {
      id: "hello-glass-den",
      title: "用液态玻璃搭一个小窝",
      date: "2026-12-22",
      category: "建站",
      summary: "从动态流体背景、折射高光到玻璃导航胶囊，记录这版个人主页的实现思路。",
      tags: ["设计", "CSS", "WebGL"],
      body: [
        "一直想做一个属于自己的角落，不追求信息密度，只希望打开时有一种柔和、干净的呼吸感。参考了液态玻璃的视觉语言后，决定把「光穿过玻璃」的感觉做成整站的主线。",
        "背景是一层实时流动的低频色场，颜色随深浅色主题平滑过渡；卡片与导航胶囊使用半透明渐变、饱和增强与内高光叠加，让边缘看起来像被光轻轻擦过。",
        "内容全部集中在 config.js 里，想换名字、简介、设备或文章，改一个文件就够了。这个示例站点只是起点，接下来会慢慢把它长成真正属于自己的样子。",
      ],
    },
    {
      id: "glass-materials-notes",
      title: "玻璃材质笔记：高光、边界与克制",
      date: "2026-12-18",
      category: "笔记",
      summary: "为什么玻璃拟态容易发灰发闷？从边框、内阴影和背景饱和度三个角度拆解。",
      tags: ["CSS", "视觉"],
      body: [
        "玻璃感的关键不在于 blur 数值有多大，而在于光线信息是否完整：一层极细的亮边、一道来自上方的内高光，以及背景经过饱和增强后的色相流动。",
        "如果只把背景模糊加透明，卡片很容易显得灰蒙蒙。适当提高 backdrop-filter 的 saturate，并给渐变加一点冷暖色差，通透感会立刻回来。",
        "最后是克制：同一屏里玻璃层不宜叠太多，导航、主卡与弹层分清层级，视觉才不会吵。",
      ],
    },
    {
      id: "weekend-tinkering",
      title: "周末折腾清单",
      date: "2026-12-10",
      category: "日常",
      summary: "整理了这个月随手做的小东西、读到的好文章和几段没写完的想法。",
      tags: ["日常", "收藏"],
      body: [
        "把散落在备忘录里的碎片收拢一下：重排了桌面图标、给旧项目补了 README、试着把一段 WebGL 着色器改成了更慢的呼吸节奏。",
        "比较满意的是把个人主页的数据层抽了出来，以后换内容不用再碰样式和结构，维护成本一下子降了下来。",
        "剩下的留到下个周末吧，慢慢来反而更有意思。",
      ],
    },
  ],

  // 更新日志（小册子翻页，最新的放第一页）
  changelog: [
    {
      version: "v1.2",
      date: "2026-12-22",
      title: "液态玻璃视觉与主要板块上线",
      items: [
        "实现 WebGL 动态流体背景与深浅色平滑过渡",
        "统一玻璃导航胶囊、卡片高光与折射边缘",
        "首页、关于、设备、文章与更新日志五个板块可用",
        "关于页接入 GitHub 实时数据（概览、语言占比与仓库动态）",
      ],
    },
    {
      version: "v1.1",
      date: "2026-12-18",
      title: "内容结构与响应式适配",
      items: [
        "首页收藏与推荐改为宽窄交替的编辑式错位布局",
        "补充移动端底部悬浮导航与安全区适配",
        "文章支持独立详情链接与返回列表",
      ],
    },
    {
      version: "v1.0",
      date: "2026-12-10",
      title: "小窝建立",
      items: [
        "确定粉樱浅色与夜蓝紫深色的配色体系",
        "搭起静态站点骨架并部署到 GitHub Pages",
        "写下第一篇建站记录",
      ],
    },
  ],
};
