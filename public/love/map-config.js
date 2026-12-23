/*
 * 情侣空间 · 地图相册配置
 * ------------------------------------------------------------
 * 1. 到高德开放平台（https://console.amap.com/）创建应用并添加 Key：
 *    服务平台选择「Web端(JS API)」，如需逆地理编码与地点搜索，同时勾选「Web服务」。
 * 2. 把下面 amapKey 的占位文字替换成申请到的 Key，保存后等 Actions 自动部署。
 * 3. 建议在高德控制台为该 Key 配置 Referer 白名单：wangdingen.github.io
 */
window.LOVE_MAP_CONFIG = {
  amapKey: '请到高德开放平台自行申请 Key 并替换此占位符',
  securityJsCode: '',
  defaultCenter: [104.1979, 35.8617],
  defaultZoom: 4,
};
