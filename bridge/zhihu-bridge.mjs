// 练后「知乎相似经历」引导。纯本机：不抓取知乎、不上传画像。
// 唯一网络动作是用户点击后在知乎新标签页打开搜索。
const PROFILE_KEY = 'qimai.zhihu-profile.v1';
const BOOKMARK_KEY = 'qimai.zhihu-bookmarks.v1';
const MAX_BOOKMARKS = 50;
const HORIZONS = ['一个月', '三个月', '半年', '一年', '三年以上'];
const SCENES = ['肩颈', '腰背', '久坐疲劳', '护眼', '其他', ''];

const memory = {profile: null, bookmarks: null};

function tx(zh, en) {
  if (typeof document === 'undefined') return zh;
  return String(document.documentElement.lang || '').toLowerCase().startsWith('en') ? en : zh;
}

function safeGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function safeSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}

function safeRemove(key) {
  try { localStorage.removeItem(key); } catch { /* 无存储时静默 */ }
}

export function ageBand(age) {
  if (!Number.isFinite(age)) return '';
  if (age < 25) return '25岁以下';
  if (age < 35) return '30s';
  if (age < 45) return '40s';
  if (age < 55) return '50s';
  return '55岁以上';
}

function cleanAge(value) {
  const age = Number(value);
  return Number.isFinite(age) && age >= 16 && age <= 100 ? Math.floor(age) : null;
}

function normalizeProfile(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    v: 1,
    age: cleanAge(source.age),
    project: String(source.project || '').trim().slice(0, 24),
    horizon: HORIZONS.includes(source.horizon) ? source.horizon : '一年',
    scene: SCENES.includes(source.scene) ? source.scene : '',
    askAgain: source.askAgain !== false,
    updatedAt: Number(source.updatedAt) || 0
  };
}

export function readProfile() {
  const raw = safeGet(PROFILE_KEY);
  if (raw) {
    try { return normalizeProfile(JSON.parse(raw)); } catch { /* 坏数据按空处理 */ }
  }
  return memory.profile ? {...memory.profile} : normalizeProfile(null);
}

export function saveProfile(profile) {
  const next = normalizeProfile(profile);
  next.updatedAt = Date.now();
  memory.profile = {...next};
  safeSet(PROFILE_KEY, JSON.stringify(next));
  return next;
}

function urlKey(url) {
  try {
    const parsed = new URL(url);
    return parsed.origin + parsed.pathname.replace(/\/$/, '');
  } catch { return String(url || ''); }
}

function normalizeBookmark(raw) {
  if (!raw || typeof raw !== 'object') return null;
  try {
    const parsed = new URL(String(raw.url || ''));
    const host = parsed.hostname.toLowerCase();
    if (host !== 'zhihu.com' && host !== 'www.zhihu.com') return null;
    if (!/^\/(answer|question)\//.test(parsed.pathname)) return null;
    return {
      id: String(raw.id || ('b_' + Date.now())),
      url: parsed.href,
      title: String(raw.title || '知乎回答').trim().slice(0, 80),
      why: String(raw.why || '').trim().slice(0, 120),
      project: String(raw.project || '').slice(0, 24),
      scene: SCENES.includes(raw.scene) ? raw.scene : '',
      ageBand: String(raw.ageBand || '').slice(0, 16),
      createdAt: Number(raw.createdAt) || Date.now()
    };
  } catch { return null; }
}

export function readBookmarks() {
  const raw = safeGet(BOOKMARK_KEY);
  let list = null;
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed.map(normalizeBookmark).filter(Boolean);
    } catch { /* 坏数据按空处理 */ }
  }
  if (!list) list = Array.isArray(memory.bookmarks) ? memory.bookmarks.map(normalizeBookmark).filter(Boolean) : [];
  return list.slice(0, MAX_BOOKMARKS);
}

export function saveBookmarks(list) {
  const seen = new Set();
  const next = [];
  for (const item of Array.isArray(list) ? list : []) {
    const clean = normalizeBookmark(item);
    if (!clean) continue;
    const key = urlKey(clean.url);
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(clean);
    if (next.length >= MAX_BOOKMARKS) break;
  }
  memory.bookmarks = next.map(item => ({...item}));
  safeSet(BOOKMARK_KEY, JSON.stringify(next));
  return next;
}

export function projectFromReport(report) {
  const office = report?.officePractice;
  if (office === 'shoulder') return '肩颈放松';
  if (office === 'eyes') return '护眼放松';
  if (office === 'waist') return '腰背放松';
  if (office === 'legs') return '腿部放松';
  const name = String(report?.name || '') + ' ' + String(report?.mode || '');
  if (/易筋经|站姿|standing/.test(name)) return '易筋经';
  if (/坐姿|一椅|seated/.test(name)) return '坐姿练习';
  return '';
}

export function sceneFromReport(report) {
  if (report?.officePractice === 'shoulder') return '肩颈';
  if (report?.officePractice === 'waist') return '腰背';
  if (report?.officePractice === 'eyes') return '护眼';
  const names = (Array.isArray(report?.completed) ? report.completed : [])
    .map(item => String(item?.name || item?.id || '')).join(' ');
  if (/肩|颈/.test(names)) return '肩颈';
  if (/腰|背|脊/.test(names)) return '腰背';
  if (/眼/.test(names)) return '护眼';
  return '久坐疲劳';
}

export function buildSearchPlan(profile) {
  const source = profile || {};
  const ageText = cleanAge(source.age) ? String(cleanAge(source.age)) + '岁' : '';
  const projectText = String(source.project || '').trim();
  const horizonText = String(source.horizon || '').trim() || '一年';
  const sceneText = source.scene && source.scene !== '其他' ? String(source.scene) : '';

  const parts = [ageText, projectText, horizonText, sceneText, '亲身经历'].filter(Boolean);
  const query = parts.join(' ');
  const question = [
    ageText, projectText, horizonText + '后',
    sceneText ? sceneText + '有变化吗' : '身体有变化吗'
  ].filter(Boolean).join('');

  const alternatives = [
    [ageText, '坚持' + projectText, horizonText, '真实体验'].filter(Boolean).join(' '),
    [projectText, horizonText, ageText, '变化'].filter(Boolean).join(' ')
  ].filter((value, index, all) => value && all.indexOf(value) === index).slice(0, 2);

  const searchUrl = term => 'https://www.zhihu.com/search?type=content&q=' + encodeURIComponent(term);
  return {
    query,
    question: question || tx('坚持练习后身体有变化吗', 'Does practice change anything over time'),
    alternatives,
    url: searchUrl(query || '练习 亲身经历'),
    urls: alternatives.map(searchUrl)
  };
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function encouragement(report) {
  const seconds = Math.max(0, Math.floor(Number(report?.seconds) || 0));
  const minutes = Math.round(seconds / 60);
  if (report?.officePractice) {
    return tx(
      '刚才那' + (minutes ? ' ' + minutes + ' 分钟' : '段练习') + '，你真的把身体从工位上解放出来了。',
      minutes ? 'Those ' + minutes + ' minutes were a real break from your desk.' : 'That was a real break from your desk.'
    );
  }
  if (report?.verified === true) {
    return tx('做完一整套，动作要点还都观察通过了 —— 这份认真值得记一笔。', 'You finished the set and passed every observation. That focus counts.');
  }
  if (report?.completed?.length <= 2 && report?.verified === false) {
    return tx('练到这里就停下，也是照顾自己的一种方式。', 'Stopping here is also a way of looking after yourself.');
  }
  return tx('又完成了一次练习，身体会记得今天这段耐心。', 'Another practice done. Your body will remember today’s patience.');
}

function recallBookmarks(profile) {
  const band = ageBand(profile.age);
  return readBookmarks()
    .map(item => {
      let score = 0;
      if (profile.project && item.project === profile.project) score += 2;
      if (profile.scene && item.scene === profile.scene) score += 2;
      if (band && item.ageBand === band) score += 1;
      return {item, score};
    })
    .filter(entry => entry.score >= 2)
    .sort((a, b) => b.score - a.score || b.item.createdAt - a.item.createdAt)
    .slice(0, 3)
    .map(entry => entry.item);
}

function linkTo(url, label, className, ariaLabel) {
  const link = el('a', className, label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  if (ariaLabel) link.setAttribute('aria-label', ariaLabel);
  return link;
}

export function mountZhihuAfterPractice() {
  const host = document.getElementById('zhihuAfterPractice');
  if (!host) return;
  window.addEventListener('qimai-practice-result', event => {
    const report = event && event.detail ? event.detail : {};
    if (report.demo === true) return;
    if (!Array.isArray(report.completed) || !report.completed.length) return;
    renderCard(host, report);
  });
}

function renderCard(host, report) {
  const saved = readProfile();
  let profile = saved.age || saved.project ? saved : {
    ...saved,
    project: projectFromReport(report),
    scene: sceneFromReport(report)
  };
  let plan = buildSearchPlan(profile);
  let editing = profile.askAgain !== false;
  let activeAlt = -1;
  let bookmarksOpen = false;

  const field = (labelText, control) => {
    const wrap = el('label', 'zap-field');
    wrap.append(el('span', null, labelText), control);
    return wrap;
  };

  function currentUrl() {
    return activeAlt < 0 ? plan.url : plan.urls[activeAlt] || plan.url;
  }

  function currentQuery() {
    return activeAlt < 0 ? plan.query : plan.alternatives[activeAlt] || plan.query;
  }

  function renderForm(body) {
    const age = el('input');
    age.type = 'number';
    age.min = '16';
    age.max = '100';
    age.inputMode = 'numeric';
    age.value = profile.age == null ? '' : String(profile.age);

    const project = el('input');
    project.type = 'text';
    project.maxLength = 24;
    project.placeholder = tx('八段锦 / 易筋经 / 坐姿练习', 'Baduanjin / Yijinjing / seated practice');
    project.value = profile.project;

    const horizon = el('select');
    for (const option of HORIZONS) {
      const node = el('option', null, option);
      node.value = option;
      node.selected = profile.horizon === option;
      horizon.append(node);
    }

    const scene = el('select');
    for (const option of SCENES) {
      const node = el('option', null, option || tx('暂不填写', 'Not sure'));
      node.value = option;
      node.selected = profile.scene === option;
      scene.append(node);
    }

    const noAsk = el('input');
    noAsk.type = 'checkbox';
    const noAskLabel = el('label', 'zap-check');
    noAskLabel.append(noAsk, el('span', null, tx('不再询问，只用默认词', 'Stop asking, use these terms')));

    const submit = el('button', 'zap-primary zap-small', tx('保存画像并生成检索词', 'Save and build search terms'));
    submit.type = 'button';
    submit.addEventListener('click', () => {
      const next = saveProfile({
        age: age.value === '' ? null : cleanAge(age.value),
        project: project.value,
        horizon: horizon.value,
        scene: scene.value,
        askAgain: !noAsk.checked
      });
      profile = next;
      plan = buildSearchPlan(profile);
      editing = false;
      activeAlt = -1;
      render();
    });

    const form = el('div', 'zap-form');
    form.append(
      field(tx('你的年龄（可不填）', 'Your age (optional)'), age),
      field(tx('刚才练的是', 'What you just practiced'), project),
      field(tx('想看看坚持多久的变化', 'How long you want to compare'), horizon),
      field(tx('最想改善的是', 'What you care about most'), scene),
      noAskLabel,
      submit
    );
    body.append(el('p', 'zap-form-title', tx('想找找和你情况像的人怎么写吗？', 'Find people with a similar story?')), form);
  }

  function renderSummary(body) {
    const parts = [];
    if (profile.age != null) parts.push(String(profile.age) + tx('岁', ' y/o'));
    if (profile.project) parts.push(profile.project);
    if (profile.horizon) parts.push(profile.horizon);
    if (profile.scene) parts.push(profile.scene);
    const row = el('p', 'zap-summary', parts.length ? parts.join(' · ') : tx('当前使用默认检索词', 'Using default terms'));
    const edit = el('button', 'zap-link-button', tx('改一改', 'Edit'));
    edit.type = 'button';
    edit.addEventListener('click', () => { editing = true; render(); });
    row.append(edit);
    body.append(row);
  }

  function renderSearch(body) {
    const block = el('div', 'zap-search');
    block.append(el('p', 'zap-question-label', tx('为你生成的问题：', 'A question for you:')));
    block.append(el('p', 'zap-question', plan.question));
    const queryLine = el('p', 'zap-query-line');
    queryLine.append(el('span', null, tx('搜索词：', 'Search terms:')), el('code', 'zap-query', currentQuery()));
    block.append(queryLine);

    if (plan.alternatives.length) {
      const alts = el('div', 'zap-alts');
      alts.append(el('span', 'zap-alts-label', tx('换一个搜索词：', 'Other terms:')));
      plan.alternatives.forEach((term, index) => {
        const button = el('button', 'zap-alt' + (activeAlt === index ? ' is-active' : ''), term);
        button.type = 'button';
        button.setAttribute('aria-pressed', activeAlt === index ? 'true' : 'false');
        button.addEventListener('click', () => { activeAlt = activeAlt === index ? -1 : index; render(); });
        alts.append(button);
      });
      block.append(alts);
    }

    const primary = linkTo(
      currentUrl(),
      tx('去知乎看相似经历 ↗', 'Find similar stories on Zhihu ↗'),
      'zap-primary',
      tx('将在知乎新标签页打开搜索结果', 'Opens Zhihu search results in a new tab')
    );
    block.append(primary);

    const tips = el('details', 'zap-tips');
    tips.append(el('summary', null, tx('怎样挑出真正相似的回答', 'How to spot a truly similar answer')));
    const list = el('ol', 'zap-tips-list');
    const tipTexts = [
      tx('在知乎结果里优先点「回答」，而不是文章或视频。', 'Open “Answers” rather than articles or videos.'),
      tx('看作者有没有写清年龄、职业和坚持时间。', 'Check whether the author states their age, job and time span.'),
      tx('同一问题下多翻几页，旧回答常常有更长的时间跨度。', 'Go a few pages deeper; older answers often cover more time.')
    ];
    for (const text of tipTexts) list.append(el('li', null, text));
    tips.append(list);
    block.append(tips);
    body.append(block);
  }

  function renderRecall(body) {
    const matched = recallBookmarks(profile);
    if (!matched.length) return;
    const section = el('section', 'zap-recall');
    section.append(el('h3', null, tx('之前记下的相似经历', 'Similar answers you saved')));
    for (const item of matched) {
      const link = linkTo(item.url, item.title || tx('知乎回答', 'Zhihu answer'), 'zap-recall-link',
        tx('将在知乎新标签页打开', 'Opens in a new tab'));
      const row = el('div', 'zap-recall-item');
      row.append(link);
      if (item.why) row.append(el('p', 'zap-recall-why', item.why));
      section.append(row);
    }
    body.append(section);
  }

  function renderBookmarks(body) {
    const details = el('details', 'zap-bookmarks');
    if (bookmarksOpen) details.open = true;
    details.addEventListener('toggle', () => { bookmarksOpen = details.open; });
    details.append(el('summary', null, tx('记下一条看过的回答', 'Save an answer you found')));

    const form = el('div', 'zap-form');
    const url = el('input');
    url.type = 'url';
    url.placeholder = 'https://www.zhihu.com/answer/...';
    const why = el('input');
    why.type = 'text';
    why.maxLength = 120;
    why.placeholder = tx('为什么这条对你有用（可不填）', 'Why it helped (optional)');
    const add = el('button', 'zap-secondary zap-small', tx('收藏到本机', 'Save on this device'));
    add.type = 'button';
    const status = el('p', 'zap-status');
    status.setAttribute('role', 'status');
    add.addEventListener('click', () => {
      const raw = String(url.value || '').trim();
      let parsed;
      try { parsed = new URL(raw); } catch { parsed = null; }
      const host = parsed ? parsed.hostname.toLowerCase() : '';
      if (!parsed || (host !== 'zhihu.com' && host !== 'www.zhihu.com') || !/^\/(answer|question)\//.test(parsed.pathname)) {
        status.textContent = tx('请粘贴知乎回答或问题链接。', 'Please paste a Zhihu answer or question link.');
        return;
      }
      const existing = readBookmarks();
      const key = urlKey(parsed.href);
      if (existing.some(item => urlKey(item.url) === key)) {
        status.textContent = tx('这条已经记过了。', 'Already saved.');
        return;
      }
      saveBookmarks([{
        url: parsed.href,
        title: parsed.pathname.includes('/answer/') ? tx('知乎回答', 'Zhihu answer') : tx('知乎问题', 'Zhihu question'),
        why: why.value,
        project: profile.project,
        scene: profile.scene,
        ageBand: ageBand(profile.age)
      }, ...existing]);
      url.value = '';
      why.value = '';
      status.textContent = tx('已存到本机，下次相似画像会再提醒你。', 'Saved locally. We will surface it for a similar profile.');
      renderRecallInPlace(body);
    });
    form.append(field(tx('知乎回答链接', 'Zhihu answer link'), url), field(tx('一句话备注', 'A short note'), why), add, status);
    details.append(form);
    body.append(details);
  }

  function renderRecallInPlace(body) {
    const old = body.querySelector('.zap-recall');
    if (old) old.remove();
    const matched = recallBookmarks(profile);
    if (!matched.length) return;
    const section = el('section', 'zap-recall');
    section.append(el('h3', null, tx('之前记下的相似经历', 'Similar answers you saved')));
    for (const item of matched) {
      const row = el('div', 'zap-recall-item');
      row.append(linkTo(item.url, item.title || tx('知乎回答', 'Zhihu answer'), 'zap-recall-link',
        tx('将在知乎新标签页打开', 'Opens in a new tab')));
      if (item.why) row.append(el('p', 'zap-recall-why', item.why));
      section.append(row);
    }
    const insertBefore = body.querySelector('.zap-search');
    if (insertBefore) body.insertBefore(section, insertBefore);
    else body.append(section);
  }

  function render() {
    host.replaceChildren();
    host.classList.add('zap');
    host.hidden = false;
    host.append(el('p', 'zap-cheer', encouragement(report)));
    const body = el('div', 'zap-body');
    if (editing) renderForm(body); else renderSummary(body);
    renderSearch(body);
    renderRecall(body);
    renderBookmarks(body);

    const clear = el('button', 'zap-link-button zap-clear', tx('清除本机画像与书签', 'Clear local profile and bookmarks'));
    clear.type = 'button';
    clear.addEventListener('click', () => {
      if (!window.confirm(tx('确定清除本机保存的画像和收藏吗？', 'Clear your locally saved profile and bookmarks?'))) return;
      safeRemove(PROFILE_KEY);
      safeRemove(BOOKMARK_KEY);
      memory.profile = null;
      memory.bookmarks = null;
      profile = normalizeProfile({...profile, project: '', scene: '', age: null, askAgain: true});
      plan = buildSearchPlan(profile);
      editing = true;
      activeAlt = -1;
      bookmarksOpen = false;
      render();
    });
    body.append(clear);

    body.append(el('p', 'zap-disclaimer', tx(
      '知乎回答是他人的个人经历，不能替代医生诊断或治疗建议。如有持续疼痛或不适，请及时就医。',
      'Zhihu answers are personal stories, not medical advice. Seek medical care for persistent pain or discomfort.'
    )));
    host.append(body);
  }

  render();
}
