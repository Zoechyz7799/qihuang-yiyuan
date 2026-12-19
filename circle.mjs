import { readVitalityValue } from './atlas/vitality-store.mjs?v=checkin2';

const $ = id => document.getElementById(id);
const dateLabel = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
});
const localPreview = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

export function readCircleLink(url) {
  return new URLSearchParams(url.hash.slice(1)).get('circle');
}

function shareLink(code) {
  const url = new URL('./', location.href);
  url.searchParams.set('page', 'circle');
  url.hash = new URLSearchParams({ circle: code }).toString();
  return url.href;
}

function normalizeCode(input) {
  const text = input.trim();
  if (text.startsWith('QM3.')) return text;
  try {
    const code = readCircleLink(new URL(text));
    if (code) return code;
  } catch { /* A plain string can be a legacy QM3 code. */ }
  throw Error('请粘贴完整的好友链接或 QM3 口令');
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function action(className, text, key, value) {
  const button = element('button', className, text);
  button.type = 'button';
  button.dataset[key] = value;
  return button;
}

export function mountCircle({ progress, getState, transact, defaultStatus, onPractice, notify }) {
  const dialog = $('codeDialog');
  const status = $('circleStatus');
  const shareVitality = $('circleShareVitality');
  const shareFeedback = $('circleShareFeedback');
  const importFeedback = $('importStatus');
  const copyLink = $('copyCircleLink');
  let draft;
  let shareRequest = 0;
  let payload;
  let incoming;

  const statusLabel = value => Object.hasOwn(progress.circleStatuses, value) ? progress.circleStatuses[value] : '';

  function friendCard(friend) {
    const card = element('article', 'circle-friend');
    const header = element('div', 'circle-friend__head');
    const identity = element('div', 'circle-friend__identity');
    const initial = element('span', 'circle-friend__initial', Array.from(friend.name.trim())[0]);
    initial.setAttribute('aria-hidden', 'true');
    identity.append(initial, element('h3', '', friend.name));
    const sharedStatus = statusLabel(friend.status);
    const activity = element('span', 'circle-friend__status', sharedStatus || '状态未分享');
    activity.dataset.status = sharedStatus ? friend.status : 'unshared';
    header.append(identity, activity);

    const vitality = element('div', 'circle-friend__vitality');
    const reading = element('div', 'circle-friend__reading');
    const sharedVitality = Number.isInteger(friend.vitality) && friend.vitality >= 0 && friend.vitality <= 100;
    reading.append(element('span', '', '角色气血值'), element('strong', '', sharedVitality ? `${friend.vitality} / 100` : '未分享'));
    vitality.append(reading);
    if (sharedVitality) {
      const meter = element('progress');
      meter.max = 100;
      meter.value = friend.vitality;
      meter.setAttribute('aria-label', `${friend.name} 分享的角色气血值`);
      vitality.append(meter);
    }

    const footer = element('div', 'circle-friend__footer');
    const stamp = element('p', 'circle-friend__meta');
    if (friend.sentAt) {
      const date = new Date(friend.sentAt);
      const time = element('time', '', dateLabel.format(date));
      time.dateTime = date.toISOString();
      stamp.append('分享于 ', time);
    } else stamp.textContent = '等待好友分享状态';
    const nudge = action('button', '提醒运动', 'circleNudge', friend.id);
    nudge.setAttribute('aria-label', `提醒${friend.name}运动`);
    footer.append(stamp, nudge);
    card.append(header, vitality, footer);
    return card;
  }

  function renderInbox(state) {
    const unread = progress.inbox(state).filter(item => !item.readAt);
    $('circleInbox').hidden = unread.length === 0;
    $('circleNudges').replaceChildren(...unread.map(item => {
      const row = element('li', 'circle-nudge');
      const detail = element('div', 'circle-nudge__detail');
      detail.append(element('strong', '', `${item.name} 邀你动一动`), element('small', '', dateLabel.format(new Date(item.sentAt))));
      const controls = element('div', 'button-row');
      controls.append(action('button primary', '跟看山练一式', 'circleStartNudge', item.id),
        action('text-button', '标为已读', 'circleReadNudge', item.id));
      row.append(detail, controls);
      return row;
    }));
  }

  function renderLeaderboard(state, group) {
    const rows = progress.leaderboard(state);
    const days = rows.reduce((sum, row) => sum + row.activeDays, 0);
    const goal = rows.length * 3;
    $('groupGoal').textContent = `本周一起点亮 ${days} / ${goal} 个练习日 · 每人 3 天的小目标`;
    $('groupGoalBar').style.width = `${Math.min(100, days / goal * 100)}%`;
    $('leaderboard').replaceChildren(...rows.map((row, index) => {
      const entry = element('div', row.self ? 'rank-row self' : 'rank-row');
      const identity = element('div');
      identity.append(element('b', '', row.self ? `${row.name} · 我` : row.name), element('small', '',
        row.self ? '本机实时记录' : row.sentAt ? `分享于 ${dateLabel.format(new Date(row.sentAt))}` : '暂无战报'));
      const activity = element('div');
      activity.append(element('b', '', `${row.activeDays} 天`), element('small', '', `${row.minutes} 有效分钟`));
      entry.append(element('span', 'rank-number', String(index + 1)), identity, activity);
      if (!row.self) {
        const cheered = group.cheers.includes(`${progress.dayKey()}:${row.id}`);
        const cheer = action('text-button', cheered ? '今日鼓励已记下' : '给 TA 一份鼓励', 'cheer', row.id);
        cheer.disabled = cheered;
        entry.append(cheer);
      }
      return entry;
    }));
  }

  function render() {
    const state = getState();
    if (!state) return;
    const group = progress.activeGroup(state);
    if (document.activeElement !== $('nickname')) $('nickname').value = state.name;
    $('groupPanel').hidden = !group;
    if (!group) return;
    $('groupSelect').replaceChildren(...state.groups.map(item => new Option(item.name, item.id, false, item.id === group.id)));
    $('groupTitle').textContent = group.name;
    const friends = Object.values(group.members).sort((a, b) => b.sentAt - a.sentAt || a.name.localeCompare(b.name, 'zh-CN'));
    $('circleRoster').replaceChildren(...(friends.length ? friends.map(friendCard) : [element('p', 'circle-empty',
      '邀请好友加入小圈，再请对方分享一次状态，就能在这里看到 TA。')]));
    renderInbox(state);
    renderLeaderboard(state, group);
  }

  function setSharePayload(code) {
    payload = code ? { code, link: shareLink(code) } : undefined;
    $('exportCode').value = code || '';
    $('copyCode').disabled = !code;
    copyLink.disabled = !code;
  }

  async function refreshShare() {
    const request = ++shareRequest;
    const current = draft;
    if (!current) return;
    const state = { ...getState(), activeGroup: current.groupId };
    const group = progress.activeGroup(state);
    shareFeedback.textContent = '';
    setSharePayload('');
    try {
      if (!group) throw Error('这个圈子已从本机退出');
      if (current.type === 'invite') {
        $('codeSummary').textContent = `邀请好友加入「${group.name}」。好友加入后，可以将自己的状态分享给你。`;
        setSharePayload(progress.invite(state));
      } else if (current.type === 'nudge') {
        const friend = group.members[current.recipient];
        if (!friend) throw Error('这位好友已不在当前圈子');
        $('codeSummary').textContent = `把提醒发给 ${friend.name}。对方打开链接或导入口令后，可以跟看山练一式。`;
        setSharePayload(progress.nudge(state, friend.id));
      } else {
        const activity = status.value;
        let score;
        if (shareVitality.checked) {
          $('codeSummary').textContent = '正在读取角色气血值…';
          try { score = await readVitalityValue(); } catch { score = null; }
          if (request !== shareRequest) return;
          if (score == null) {
            shareVitality.checked = false;
            shareFeedback.textContent = '暂时取不到气血值，这份分享只包含状态和练习汇总。';
          }
        }
        const report = progress.report(state, { status: activity, vitality: score ?? undefined });
        $('codeSummary').textContent = `${state.name} · ${statusLabel(activity)} · 近 31 天练习汇总${score != null ? ` · 角色气血值 ${score} / 100` : ''}`;
        setSharePayload(progress.encode(report));
      }
    } catch (error) {
      if (request === shareRequest) shareFeedback.textContent = error.message;
    }
  }

  function openShare(type, recipient) {
    const group = progress.activeGroup(getState());
    if (!group) return;
    draft = { type, recipient, groupId: group.id };
    $('codeTitle').textContent = { invite: '邀请好友加入', report: '分享我的状态', nudge: '提醒好友运动' }[type];
    $('circleShareOptions').hidden = type !== 'report';
    status.value = defaultStatus();
    shareVitality.checked = false;
    if (!dialog.open) dialog.showModal();
    refreshShare();
  }

  async function copy(kind) {
    const value = payload?.[kind];
    if (!value) return;
    try {
      if (!navigator.clipboard?.writeText) throw Error();
      await navigator.clipboard.writeText(value);
      shareFeedback.textContent = kind === 'code' ? '口令已复制，可以发给好友导入。'
        : localPreview ? '本机预览链接已复制。跨设备分享请使用口令。' : '链接已复制，可以转发给好友。';
    } catch {
      const field = $('exportCode');
      field.value = value;
      field.focus();
      field.select();
      shareFeedback.textContent = '已选中内容，可使用系统复制。';
    }
  }

  function clearIncoming() {
    incoming = undefined;
    $('circleIncoming').hidden = true;
    $('circleIncomingText').textContent = '';
    const url = new URL(location.href);
    if (readCircleLink(url) !== null) {
      url.hash = '';
      history.replaceState(history.state, '', url);
    }
  }

  function handleRoute(url) {
    const code = readCircleLink(url);
    if (code === null) {
      if (incoming) clearIncoming();
      return;
    }
    if (code === incoming?.code) return;
    incoming = { code };
    $('circleIncoming').hidden = false;
    $('circleAccept').hidden = true;
    const text = $('circleIncomingText');
    try {
      const data = progress.decode(code);
      incoming.type = data.type;
      const name = typeof data.name === 'string' ? data.name.slice(0, 24) : '好友';
      text.textContent = {
        invite: `收到了「${name}」的入圈邀请。`,
        report: `收到了 ${name} 分享的状态与练习汇总。`,
        nudge: `收到了 ${name} 的运动提醒。`,
      }[data.type];
      $('circleAccept').textContent = { invite: '加入小圈', report: '更新好友状态', nudge: '收下提醒' }[data.type];
      $('circleAccept').hidden = false;
    } catch (error) {
      text.textContent = error.message;
    }
  }

  async function applyCode(code, type) {
    const message = await transact(state => {
      if (type === 'report') {
        const { group } = progress.decode(code);
        if (state.groups.some(item => item.id === group)) state.activeGroup = group;
      }
      return progress.importCode(state, code);
    });
    importFeedback.textContent = message;
    notify(message);
    if (type === 'invite') openShare('report');
    else if (type === 'nudge') $('circleInbox').querySelector('button')?.focus({ preventScroll: true });
  }

  async function readNudge(id, begin) {
    try {
      const recorded = await transact(state => {
        const item = progress.inbox(state).find(nudge => nudge.id === id);
        if (!item || item.readAt) return false;
        item.readAt = Date.now();
        return true;
      });
      if (recorded && begin) onPractice();
    } catch { /* The transaction already reports the failure. */ }
  }

  $('saveNickname').addEventListener('click', async () => {
    const name = $('nickname').value.trim();
    if (!name || name.length > 24) return notify('昵称请填写 1—24 个字');
    try { await transact(state => { state.name = name; }); notify('昵称已保存'); } catch {}
  });
  $('createGroup').addEventListener('click', async () => {
    try {
      await transact(state => progress.createGroup(state, $('groupName').value));
      $('groupName').value = '';
      notify('圈子已创建，可以邀请好友了。');
    } catch {}
  });
  $('groupSelect').addEventListener('change', async event => {
    const id = event.target.value;
    try { await transact(state => { state.activeGroup = id; }); } catch {}
  });
  $('leaveGroup').addEventListener('click', async () => {
    try {
      await transact(state => {
        state.groups = state.groups.filter(group => group.id !== state.activeGroup);
        state.activeGroup = state.groups[0]?.id || null;
      });
      notify('已退出本机保存的圈子');
    } catch {}
  });
  $('exportInvite').addEventListener('click', () => openShare('invite'));
  $('exportReport').addEventListener('click', () => openShare('report'));
  $('circleRoster').addEventListener('click', event => {
    const target = event.target.closest('[data-circle-nudge]');
    if (target) openShare('nudge', target.dataset.circleNudge);
  });
  $('circleNudges').addEventListener('click', event => {
    const button = event.target.closest('button');
    const id = button?.dataset.circleStartNudge || button?.dataset.circleReadNudge;
    if (id) readNudge(id, !!button.dataset.circleStartNudge);
  });
  $('circleAccept').addEventListener('click', async () => {
    if (!incoming?.type) return;
    const selected = incoming;
    const accept = $('circleAccept');
    accept.disabled = true;
    try {
      await applyCode(selected.code, selected.type);
      if (incoming === selected) clearIncoming();
    } catch (error) {
      if (incoming === selected) $('circleIncomingText').textContent = error.message;
    } finally { accept.disabled = false; }
  });
  $('circleDiscard').addEventListener('click', clearIncoming);
  $('importFriend').addEventListener('click', async () => {
    const field = $('friendCode');
    try {
      const code = normalizeCode(field.value);
      await applyCode(code, progress.decode(code).type);
      field.value = '';
    } catch (error) { importFeedback.textContent = error.message; }
  });
  status.addEventListener('change', refreshShare);
  shareVitality.addEventListener('change', refreshShare);
  $('copyCode').addEventListener('click', () => copy('code'));
  copyLink.hidden = false;
  if (localPreview) {
    copyLink.textContent = '复制本机预览链接';
    $('circleShareHelp').textContent = '本地版请复制口令发给好友，双方需使用同一新版。预览链接仅在本机有效。';
  }
  copyLink.addEventListener('click', () => copy('link'));
  dialog.addEventListener('close', () => { draft = undefined; shareRequest++; setSharePayload(''); });

  return { render, handleRoute };
}
