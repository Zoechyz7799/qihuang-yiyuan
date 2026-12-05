# qihuang-yiyuan · 气脉陪练

气脉陪练 · 刘看山陪你做工间小练习，记录动作与练后感受。

Live: [https://zoechyz7799.github.io/qihuang-yiyuan/](https://zoechyz7799.github.io/qihuang-yiyuan/)

## 知乎登录（黑客松 OAuth）

进入站点会先出现灰屏登录门槛（霸王条款式），需完成知乎 OAuth 后才能使用。本地进度昵称仍为「山间练习者」，不会被知乎昵称替换；登录后顶栏另显示知乎昵称与退出。

接入说明、回调地址登记、Secret 配置与 Mock 路径见 [`oauth/README.md`](oauth/README.md)。

前端配置：`zhihu-auth-config.js`（只填 Worker 的 `apiBase`，不要放 App Key）。
