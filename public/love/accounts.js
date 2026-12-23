/*
 * 情侣空间 · 账号与入口配置文件
 * ------------------------------------------------------------
 * 修改账号或密码：直接改下面 accounts 数组并保存，等 Actions 自动部署后生效。
 *
 *   - 一个账号一个密码：{ username: '名字', password: '密码' }
 *   - 一个账号多个密码：{ username: '名字', passwords: ['密码1', '密码2'] }
 *
 * albumUrl 是登录成功后打开的情侣空间地址；
 * 默认 'love/index.html' 就是本站的情侣空间首页。
 */
window.LOVE_SPACE_CONFIG = {
  albumUrl: 'love/index.html',
  accounts: [
    { username: 'Coloflies', passwords: ['0814', '1226'] },
    { username: 'coloflies', passwords: ['0814', '1226'] },
    { username: 'Dean', passwords: ['0814', '1226'] },
    { username: 'dean', passwords: ['0814', '1226'] },
  ],
};
