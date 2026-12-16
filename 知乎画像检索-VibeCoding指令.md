# 练后「知乎相似经历」引导 · Vibe Coding 指令

> 适用仓库：`/Users/ivy/Documents/香港城市大学/黑客马/12.15-1/qi-mai-r1/`
> 目标：用户完成任意一项训练后，在结算弹窗里先被真诚鼓励，再用**一个轻量表单**收集「年龄 / 训练项目 / 坚持时长 / 困扰场景」，自动生成一条高匹配度的知乎检索词，一键跳转知乎；用户可以把自己找到的**旧回答链接**收藏回本机，下次画像相近时再被召回。
> 不做：抓取知乎内容、伪造「已为你找到 N 条回答」、上传用户画像、给出医疗结论。

---

## 0. 先把 idea 优化对（这 5 点必须理解，否则实现会走偏）

| 原始想法 | 问题 | 优化后做法 |
|---|---|---|
| 「在知乎社区搜索……然后找到跟用户画像特别像的人的回答」 | 本项目是**纯静态站点**，知乎有登录墙/反爬/CORS，前端无法读取搜索结果，更无法判断「画像很像」 | 改成三件套：① 生成**高匹配检索词**（年龄＋项目＋时长＋场景＋「亲身经历」）；② 提供**筛选提示**教用户在知乎里挑同龄同项目的回答；③ 用户手动把看中的**回答链接收藏回本机**，形成可复用的旧回答库 |
| 「完成后弹窗鼓励，然后询问年龄」 | 每次训练都问会打扰；年龄是敏感信息 | **只问一次**：首次有效训练后展示，存本机，可在设置里修改/清除/选「不再询问」；年龄可留空，只剩「年龄段」也可 |
| 只问年龄 + 项目 | 检索词太宽，搜出来多是科普而不是个人经历 | 加两个可选字段：**坚持时长**（1个月/3个月/半年/一年/三年以上）与**困扰场景**（肩颈/腰背/久坐疲劳/护眼/其他）。默认「一年」，因为用户例子就是「一年后身体有变化吗」 |
| 「这样就可以调用知乎很多年前的回答解答你的问题」 | 别人的经历 ≠ 你的诊断；直接说「解答你的问题」有健康暗示风险 | 文案定为「**看看同龄人当时怎么写**」，并固定展示免责声明：抖个人经历不能替代医生诊断；持续疼痛请就医。不承诺任何身体变化 |
| 与现有知乎模块割裂 | `bridge/questions.mjs` 已有 5 个精选问题，`bridge/diary-ui.mjs` 已有「去知乎看相关回答」和回答草稿 | **复用而不是重造**：新问题只负责「练后入口 + 检索词 + 书签」；原有 `questions` 列表继续作为兜底推荐，`zhihuSearchUrl()` 增加可选画像参数 |

**一句话产品定义**：不是「帮用户爬知乎」，而是「把用户此刻的练习，翻译成一条能搜到真实经历的知乎问题，并把好回答留下来」。

---

## 1. 优化后的用户流程（照此实现）

```
完成训练 → 结算弹窗 #resultDialog
  ├─ 原有：庆祝动图 / 金币 / 动作卡 / 训练改变
  └─ 新增：一张「练后回响」卡片（在 #resultDetail 之后、#practiceFeedback 之前）
       ① 鼓励文案（结合本次项目与完成度）
       ② 若首次：展开表单 [年龄] [训练项目] [坚持时长] [困扰场景]
          若非首次：直接展示上次画像，可点「改一改」
       ③ 主按钮：去知乎看相似经历 ↗（新标签页）
          └─ 同时展示生成的问题句 + 2 条备选检索词（可点切换）
       ④ 次按钮：记下一条看过的回答（粘贴知乎回答链接 + 一句话why）
       ⑤ 底部固定小字免责声明
  └─ 已有： meridians.html#answers 里继续用 questions.mjs / diary-ui.mjs 写回答草稿
```

**召回逻辑**：下次训练完成，如果本机已有书签，且书签的 `project`/`scene`/`ageBand` 与当前画像匹配，在「练后回响」卡片里多显示一条「之前记下的相似经历」列表（最多 3 条），点击仍跳原链接。这样「调用多年前的回答」是真实可实现的。

---

## 2. 技术边界（硬性约束）

1. **禁止** `fetch('https://www.zhihu.com/...')`、禁止任何代理/爬虫、禁止 iframe 嵌入知乎页面。唯一的网络动作是 `window.open(zhihuSearchUrl, '_blank', 'noopener,noreferrer')`。
2. **禁止**把年龄、训练记录、画像传到任何服务器或第三方统计接口；全部写 `localStorage`。
3. **禁止**在 UI 中写「已为你找到」「匹配到 N 位用户」「身体会有变化」等无法验证的断言。
4. 所有外部链接必须 `target="_blank" rel="noopener noreferrer"`，且链接文本带 `↗` 与「将在知乎打开」的隐含提示（`aria-label` 里写明）。
5. 表单不阻塞结算弹窗：用户不填也能正常关闭弹窗继续用产品；「不再询问」是显式勾选，不是默认。

---

## 3. 现状对接表（务必接现有代码，不要另起炉灶）

| 文件 | 现状 | 本指令改动 |
|---|---|---|
| `app.js:1015-1017` | 构造 `report`（含 `noteId / demo / completed / verified / seconds / mode / officePractice / name / tightnessBefore`） | **不改**；只把 `report` 通过现有事件透出 |
| `app.js:1074` | `window.dispatchEvent(new CustomEvent('qimai-practice-result', {detail:{...report, noteStored, source}}))` | **不改**，作为唯一触发源 |
| `bridge/home.mjs:11-30` | 已监听 `qimai-practice-result`，用于 `#zhihuResult` 日记 | 追加 import 并调用 `mountZhihuAfterPractice()` |
| `index.html:225-243` | `#resultDialog > .result-body`，`#resultDetail` 在 231 行 | 在 231 行后插入 `<section id="zhihuAfterPractice">`（**不新开 modal**，避免弹窗套弹窗） |
| `index.html:24` | 一堆 `<link rel="stylesheet">` | 追加 `bridge/zhihu-bridge.css?v=zhihu-profile-1` |
| `bridge/questions.mjs` | 5 条精选知乎问题，`scene` 为 general/neck/back/afternoon | 新增模块读它做兜底推荐；**不改原文件** |
| `bridge/diary-ui.mjs:15-40` | `zhihuSearchUrl(note)` 生成泛化搜索 | 增加**可选第二参** `plan`，有 plan 时优先用画像词；保持旧调用不变 |
| `meridians.html#answers` | 已有回答草稿与复制能力 | **不改**；新书签只在日记页底部加一个折叠入口（可选，见任务 F） |

---

## 4. 数据契约（localStorage，全部可清）

```js
// key: qimai.zhihu-profile.v1
{
  v: 1,
  age: 30,                 // number | null；null 表示未提供
  project: '八段锦',        // string，用户可改，默认从 report 推断
  horizon: '一年',         // 一月 | 三月 | 半年 | 一年 | 三年以上
  scene: '肩颈',           // 肩颈 | 腰背 | 久坐疲劳 | 护眼 | 其他 | ''
  askAgain: false,         // 勾了「不再询问」则为 false，表单不再自动展开
  updatedAt: 1734...
}

// key: qimai.zhihu-bookmarks.v1
[
  {
    id: 'b_<timestamp>',
    url: 'https://www.zhihu.com/answer/xxxxx',
    title: '我练八段锦一年身体的真实变化',
    why: '作者也写过久坐肩颈，时间跨度对得上',
    project: '八段锦', scene: '肩颈', ageBand: '30s',
    createdAt: 1734...
  }
]
```

- `readProfile()` / `saveProfile()` / `readBookmarks()` / `saveBookmarks()` 都要 `try-catch`，解析失败返回默认值，**绝不因为 localStorage 坏掉而阻断训练结算**。
- 书签上限 50 条，超出时丢弃最早一条；按 `url` 去重（规范化：去掉 query/hash 后比较）。
- `ageBand(age)`：`null→''`、`<25→'25岁以下'`、`25-34→'30s'`、`35-44→'40s'`、`45-54→'50s'`、`>=55→'55岁以上'`。

---

## 5. 检索词生成算法（核心，照抄即可）

```js
export function buildSearchPlan(profile) {
  const {age, project, horizon, scene} = profile || {};
  const ageText = Number.isFinite(age) ? String(age) + '岁' : '';
  const projectText = (project || '').trim();
  const horizonText = horizon || '一年';
  const sceneText = (scene && scene !== '其他') ? scene : '';

  const parts = [ageText, projectText, horizonText, sceneText, '亲身经历'].filter(Boolean);
  const query = parts.join(' ');
  // 用户例子：30岁 + 八段锦 + 一年 + 肩颈 → "30岁 八段锦 一年 肩颈 亲身经历"
  const question = [
    ageText, projectText, horizonText + '后',
    sceneText ? sceneText + '有变化吗' : '身体有变化吗'
  ].filter(Boolean).join('');
  // → "30岁八段锦一年后肩颈有变化吗"

  const alternatives = [
    [ageText, '坚持' + projectText, horizonText, '真实体验'].filter(Boolean).join(' '),
    [projectText, horizonText, ageText, '变化'].filter(Boolean).join(' ')
  ].filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 2);

  const searchUrl = q => 'https://www.zhihu.com/search?type=content&q=' + encodeURIComponent(q);
  return {query, question, alternatives, url: searchUrl(query), urls: alternatives.map(searchUrl)};
}
```

**项目推断** `projectFromReport(report)`（只在用户首次未手填时用，允许覆盖）：
- `report.officePractice === 'shoulder'` → `肩颈放松`；`eyes` → `护眼放松`；`waist` → `腰背放松`；`legs` → `腿部放松`
- `report.name` 或 `report.mode` 含「易筋经/站姿」→ `易筋经`；含「坐姿/一椅」→ `坐姿练习`；否则空串
- 表单输入框 placeholder 固定写 `八段锦 / 易筋经 / 坐姿练习`，**不要替用户瞎填「八段锦」**（项目里原本没有八段锦课程）。

**场景推断**：优先 `report.officePractice`，其次从 `report.completed` 的动作名正则 `/肩|颈/→肩颈`、`/腰|背|脊/→腰背`、`/眼/→护眼`，都没有就「久坐疲劳」。

---

## 6. 任务分解

### 任务 A｜新建 `bridge/zhihu-bridge.mjs`
1. 实现第 4 节的 4 个读写函数、第 5 节的 `buildSearchPlan()` / `projectFromReport()` / `sceneFromReport()`。
2. 导出 `mountZhihuAfterPractice()`：监听 `qimai-practice-result`，只在 `!detail.demo && detail.completed?.length` 时渲染；`detail.demo` 不展示、不写画像。
3. 渲染到 `#zhihuAfterPractice`，结构见第 7 节；用 `document.createElement` 或静态模板 + `textContent`，**项目名/标题一律用 `textContent`，不要用 `innerHTML` 拼用户输入**。
4. 表单展开规则：仅当 `profile.askAgain !== false` 时自动展开；用户提交表单或勾选「不再询问」后写入 `askAgain: false`，之后只展示一行画像摘要 + 「改一改」按钮，不再自动展开。
5. 主按钮点击才 `window.open(...)`；备选词点击只切换主链接，不重复开标签。
6. 书签表单：`url` 用 `new URL()` 校验，只接受 `www.zhihu.com` / `zhihu.com` 域且路径含 `/answer/` 或 `/question/`；不合法时行内报错，不弹 alert。
7. 书签召回：按 `project` 相同或 `scene` 相同且 `ageBand` 相同排序，取前 3 条。

### 任务 B｜`index.html`
1. 在 `#resultDetail` 后插入：
```html
<section id="zhihuAfterPractice" class="zap" hidden aria-label="练后知乎相似经历"></section>
```
2. 在 `index.html:24` 的样式行追加：
```html
<link rel="stylesheet" href="bridge/zhihu-bridge.css?v=zhihu-profile-1">
```
3. **不改**脚本加载顺序；新模块由 `bridge/home.mjs` 动态 import 即可（`bridge/home.mjs` 已是 `type="module"`）。
4. 版本参数统一 `zhihu-profile-1`，避免缓存导致旧 UI。

### 任务 C｜`bridge/home.mjs`
在第 11 行已有的 `qimai-practice-result` 监听之前加：
```js
import {mountZhihuAfterPractice} from './zhihu-bridge.mjs?v=zhihu-profile-1';
mountZhihuAfterPractice();
```
与现有 `#zhihuResult` 逻辑互不影响；两个监听都读同一个事件 detail。

### 任务 D｜新建 `bridge/zhihu-bridge.css`
- 仅使用已有语义色变量（`--text-*`、`--surface-*` 等，参考 `bridge/diary.css` / `atlas/vitality-popover.css`），**不硬编码主题色**。
- 卡片：圆角 14px、1px 描边、内边距 16px、与 `.result-body` 间距 12px；窄屏（≤720px）单列。
- 表单：年龄 `input type="number" min="16" max="100" inputmode="numeric"`；项目 `input type="text" maxlength="24"`；时长与场景用 `<select>`。
- 主按钮 `.zap-primary`，次按钮 `.zap-secondary`；检索词用 `<code>` 风格等宽呈现，`word-break: break-all`。
- 免责声明 `.zap-disclaimer`：小字号、`--text-muted`、固定显示。
- `prefers-reduced-motion: reduce` 时关闭展开动画；聚焦态 `outline` 符合无障碍要求。

### 任务 E｜`bridge/diary-ui.mjs`（最小改动）
把 `export function zhihuSearchUrl(note)` 改为 `export function zhihuSearchUrl(note, plan)`：
```js
if (plan?.query) return 'https://www.zhihu.com/search?type=content&q=' + encodeURIComponent(plan.query);
```
放在现有函数最前面，旧调用零影响。日记页若有 profile，可从 `qimai.zhihu-profile.v1` 读入并传入；读不到就走原逻辑。

### 任务 F（可选二期）｜`meridians.html#answers` 加书签入口
在 `bridge/diary-ui.mjs` 的 `.qd-answer` 区域加一个 `<details>`「我记下的相似回答」，复用任务 A 的 `readBookmarks()`；只在有书签时显示。不新增页面。

### 任务 G｜设置里清除画像
在设置弹窗（既有 `#settingsDialog`）加一行小按钮「清除知乎检索画像与书签」，点击二次确认后删除两个 localStorage key 并刷新卡片。若改动成本高，可先只做在 `zhihuAfterPractice` 卡片内的「清除本机画像」链接。

---

## 7. 文案规范（中英按 `document.documentElement.lang` 切换，默认中文）

**鼓励文案**（根据 `detail` 选择，不要每次都一样）：
- 有 `officePractice`：`刚才那 {n} 分钟，你真的把肩膀从键盘上解放出来了。`
- `verified === true`：`{project} 做完，而且动作要点都观察通过了 —— 这份认真值得记一笔。`
- 提前收势：`练到这里就停下，也是照顾自己的一种方式。`
- 通用：`又完成了一次{project}，身体会记得今天这段耐心。`

**表单标题**：`想找找和你情况像的人怎么写吗？`
**字段标签**：`你的年龄（可不填）` / `刚才练的是` / `想看看坚持多久的变化` / `最想改善的是`
**按钮**：`去知乎看相似经历 ↗` / `换一个搜索词` / `记下一条看过的回答` / `不再询问，只用默认词`
**检索词展示**：`为你生成的问题：{question}` + `搜索词：{query}`
**筛选提示**（固定展示，3 条）：
> 在知乎结果里优先点「回答」；看作者是否写了年龄、职业和坚持时间；同一问题下多翻几页，旧回答常常比新回答更有时间跨度。

**免责声明（必须显示）**：
> 知乎回答是他人的个人经历，不能替代医生诊断或治疗建议。如有持续疼痛或不适，请及时就医。

**书签说明**：`只把链接和你的备注存在本机，不会自动读取知乎内容。`

---

## 8. 边界情况与自测用例

| 场景 | 期望 |
|---|---|
| demo 演示结束 | 不显示「练后回响」，不写任何画像 |
| 提前收势（completed 不满） | 仍显示鼓励，可正常收集画像；鼓励文案用「提前收势」版本 |
| 首次完成训练 | 表单展开；提交后主按钮可用；不填年龄也能生成检索词（词里无年龄） |
| 第二次完成训练 | 不再自动展开表单，显示上次画像摘要 + 「改一改」 |
| 勾选「不再询问」 | 后续只展示固定默认词与鼓励，不出现表单 |
| 年龄输入 15 或 150 | 输入框 min/max 拦截；`readProfile` 再校验一次，越界按 null |
| 用户输入含 `<script>` 的项目名 | 全部 `textContent` 渲染；URL 只经 `encodeURIComponent`，无注入 |
| 粘贴 `https://evil.com/answer/1` | 行内错误「请粘贴知乎回答或问题链接」，不保存 |
| localStorage 被禁用 | 所有读写静默降级为内存对象，训练结算流程不报错 |
| 旧版 `zhihuSearchUrl(note)` 调用 | 行为完全不变（第二参 undefined 时走原逻辑） |
| 离线状态 | 生成检索词正常；点击链接由浏览器提示无网络，页面本身不报错 |

---

## 9. 验收清单（逐条打勾再交付）

- [ ] 完成一次训练，结算弹窗里出现鼓励卡，**没有**嵌套 modal。
- [ ] 表单首次出现、第二次不出现、勾选后永久不出现。
- [ ] 输入 `30 / 八段锦 / 一年 / 肩颈`，生成问题句 `30岁八段锦一年后肩颈有变化吗`，主链接指向 `zhihu.com/search?type=content&q=...` 且编码正确。
- [ ] 两个备选词可切换，切换后主按钮打开的链接随之改变。
- [ ] 新标签页打开，`rel="noopener noreferrer"` 存在。
- [ ] 合法知乎回答链接可收藏；非法域名被拒；重复链接不产生两条。
- [ ] 下次画像匹配时，收藏的回答出现在卡片里。
- [ ] 全仓搜索确认：没有 `fetch` 知乎、没有 iframe 知乎、没有上传画像的代码。
- [ ] 免责声明在卡片中可见。
- [ ] `node --check` / 浏览器控制台无报错；`meridians.html#answers` 原有功能不回归。

---

## 10. 一句话交付标准

**用户练完一次，能立刻得到一句真诚鼓励，并把「我这个年龄、练这个项目、想看一年变化」变成一条可直接搜索的知乎问题；他找到的好回答可以留在本机，下次再练时被重新翻出来。**
