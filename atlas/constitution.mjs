import { readVitalityProfile, saveVitalityProfile, startingProfile } from './vitality-profile.mjs?v=five-state';
import { guidanceSources, trackGuidance } from './vitality-guidance.mjs';

const frequencies = [
  ['0', '很少', 'Rarely'],
  ['1', '有时', 'Sometimes'],
  ['2', '经常', 'Often'],
];

export function mountConstitution(root, { language, onDaily }) {
  const t = (zh, en) => language() === 'en' ? en : zh;
  const tr = pair => t(...pair);
  let answers = Object.create(null);
  let result = null;
  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const button = (label, className, onClick) => {
    const node = element('button', label, className);
    node.type = onClick ? 'button' : 'submit';
    if (onClick) node.addEventListener('click', onClick);
    return node;
  };
  const link = (label, href) => {
    const node = element('a', label);
    node.href = href;
    return node;
  };
  const focusHeading = () => root.querySelector('[data-const-focus]').focus();

  function frequency(name, label, required) {
    const select = element('select');
    select.name = name;
    select.required = required;
    select.setAttribute('aria-label', label);
    for (const [value, zh, en] of [['', required ? '请选择' : '选填', required ? 'Choose' : 'Optional'], ...frequencies]) {
      const option = element('option', t(zh, en));
      option.value = value;
      select.append(option);
    }
    select.value = answers[name] ?? '';
    select.addEventListener('change', () => { answers[name] = select.value; });
    return select;
  }

  function stateTable() {
    const table = element('table', null, 'const-state-table');
    const head = table.createTHead().insertRow();
    for (const label of [t('主题', 'Theme'), t('过去两周的观察', 'Last two weeks'), t('频率', 'Frequency')]) {
      const header = element('th', label);
      header.scope = 'col';
      head.append(header);
    }
    const body = table.createTBody();
    // Table-only display: order, theme labels, and observation copy. Keys/selects/guidance stay shared.
    const tableRows = [
      ['liver', ['肝', 'Liver'], ['会不会经常无故叹气，或感觉两胁（肋部）发胀不舒服？', 'Do you often sigh for no reason, or feel fullness or discomfort in the flanks (rib area)?']],
      ['heart', ['心', 'Heart'], ['平日会不会偶尔感觉胸口发闷、隐痛或心慌（心悸）？', 'Do you sometimes feel chest tightness, a dull ache, or palpitations?']],
      ['spleen', ['脾', 'Spleen'], ['吃一点东西就容易觉得撑，或经常感觉胃脘发胀？', 'Do you feel full after eating a little, or often feel bloating in the upper abdomen?']],
      ['lung', ['肺', 'Lung'], ['会不会经常感觉咽喉干痒、总想清嗓子？', 'Do you often feel a dry, itchy throat and want to clear it?']],
      ['kidney', ['肾', 'Kidney'], ['会不会经常感觉腰膝酸软、使不上劲？', 'Do you often feel sore, weak knees and lower back, with little strength?']],
    ];
    for (const [key, name, prompt] of tableRows) {
      const row = body.insertRow();
      const header = element('th', tr(name));
      header.scope = 'row';
      row.append(header);
      row.insertCell().textContent = tr(prompt);
      row.insertCell().append(frequency(key, tr(name) + ' · ' + tr(prompt), true));
    }
    return table;
  }

  function sources() {
    const details = element('details', null, 'const-method');
    details.append(element('summary', t('怎么看这份自评', 'How to read this check-in')));
    details.append(element('p', t(
      '用心、肝、脾胃、肺、肾给日常观察分组，名称取自中医传统。分数和加成都用于看山养成。自评表记录的是这两周的生活感受。',
      'The traditional Heart, Liver, Spleen and Stomach, Lung, and Kidney are themes for everyday observations. The check-in describes your experience over two weeks and its points are for Kanshan’s game.'
    )));
    const list = element('ul');
    for (const [label, href] of [
      [t('《素问·灵兰秘典论》', 'Suwen · The Roles of the Organs'), guidanceSources.classics],
      [t('CDC · 多动少坐', 'CDC · Move more, sit less'), guidanceSources.activity],
      [t('国家体育总局 · 八段锦定式', 'General Administration of Sport · Baduanjin forms'), guidanceSources.baduanjin],
    ]) {
      const item = element('li');
      const source = link(label, href);
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      item.append(source);
      list.append(item);
    }
    details.append(list);
    return details;
  }

  function formCard(existing, optionalOpen) {
    const form = element('form', null, 'const-card');
    const saved = element('p', t('已解锁气血卡，重新填写可更新养成起点。', 'Vitality is already unlocked. A new check-in can refresh your starting points.'), 'const-existing');
    saved.hidden = !existing;
    form.append(element('p', t('回想过去两周，为五条日常感受选频率。看山会据此推荐一个久坐休息动作。', 'Choose how often you noticed each pattern over the last two weeks. Kanshan will suggest a short movement break.')), saved, stateTable());
    const optional = element('details', null, 'const-optional');
    optional.open = optionalOpen;
    optional.append(element('summary', t('补充精力和睡眠感受（选填）', 'Add energy and rest (optional)')));
    for (const [name, label] of [
      ['steady', t('忙完平常的事，我还有余力。', 'I have energy left after everyday tasks.')],
      ['rest', t('睡醒时，我觉得休息得不错。', 'I wake up feeling rested.')],
    ]) {
      const field = element('label', label);
      field.append(frequency(name, label, false));
      optional.append(field);
    }
    form.append(optional);
    const actions = element('div', null, 'const-bar');
    actions.append(button(existing ? t('更新体质自评', 'Update my check-in') : t('保存自评并解锁', 'Save check-in and unlock'), 'const-main'));
    form.append(actions);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const profile = startingProfile(Object.fromEntries(new FormData(form)));
      if (!profile) return;
      result = { profile, saved: saveVitalityProfile(profile) };
      render();
      focusHeading();
    });
    return form;
  }

  function resultCard() {
    const card = element('div', null, 'const-card const-complete');
    const { profile, saved } = result;
    card.append(element('h3', t('气血卡已解锁', 'Vitality unlocked')));
    card.append(element('p', t(`看山从 ${profile.value} 分起步。你的短练记录会接着计入。`, `Kanshan starts at ${profile.value} game points. Your movement breaks still count.`)));
    if (profile.focus) {
      const track = trackGuidance[profile.focus];
      card.append(element('p', tr(track.title) + ' · ' + tr(track.action), 'const-result-tip'));
    }
    if (!saved) card.append(element('p', t('浏览器存储不可用，这次自评只在当前页面生效。', 'Storage is unavailable. This check-in is active for this page only.'), 'const-sub'));
    const actions = element('div', null, 'const-bar');
    const cardLink = link(t('查看气血值和建议', 'See vitality and your suggestion'), '#vitalityPanel');
    cardLink.className = 'const-main';
    actions.append(cardLink, button(t('回看自评', 'Review answers'), 'const-quiet', () => {
      result = null;
      render();
      focusHeading();
    }));
    if (onDaily) actions.append(button(t('回到今日练习签', 'Back to today’s almanac'), 'const-quiet', onDaily));
    card.append(actions);
    return card;
  }

  function render() {
    const optionalOpen = root.querySelector('.const-optional')?.open ?? false;
    root.classList.add('const-root');
    const heading = element('h2', t('体质测试', 'Constitution check-in'), 'const-heading');
    heading.tabIndex = -1;
    heading.dataset.constFocus = '';
    const note = element('p', t('本机只保存养成起点、推荐主题和休息偏好。', 'This browser saves your starting points, suggested theme, and broad break preference.'), 'const-footer');
    root.replaceChildren(heading, result ? resultCard() : formCard(readVitalityProfile(), optionalOpen), note, sources());
  }

  render();
  return {
    render,
    begin: focusHeading,
    syncProfile() {
      const profile = readVitalityProfile();
      if (!profile && result) {
        result = null;
        answers = Object.create(null);
        render();
      }
      const existing = root.querySelector('.const-existing');
      if (existing) existing.hidden = !profile;
    },
  };
}
