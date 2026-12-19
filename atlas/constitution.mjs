import { observationPoints, readVitalityProfile, restPoints, saveVitalityProfile, startingProfile } from './vitality-profile.mjs?v=checkin2';
import { guidanceSources, trackGuidance } from './vitality-guidance.mjs';

const signed = value => value > 0 ? `+${value}` : String(value);

const frequencies = [
  ['0', '很少', 'Rarely'],
  ['1', '有时', 'Sometimes'],
  ['2', '经常', 'Often'],
];

export function mountConstitution(root, { language, onDaily }) {
  const t = (zh, en) => language() === 'en' ? en : zh;
  const tr = pair => t(...pair);
  let answers = Object.create(null);
  const existing = readVitalityProfile();
  let result = existing ? {profile:existing, saved:true} : null;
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
    details.append(element('summary', t('计分方式与参考', 'Scoring and references')));
    details.append(element('p', t(
      '五项观察主题参考《素问·灵兰秘典论》，精力和睡眠参考《上古天真论》对起居、劳逸的论述。分值是气脉陪练的养成规则，用来回看日常感受。',
      'The five themes draw from the Suwen’s Roles of the Organs. The Natural Purity chapter informs the questions about energy and sleep. Qimai uses its own points to track everyday observations.'
    )));
    details.append(element('p', t(
      `五项日常感受各按「很少／有时／经常」计 ${observationPoints.join('／')} 分，再加上精力、睡眠各自的 ${restPoints.map(signed).join('／')} 分。选填留空记 0 分。`,
      `Each of the five observations earns ${observationPoints.join(' / ')} points for rarely / sometimes / often. Energy and sleep each adjust the total by ${restPoints.map(signed).join(' / ')}. Omitted answers add 0.`
    )));
    const list = element('ul');
    for (const [label, href] of [
      [t('《素问·灵兰秘典论》', 'Suwen · The Roles of the Organs'), guidanceSources.classics],
      [t('《素问·上古天真论》', 'Suwen · Natural Purity'), guidanceSources.dailyRhythm],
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
    const saved = element('p', t('复测会更新本次自评分和练习建议，首测基线会留在运动记录里。', 'A new check-in updates your score and suggestions. Your first baseline stays in your activity history.'), 'const-existing');
    saved.hidden = !existing;
    form.append(element('p', t('回想过去两周，为五条日常感受选频率。保存后可查看今日养生清单。', 'Choose how often you noticed each pattern over the last two weeks. Save to see your daily checklist.')), saved, stateTable());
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
    actions.append(button(existing ? t('更新体质自评', 'Update my check-in') : t('生成养生清单', 'Create my checklist'), 'const-main'));
    form.append(actions);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const profile = startingProfile(Object.fromEntries(new FormData(form)));
      if (!profile) return;
      const saved = saveVitalityProfile(profile);
      result = { profile: readVitalityProfile(), saved };
      render();
      focusHeading();
    });
    return form;
  }

  function resultCard() {
    const card = element('div', null, 'const-card const-complete');
    const { profile, saved } = result;
    const baseline = profile.checkIns[0];
    const summary = element('div', null, 'const-score-summary');
    summary.append(element('p', t(profile.breakdown ? '本次气血自评分' : '旧版留存自评分',
      profile.breakdown ? 'Latest vitality check-in' : 'Saved legacy check-in')));
    summary.append(element('strong', `${profile.value} / 100`, 'const-score-total'));
    const baselineLabel = baseline.at ? t('首次测评基线', 'First check-in baseline')
      : t('最早留存基线', 'Earliest saved baseline');
    summary.append(element('small', t(`${baselineLabel} ${baseline.value} 分`, `${baselineLabel}: ${baseline.value} points`)));
    card.append(summary);
    if (!saved) card.append(element('p', t('浏览器存储不可用，这次自评只在当前页面生效。', 'Storage is unavailable. This check-in is active for this page only.'), 'const-sub'));
    const actions = element('div', null, 'const-bar');
    const cardLink = link(t('气血值与建议', 'See vitality and your suggestion'), '#vitalityPanel');
    const planLink = link(t('养生清单', 'My checklist'), '#wellness');
    planLink.className = 'const-main';
    cardLink.className = 'const-quiet';
    if (document.getElementById('wellness')) actions.append(planLink);
    actions.append(cardLink, button(t('重新测评', 'Retake check-in'), 'const-quiet', () => {
      result = null;
      render();
      focusHeading();
    }));
    if (onDaily) actions.append(button(t('回到今日练习签', 'Back to today’s almanac'), 'const-quiet', onDaily));
    const trend = link(t('查看曲线', 'Activity trends'), '#practiceTrend');
    trend.className = 'const-quiet';
    if (document.getElementById('wellness')) actions.append(trend);
    card.append(actions);
    if (profile.breakdown) {
      const { observations, energy, sleep } = profile.breakdown;
      const parts = element('dl', null, 'const-score-parts');
      for (const [label, value] of [
        ...Object.entries(observations).map(([track, points]) => [tr(trackGuidance[track].name), points]),
        [t('精力', 'Energy'), signed(energy)],
        [t('睡眠', 'Sleep'), signed(sleep)],
      ]) {
        const row = element('div');
        row.append(element('dt', label), element('dd', String(value)));
        parts.append(row);
      }
      card.append(parts);
    } else {
      card.append(element('p', t('旧版只保存了总分。重新测评即可查看按新规则计算的分项得分。',
        'The earlier version saved the total only. Retake the check-in to see the new score breakdown.'), 'const-legacy-note'));
    }
    return card;
  }

  function render() {
    const optionalOpen = root.querySelector('.const-optional')?.open ?? false;
    root.classList.add('const-root');
    const heading = element('h2', t('体质测评', 'Constitution check-in'), 'const-heading');
    heading.tabIndex = -1;
    heading.dataset.constFocus = '';
    const note = element('p', t('测评得分和练习档案保存在本机浏览器。', 'Check-in scores and activity records stay in this browser.'), 'const-footer');
    root.replaceChildren(heading, result ? resultCard() : formCard(readVitalityProfile(), optionalOpen), note, sources());
  }

  render();
  return {
    render,
    begin: focusHeading,
    syncProfile() {
      const profile = readVitalityProfile();
      if (profile && result) {
        result.profile = profile;
        render();
      } else if (!profile && result) {
        result = null;
        answers = Object.create(null);
        render();
      }
      const existing = root.querySelector('.const-existing');
      if (existing) existing.hidden = !profile;
    },
  };
}
