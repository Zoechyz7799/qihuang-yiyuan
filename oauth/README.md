# 知乎黑客松 OAuth（气脉陪练）

静态站（GitHub Pages）+ 最小 Cloudflare Worker：Token 交换与会话只在服务端。

**跨站会话：** Safari / Incognito 会拦 `github.io` → `workers.dev` 的第三方 Cookie。回调成功后 Worker 除设置 `HttpOnly` Cookie 外，还会把签名会话令牌放进跳转 hash：`#zhihu_token=…`。前端写入 `localStorage`，之后用 `Authorization: Bearer` 调 `/auth/me`（不依赖第三方 Cookie）。

前端交互是**硬门槛**：进入首页先灰屏遮罩，必须完成「知乎登录」后才能操作产品。本地进度昵称「山间练习者」**不会**被知乎昵称改写；登录后仅在顶栏额外显示知乎昵称与「退出知乎」。

## Zoe 在赛事页需要做的事

1. 打开 [黑客松项目页](https://www.zhihu.com/hackathon?activity_code=zhihu_hackathon_2026_p3) → 你的项目 → **Edit Project**。
2. App ID **1035** 已写入仓库公开配置；**App Key** 只通过 `wrangler secret put` 录入（不要 commit / 不要贴进 PR）。
3. 登记 **知乎登录回调地址**（必须 HTTPS，且与部署后的值逐字一致）：

线上已部署（Zoe）：

```text
https://qihuang-yiyuan-oauth.zoechyz7799.workers.dev/auth/callback
```

Worker 源：`https://qihuang-yiyuan-oauth.zoechyz7799.workers.dev`（前端 `apiBase` 已指向此处）。

4. 重新部署步骤见 **[DEPLOY.md](./DEPLOY.md)**。

## 环境变量

| 变量 | 用途 |
|---|---|
| `ZHIHU_OAUTH_APP_ID` | 公开 App ID（可放 Worker vars） |
| `ZHIHU_OAUTH_APP_KEY` | 密钥，仅 Secret / `.dev.vars` |
| `ZHIHU_OAUTH_REDIRECT_URI` | 与赛事页登记完全一致的回调 URL |
| `SITE_ORIGIN` | 静态站来源，如 `https://zoechyz7799.github.io` |
| `ALLOWED_ORIGINS` | 允许带 Cookie 调 `/auth/me` 的 Origin 列表 |
| `ZHIHU_OAUTH_MOCK` | `1` 强制 Mock（无密钥时也可自动 Mock） |

模板：复制 `.dev.vars.example` → `.dev.vars`。

## 本地 Mock

```bash
# 终端 1 — OAuth（默认 Mock）
node oauth/local-server.mjs

# 终端 2 — 静态站
python3 -m http.server 4719 --bind 127.0.0.1
```

打开 `http://127.0.0.1:4719/`：灰屏门槛 →「体验 Mock 登录」或「知乎登录」（Mock 模式下两者都会建会话）。

本地时 `zhihu-auth-config.js` 的 `apiBase` 可留空（会自动指向 `http://127.0.0.1:8787`）。

## 部署 Cloudflare Worker

本 Cloud Agent 环境 **未登录** 你的 Cloudflare 账号，不能代你 `wrangler deploy`。请在本机按 **[DEPLOY.md](./DEPLOY.md)** 执行：

```bash
cd oauth
npx wrangler login
npx wrangler deploy
# 用打印出的 workers.dev 子域改 wrangler.toml 的 ZHIHU_OAUTH_REDIRECT_URI 后再 deploy 一次
npx wrangler secret put ZHIHU_OAUTH_APP_KEY   # 交互粘贴 App Key，勿写进文件/PR
```

然后：

1. Edit Project 登记 `https://qihuang-yiyuan-oauth.<subdomain>.workers.dev/auth/callback`
2. `zhihu-auth-config.js` 设置 `appId: '1035'`（已有）与 `apiBase` 为 Worker 源
3. 合并/发布 Pages 后做真登录联调

基础登录 **不需要** Access Secret。

## API 一览

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/auth/login?return_to=` | 跳转知乎授权；`mock=1` 可走 Mock |
| GET | `/auth/callback` | 知乎回调；换 Token、拉 `/user`、写会话 Cookie |
| GET | `/auth/me` | 当前会话用户（需 credentials） |
| POST | `/auth/logout` | 清会话 |
| GET | `/auth/status` | 是否 Mock / 是否已配置 |

会话 Cookie 名：`qh_session`（`HttpOnly`；跨站时 `SameSite=None; Secure`）。OAuth Token **不**下发到前端。

## 安全注意

- App Key / access_token 只出现在 Worker 内存或 KV，不进 HTML、日志完整值、Agent 输出。
- 知乎回调历史上可能不回传 `state`；本实现仍用 pending Cookie 绑定「从本站发起的登录」。
- 正式人气统计需要真实 OAuth；Mock 仅用于开发演示。
