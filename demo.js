'use strict';

const select = (selector) => document.querySelector(selector);
const selectAll = (selector) => Array.from(document.querySelectorAll(selector));

const docs = [
  {
    title: '读书会活动须知',
    lines: ['参与人数：12 人。', '活动时长：90 分钟。', '雨天备用场地：松间社区活动室 B。', '签到截止时间：14:10。', '请携带一本想推荐的书，并准备一句推荐理由。'],
  },
  {
    title: '物资准备清单',
    lines: ['准备 12 把椅子与 12 张讨论卡。', '签到台放置纸笔和签到牌。', '收尾时回收可重复使用的物资。'],
  },
  {
    title: '现场讨论提示',
    lines: ['轮流荐书：每人介绍一本书及推荐理由。', '分组讨论：选一句印象最深的文字，分享它带来的想法。', '收尾：记录想读的书，自愿交换书单。'],
  },
];
const snapshots = [[2, 30], [3, 36], [4, 44], [2, 20], [3, 58], [6, 120], [9, 180], [7, 240], [4, 60], [2, 24]];
const teamButton = select('#team-next');
const teamSteps = selectAll('#team-steps li');
const teamState = select('#team-state');
const teamStatus = select('#team-status');
const teamOutput = select('#team-output');
const knowledgeForm = select('#knowledge-form');
const queryField = select('#knowledge-query');
const exampleButtons = selectAll('[data-query]');
const knowledgeStatus = select('#knowledge-status');
const results = select('#knowledge-results');
const scheduleButton = select('#schedule-trigger');
const scheduleStatus = select('#schedule-status');
const historyList = select('#schedule-history');
const opsButton = select('#ops-next');
const opsStatus = select('#ops-status');
const backlogMetric = select('#ops-backlog');
const healthMetric = select('#ops-health');
const trend = select('#ops-trend');
const resetButton = select('#reset-demo');
const resetStatus = select('#reset-status');
let phase;
let runCount;
let snapshotIndex;

function renderTeam() {
  const finished = phase === teamSteps.length;
  teamSteps.forEach((step, index) => {
    const state = index < phase ? 'done' : index === phase ? 'active' : 'pending';
    step.dataset.state = state;
    if (state === 'active') step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
    step.querySelector('.step-status').textContent = { done: '已完成', active: '进行中', pending: '待处理' }[state];
  });
  teamOutput.hidden = !finished;
  teamState.textContent = finished ? '已完成' : phase < 0 ? '未开始' : `进行中 ${phase + 1}/4`;
  teamButton.textContent = finished ? '重新运行' : phase < 0 ? '开始运行' : phase === teamSteps.length - 1 ? '完成汇总' : '完成并推进';
  teamStatus.textContent = finished ? '已完成 4 个阶段，汇总结果已在按钮上方显示。' : phase < 0 ? '等待你开始；每次操作只推进一阶段。' : `第 ${phase + 1} 步：${teamSteps[phase].querySelector('strong').textContent}。`;
}

function addDisclosure(list, title, lines) {
  const item = document.createElement('li');
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  const content = document.createElement('p');
  summary.textContent = title;
  content.className = 'source-text';
  for (const line of lines) {
    const row = document.createElement('span');
    row.textContent = line;
    content.append(row);
  }
  details.append(summary, content);
  item.append(details);
  list.append(item);
  return item;
}

function searchKnowledge() {
  const query = queryField.value.trim();
  results.replaceChildren();
  if (!query) {
    knowledgeStatus.textContent = '请输入关键词，或选择一个示例。';
    return;
  }
  const words = query.toLowerCase().split(/\s+/);
  const matches = docs.flatMap((doc) => {
    const searchable = [doc.title, ...doc.lines].join('\n').toLowerCase();
    if (!words.every((word) => searchable.includes(word))) return [];
    const sourceLines = doc.lines.map((text, index) => ({ text, line: index + 2 }));
    const hits = sourceLines.filter(({ text }) => words.some((word) => text.toLowerCase().includes(word)));
    return [{ doc, hits: hits.length ? hits : sourceLines }];
  });
  if (!matches.length) {
    knowledgeStatus.textContent = `没有找到「${query}」。试试「签到」或更短的关键词。`;
    return;
  }
  matches.forEach(({ doc, hits }, index) => {
    const lines = hits.map(({ text, line }) => `第 ${line} 行 · ${text}`);
    addDisclosure(results, `引用 ${index + 1} · ${doc.title}`, lines);
  });
  knowledgeStatus.textContent = `「${query}」找到 ${matches.length} 份资料。展开引用可查看原文及行号。`;
}

function addRun() {
  runCount += 1;
  const runId = `DEMO-${String(runCount).padStart(3, '0')}`;
  const item = addDisclosure(historyList, `${runId} · 手动触发 · 已完成`, [
    '关联运行（模拟）：读书会准备清单。',
    '模拟输出：核对活动室、座椅与签到用品。未运行任何后台任务。',
  ]);
  historyList.prepend(item);
  historyList.start = runCount;
  if (historyList.children.length > 5) historyList.lastElementChild.remove();
  scheduleStatus.textContent = `已添加记录 ${runId}。累计 ${runCount} 次，历史按最近执行排序。`;
}

function renderOps(hasAdvanced) {
  const [backlog, age] = snapshots[snapshotIndex];
  const sustained = snapshots.slice(snapshotIndex - 2, snapshotIndex + 1)
    .every(([count, seconds]) => count > 0 && seconds >= 120);
  const [level, health] = sustained ? ['alert', '持续积压'] : age >= 120 ? ['watch', '需关注'] : ['ok', '平稳'];
  backlogMetric.textContent = backlog;
  healthMetric.textContent = health;
  healthMetric.dataset.level = level;
  opsButton.textContent = snapshotIndex === snapshots.length - 1 ? '重新回放' : '下一次观测';
  trend.replaceChildren();
  for (let offset = 4; offset >= 0; offset -= 1) {
    const index = snapshotIndex - offset;
    const [value, wait] = snapshots[index];
    const item = document.createElement('li');
    const amount = document.createElement('span');
    const bar = document.createElement('span');
    const label = document.createElement('small');
    amount.textContent = value;
    bar.className = 'bar';
    bar.setAttribute('aria-hidden', 'true');
    bar.style.setProperty('--bar-height', `${value * 10}%`);
    label.textContent = `样本 ${index + 1}`;
    const description = document.createElement('span');
    description.className = 'sr-only';
    description.textContent = `样本 ${index + 1}，积压 ${value} 项，最早等待 ${wait} 秒${offset === 0 ? '，最新' : ''}。`;
    amount.setAttribute('aria-hidden', 'true');
    label.setAttribute('aria-hidden', 'true');
    item.append(amount, bar, label, description);
    trend.append(item);
  }
  opsStatus.textContent = hasAdvanced ? `已回放样本 ${snapshotIndex + 1}：积压 ${backlog} 项，最早等待 ${age} 秒，${health}。` : '等待回放下一份虚构快照。';
}

function resetDemo(announceReset) {
  phase = -1;
  renderTeam();
  queryField.value = '';
  results.replaceChildren();
  knowledgeStatus.textContent = '输入关键词或点击示例开始。';
  runCount = 0;
  historyList.replaceChildren();
  historyList.removeAttribute('start');
  scheduleStatus.textContent = '尚无执行记录。';
  snapshotIndex = 4;
  renderOps(false);
  if (announceReset) resetStatus.textContent = '演示已重置：团队、搜索、历史和运维观测均已恢复初始状态。';
}

resetDemo(false);
teamButton.addEventListener('click', () => {
  phase = phase === teamSteps.length ? 0 : phase + 1;
  renderTeam();
});
knowledgeForm.addEventListener('submit', (event) => {
  event.preventDefault();
  searchKnowledge();
});
for (const button of exampleButtons) {
  button.addEventListener('click', () => {
    queryField.value = button.dataset.query;
    searchKnowledge();
  });
}
scheduleButton.addEventListener('click', addRun);
opsButton.addEventListener('click', () => {
  snapshotIndex = snapshotIndex === snapshots.length - 1 ? 4 : snapshotIndex + 1;
  renderOps(true);
});
resetButton.addEventListener('click', () => resetDemo(true));
for (const control of selectAll('button:disabled, input:disabled')) control.disabled = false;
