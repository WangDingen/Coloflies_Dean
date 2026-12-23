/*
 * 情侣空间 · 账号与入口配置文件
 * ------------------------------------------------------------
 * 想修改密码 / 新增账号，直接改下面的 accounts 数组保存即可，例如：
 *
 *   accounts: [
 *    
 *     { username: 'coloflies', password: ['0814','1226'] },
       { username: 'Coloflies', password: ['0814','1226'] },
 *     { username: 'dean', password: ['0814','1226'] },
       { username: 'Dean', password: ['0814','1226'] },
 *   ],
 *
 * albumUrl 是登录成功后跳转的情侣空间地址：
 *   - 默认 'love/index.html' 表示打开本站的情侣空间相册；
 *   - 也可以改成其它完整网址，例如 'https://example.com/love/'。
 *
 * 注意：这是纯静态站点，账号密码只用于前端校验，请不要放重要的私人密码。
 */
window.LOVE_SPACE_CONFIG = {
  albumUrl: 'love/index.html',
  accounts: [
     { username: 'coloflies', password: ['0814','1226'] },
       { username: 'Coloflies', password: ['0814','1226'] },
 *     { username: 'dean', password: ['0814','1226'] },
       { username: 'Dean', password: ['0814','1226'] },
  ],
};
