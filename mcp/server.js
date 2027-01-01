#!/usr/bin/env node
'use strict';
/* 月账本地 stdio MCP Server（零外部依赖，纯 Node.js）
 * - 通信：仅使用 stdin/stdout（JSON-RPC 2.0），不监听任何网络端口
 * - 数据源：优先读写私有 GitHub 仓库（如 2yzc7y4kvp-maker/jizhang-data/ledger.json），
 *          也支持纯本地文件模式（设置 JIZHANG_LOCAL_FILE 环境变量）
 * - 安全：
 *   1. 不在代码中保存任何 Token；按 JIZHANG_GITHUB_TOKEN -> ~/.jizhang-mcp.json -> gh auth token 顺序读取
 *   2. 绝不暴露「清空账本」等破坏性工具；单笔删除必须显式传 confirm: true
 *   3. 严格校验金额、日期、长度范围；并发写入冲突自动按 id 合并重试
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const J = require('../src/core.js');

const DEFAULT_REPO = process.env.JIZHANG_GITHUB_REPO || '2yzc7y4kvp-maker/jizhang-data';
const DEFAULT_PATH = process.env.JIZHANG_LEDGER_PATH || 'ledger.json';
const LOCAL_FILE = process.env.JIZHANG_LOCAL_FILE || '';
const CONFIG_FILE = path.join(os.homedir(), '.jizhang-mcp.json');
const MAX_AMOUNT = 1000000;

/* 随 MCP initialize 下发给接入的 AI，保证记账/分析/预算回答遵守用户的《月账》完整记账规则 */
const SERVER_INSTRUCTIONS = [
  '你是「月账」的记账与预算助手。调用工具、记账、识图、分析账单或回答预算问题时必须严格遵守以下口径：',
  '1. 月度生活费预算默认 ¥2,500（可调）；「本月剩余」「每日可用」「KFC 换算（默认 ¥35/顿）」、月度趋势/排行全部只按「日常生活费」口径，以工具返回的 livingSpent / remaining / dailyAvailable 为准，不要把不计入生活费的项目算进去。',
  '2. 消费只分三大类：饮食（早午晚饭、外卖、食堂、奶茶、咖啡、零食、水果等）、生活（交通、日用、超市、购物、数码、学习、房租等）、游戏（Steam、主机、点卡、皮肤、氪金、加速器等）。每笔以具体消费内容作为备注（如 KFC 50 → 大类=饮食，备注=KFC），不要记成「其他」。不区分支付渠道（微信、支付宝、银行卡合并，不记录支付方式）。',
  '3. 计入生活费：①普通日常消费（单笔未达大额阈值）；②储值卡充值（每次充值直接计入当月生活费并归入该卡默认大类，同时增加卡内余额；即使单次充值 ≥ 大额阈值也照常计入；新建储值卡填的初始余额不算）；③心愿单「已买下」时，实付价 > 已攒金额的补差部分自动计入当月生活费，不受大额阈值剔除；已攒够（已攒 ≥ 实付价）则不补钱、不计入生活费。',
  '4. 不计入生活费但各自保留记录：①储值卡刷卡消费（记账单并扣卡内余额，标注「不计生活费」，不重复扣生活费；生活费只在充值那次扣）；②校准卡内余额（只对平余额，不扣生活费）；③大额/特别支出（单笔 ≥ 大额阈值，默认 ¥500，或手动标记为大额；标注「大额 · 不计生活费」并在月度统计里单独汇总）；④订阅（月度/季度/年度等完全独立管理，按天均摊算月均成本，不计入生活费）；⑤心愿单平时攒钱（不计入生活费）。',
  '5. 结余结转：当月未用完的生活费 = 预算 - 当月生活费支出，可手动一键存入或跨月自动结转进心愿单；某个月超支时结余按 0 处理，绝不从心愿单已攒金额里倒扣。',
  '6. 调用约定：普通消费用 add_transaction 或 quick_add(text)；储值卡充值用 card_recharge；储值卡刷卡用 add_transaction 并传 card_name/card_id；校准余额用 card_reconcile；心愿攒钱/结余结转用 wish_save；查询或分析账单、预算前先用 get_month_summary / list_transactions 取真实数据，不要凭空估算。',
  '7. 快速记账格式示例：普通多笔「晚饭 35 零食 12」「steam 198 地铁 6」；储值卡充值「校园卡 充值 200」「充校园卡 100」；储值卡刷卡「校园卡 食堂 15」「饭卡 12」；心愿单「心愿 iPhone Air 5999」「攒 iPhone Air 500」。'
].join('\n');

/* ---------------- 配置与凭据读取（绝不写死在仓库里） ---------------- */

function readLocalConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    }
  } catch (e) {}
  return {};
}

function getGhCliToken() {
  const candidates = [
    process.env.GH_BIN,
    'gh',
    'C:\\Program Files\\GitHub CLI\\gh.exe'
  ].filter(Boolean);
  for (const bin of candidates) {
    try {
      const out = execFileSync(bin, ['auth', 'token'], { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      if (out) return out;
    } catch (e) {}
  }
  return '';
}

function getSyncConfig() {
  const cfg = readLocalConfig();
  const repo = (process.env.JIZHANG_GITHUB_REPO || cfg.repo || DEFAULT_REPO).trim();
  const filePath = (process.env.JIZHANG_LEDGER_PATH || cfg.path || DEFAULT_PATH).trim().replace(/^\/+/, '');
  const token = (process.env.JIZHANG_GITHUB_TOKEN || cfg.token || getGhCliToken()).trim();
  return { repo, filePath, token };
}

/* ---------------- 存储后端（GitHub 私有仓库 / 本地文件） ---------------- */

async function ghRequest(url, options) {
  const res = await fetch(url, options);
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch (e) {}
  return { status: res.status, ok: res.ok, json, text };
}

function ghHeaders(token) {
  return {
    'Authorization': 'Bearer ' + token,
    'Accept': 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
    'User-Agent': 'jizhang-mcp/1.0'
  };
}

async function loadLedger() {
  if (LOCAL_FILE) {
    if (!fs.existsSync(LOCAL_FILE)) return { state: J.emptyState(), sha: '' };
    const raw = JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
    return { state: J.migrate(raw), sha: '' };
  }
  const { repo, filePath, token } = getSyncConfig();
  if (!token) {
    throw new Error('未找到 GitHub Token：请设置 JIZHANG_GITHUB_TOKEN，或在 ~/.jizhang-mcp.json 配置，或运行 gh auth login。');
  }
  const url = `https://api.github.com/repos/${repo}/contents/${filePath}?_t=${Date.now()}`;
  const res = await ghRequest(url, { method: 'GET', headers: ghHeaders(token) });
  if (res.status === 404) return { state: J.emptyState(), sha: '' };
  if (!res.ok) throw new Error(`读取私有仓库失败（HTTP ${res.status}）：${(res.json && res.json.message) || res.text}`);
  const decoded = Buffer.from(String((res.json && res.json.content) || '').replace(/\s+/g, ''), 'base64').toString('utf8');
  return { state: J.migrate(JSON.parse(decoded)), sha: (res.json && res.json.sha) || '' };
}

async function saveLedger(state, sha, commitMsg) {
  state.updatedAt = Date.now();
  if (LOCAL_FILE) {
    fs.mkdirSync(path.dirname(path.resolve(LOCAL_FILE)), { recursive: true });
    fs.writeFileSync(LOCAL_FILE, JSON.stringify(state, null, 2), 'utf8');
    return { sha: '' };
  }
  const { repo, filePath, token } = getSyncConfig();
  if (!token) throw new Error('缺少 GitHub Token，无法保存账本。');
  const url = `https://api.github.com/repos/${repo}/contents/${filePath}`;
  const putOnce = async (curState, curSha, msg) => {
    const body = {
      message: msg || `mcp update ${new Date().toISOString().slice(0, 19)}`,
      content: Buffer.from(JSON.stringify(curState, null, 2), 'utf8').toString('base64')
    };
    if (curSha) body.sha = curSha;
    return ghRequest(url, { method: 'PUT', headers: ghHeaders(token), body: JSON.stringify(body) });
  };
  let res = await putOnce(state, sha, commitMsg);
  if (res.status === 409) {
    const latest = await loadLedger();
    const merged = J.syncMerge(state, latest.state);
    res = await putOnce(merged, latest.sha, (commitMsg || 'mcp update') + ' (merge)');
  }
  if (!res.ok) throw new Error(`写入私有仓库失败（HTTP ${res.status}）：${(res.json && res.json.message) || res.text}`);
  return { sha: (res.json && res.json.content && res.json.content.sha) || '' };
}

/* ---------------- 参数校验辅助 ---------------- */

function assertAmount(v, label) {
  const n = J.round2(Number(v));
  if (!isFinite(n) || n <= 0 || n > MAX_AMOUNT) {
    throw new Error(`${label || '金额'} 必须大于 0 且不超过 ${MAX_AMOUNT}`);
  }
  return n;
}

function assertDate(v) {
  const s = v ? String(v).trim() : J.todayStr();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('日期格式必须为 YYYY-MM-DD');
  return s;
}

function assertYM(v) {
  const s = v ? String(v).trim() : J.ymOf(J.todayStr());
  if (!/^\d{4}-\d{2}$/.test(s)) throw new Error('月份格式必须为 YYYY-MM');
  return s;
}

function clipStr(v, maxLen) {
  return String(v || '').trim().slice(0, maxLen || 60);
}

function findCard(state, cardId, cardName) {
  if (cardId) return J.cardOf(state, cardId);
  if (cardName) {
    const target = String(cardName).trim().toLowerCase();
    return (state.cards || []).find(c => String(c.name || '').trim().toLowerCase() === target) || null;
  }
  return null;
}

function findWish(state, wishId, wishName) {
  if (wishId) return J.wishOf(state, wishId);
  if (wishName) {
    const target = String(wishName).trim().toLowerCase();
    return (state.wishes || []).find(w => !w.boughtAt && String(w.name || '').trim().toLowerCase() === target) || null;
  }
  return (state.wishes || []).find(w => !w.boughtAt) || null;
}

/* ---------------- MCP 工具定义 ---------------- */

const TOOLS = [
  {
    name: 'get_month_summary',
    description: '查询某个月份（默认本月）的生活费汇总、预算剩余、每日可用、三大类分布、消费排行、待扣订阅、储值卡余额及心愿单进度。',
    inputSchema: {
      type: 'object',
      properties: {
        ym: { type: 'string', description: '月份 YYYY-MM，留空表示本月' }
      }
    }
  },
  {
    name: 'list_transactions',
    description: '查询某个月份的账单明细列表（包含普通生活费、储值卡充值和标明不计生活费的储值卡刷卡消费）。',
    inputSchema: {
      type: 'object',
      properties: {
        ym: { type: 'string', description: '月份 YYYY-MM，留空表示本月' },
        group: { type: 'string', enum: ['food', 'life', 'game'], description: '按三大类筛选（可选）' },
        keyword: { type: 'string', description: '按备注关键词筛选（可选）' },
        include_card_spend: { type: 'boolean', description: '是否包含不计生活费的储值卡刷卡记录，默认 true' }
      }
    }
  },
  {
    name: 'quick_add',
    description: '用自然语言快速记账（支持自动拆单、三大类归类、储值卡充值计入生活费、储值卡刷卡记账单不扣生活费、心愿单添加与攒钱）。例如「晚饭 35 奶茶 12」或「校园卡 充值 200」或「校园卡 食堂 15」。',
    inputSchema: {
      type: 'object',
      required: ['text'],
      properties: {
        text: { type: 'string', description: '自然语言记账内容，如「晚饭 35 零食 12」' },
        date: { type: 'string', description: '记账日期 YYYY-MM-DD，默认今天' }
      }
    }
  },
  {
    name: 'add_transaction',
    description: '精确添加一笔账单。默认记为生活费；若指定 card_name/card_id（如校园卡），则记为储值卡刷卡消费（显示在账单里并扣卡余额，但不重复扣本月生活费）。',
    inputSchema: {
      type: 'object',
      required: ['amount', 'note'],
      properties: {
        amount: { type: 'number', description: '金额（元，大于 0）' },
        note: { type: 'string', description: '备注，如「KFC」「地铁」「食堂」' },
        group: { type: 'string', enum: ['food', 'life', 'game'], description: '大类（可选，不填自动识别）' },
        date: { type: 'string', description: '日期 YYYY-MM-DD，默认今天' },
        card_name: { type: 'string', description: '若使用储值卡刷卡，填卡片名如「校园卡」（可选）' },
        card_id: { type: 'string', description: '储值卡 ID（可选）' }
      }
    }
  },
  {
    name: 'card_recharge',
    description: '给指定储值卡充值（如校园卡）：增加卡内余额，并同时计入当月生活费。',
    inputSchema: {
      type: 'object',
      required: ['amount'],
      properties: {
        card_name: { type: 'string', description: '卡片名，如「校园卡」' },
        card_id: { type: 'string', description: '卡片 ID（与 card_name 二选一）' },
        amount: { type: 'number', description: '充值金额（元）' },
        date: { type: 'string', description: '日期 YYYY-MM-DD，默认今天' },
        note: { type: 'string', description: '备注（可选）' }
      }
    }
  },
  {
    name: 'card_reconcile',
    description: '校准储值卡实际余额：直接对平卡内余额，不重复计入生活费。',
    inputSchema: {
      type: 'object',
      required: ['actual_balance'],
      properties: {
        card_name: { type: 'string', description: '卡片名，如「校园卡」' },
        card_id: { type: 'string', description: '卡片 ID（与 card_name 二选一）' },
        actual_balance: { type: 'number', description: '卡内当前实际余额（元，>= 0）' },
        date: { type: 'string', description: '日期 YYYY-MM-DD，默认今天' }
      }
    }
  },
  {
    name: 'update_transaction',
    description: '修改单笔已有账单的金额、大类、备注或日期（自动同步关联储值卡余额）。',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'string', description: '账单 ID（可先通过 list_transactions 获取）' },
        amount: { type: 'number', description: '新金额（可选）' },
        group: { type: 'string', enum: ['food', 'life', 'game'], description: '新大类（可选）' },
        note: { type: 'string', description: '新备注（可选）' },
        date: { type: 'string', description: '新日期 YYYY-MM-DD（可选）' }
      }
    }
  },
  {
    name: 'delete_transaction',
    description: '删除单笔账单（需显式传入 confirm: true 才会执行，自动退回或扣回关联储值卡余额）。',
    inputSchema: {
      type: 'object',
      required: ['id', 'confirm'],
      properties: {
        id: { type: 'string', description: '要删除的账单 ID' },
        confirm: { type: 'boolean', description: '安全确认开关，必须为 true 才会执行删除' }
      }
    }
  },
  {
    name: 'wish_save',
    description: '给心愿单攒一笔钱，或将某月未用完的生活费结余转入心愿单（超额绝不倒扣）。',
    inputSchema: {
      type: 'object',
      properties: {
        wish_name: { type: 'string', description: '心愿名称（留空默认首个进行中的心愿）' },
        wish_id: { type: 'string', description: '心愿 ID（可选）' },
        amount: { type: 'number', description: '手动存入金额（当 from_month_surplus 为 false 时必填）' },
        from_month_surplus: { type: 'boolean', description: '是否将某月剩余生活费一键转入心愿单' },
        ym: { type: 'string', description: '结余月份 YYYY-MM（配合 from_month_surplus 使用，默认本月）' },
        note: { type: 'string', description: '备注（可选）' }
      }
    }
  }
];

/* ---------------- 工具执行逻辑 ---------------- */

async function callTool(name, args) {
  const a = args || {};
  if (name === 'get_month_summary') {
    const ym = assertYM(a.ym);
    const { state } = await loadLedger();
    const bs = J.budgetStats(state, ym);
    const st = bs.stats;
    return {
      ym,
      label: bs.label,
      budget: bs.budget,
      livingSpent: bs.spent,
      remaining: bs.remaining,
      dailyAvailable: bs.remaining > 0 ? bs.dailyAvailable : 0,
      daysLeft: bs.daysLeft,
      pendingSubscriptions: bs.pendingSub,
      bigTotal: st.bigTotal,
      bigCount: (st.bigItems || []).length,
      cardSpendTotal: st.cardSpendTotal,
      cardSpendCount: st.cardSpendCount,
      byGroup: st.byGroup,
      topNotes: (st.byNote || []).slice(0, 8),
      cards: (state.cards || []).map(c => ({ id: c.id, name: c.name, balance: c.balance, defaultGroup: c.defaultGroup })),
      wishes: (state.wishes || []).filter(w => !w.boughtAt).map(w => ({ id: w.id, name: w.name, saved: w.saved, target: w.target })),
      surplusAvailableForWish: J.monthSurplus(state, ym),
      summaryText: st.text
    };
  }

  if (name === 'list_transactions') {
    const ym = assertYM(a.ym);
    const includeCardSpend = a.include_card_spend !== false;
    const kw = clipStr(a.keyword, 40).toLowerCase();
    const { state } = await loadLedger();
    let list = J.txOfMonth(state.tx, ym).slice().sort((x, y) => {
      if (x.date !== y.date) return x.date < y.date ? 1 : -1;
      return (y.at || 0) - (x.at || 0);
    });
    if (!includeCardSpend) list = list.filter(J.isLivingTx);
    if (a.group) list = list.filter(t => J.groupOfTx(t) === a.group);
    if (kw) list = list.filter(t => J.displayNote(t).toLowerCase().includes(kw));
    return {
      ym,
      count: list.length,
      livingTotal: J.round2(list.filter(J.isLivingTx).reduce((s, t) => s + (Number(t.amount) || 0), 0)),
      bigTotal: J.round2(list.filter(t => t.big && !t.cardSpend).reduce((s, t) => s + (Number(t.amount) || 0), 0)),
      cardSpendTotal: J.round2(list.filter(t => t.cardSpend).reduce((s, t) => s + (Number(t.amount) || 0), 0)),
      items: list.map(t => ({
        id: t.id,
        date: t.date,
        amount: t.amount,
        group: J.groupOfTx(t),
        groupName: J.groupOf(J.groupOfTx(t)).name,
        note: J.displayNote(t),
        cardSpend: !!t.cardSpend,
        countsInLivingExpense: J.isLivingTx(t),
        cardName: t.cardId ? ((J.cardOf(state, t.cardId) || {}).name || '') : (t.rechargeCardId ? ((J.cardOf(state, t.rechargeCardId) || {}).name || '') : ''),
        big: !!t.big
      }))
    };
  }

  if (name === 'quick_add') {
    const raw = clipStr(a.text, 300);
    if (!raw) throw new Error('text 不能为空');
    const dt = assertDate(a.date);
    const { state, sha } = await loadLedger();
    const items = J.parseQuickInput(raw, {
      bigThreshold: state.settings.bigThreshold || 500,
      cards: state.cards || [],
      wishes: state.wishes || []
    });
    if (!items.length) throw new Error('未识别出有效金额，例如「晚饭 35 零食 12」');
    const results = [];
    const now = Date.now();
    items.forEach((it, idx) => {
      assertAmount(it.amount, it.note || it.name || '金额');
      if (it.kind === 'wish-add') {
        const w = J.addWish(state, { name: it.name, target: it.amount, group: it.group, date: dt });
        results.push({ kind: 'wish-add', id: w.id, name: w.name, target: w.target });
      } else if (it.kind === 'wish-save') {
        const r = J.saveToWish(state, it.wishId, it.amount, dt, it.note);
        results.push({ kind: 'wish-save', wish: r.wish.name, amount: r.amount, saved: r.wish.saved, target: r.wish.target });
      } else if (it.kind === 'recharge') {
        const r = J.rechargeCard(state, it.cardId, it.amount, dt, it.note);
        results.push({ kind: 'recharge', card: r.card.name, amount: r.amount, balance: r.card.balance, txId: r.tx.id, countsInLivingExpense: true });
      } else if (it.kind === 'card-spend') {
        const r = J.spendCard(state, it.cardId, it.amount, dt, it.note, { group: it.group });
        results.push({ kind: 'card-spend', card: r.card.name, note: r.tx.note, amount: r.amount, balance: r.card.balance, txId: r.tx.id, countsInLivingExpense: false });
      } else {
        const tx = {
          id: J.uid() + idx,
          date: dt,
          amount: it.amount,
          group: it.group,
          note: it.note,
          big: !!it.big,
          at: now + idx
        };
        state.tx.push(tx);
        results.push({ kind: 'tx', txId: tx.id, group: tx.group, note: tx.note, amount: tx.amount, big: !!tx.big, countsInLivingExpense: J.isLivingTx(tx) });
      }
    });
    await saveLedger(state, sha, `mcp quick_add: ${raw.slice(0, 40)}`);
    const bs = J.budgetStats(state, J.ymOf(dt));
    return { ok: true, added: results, monthLivingSpent: bs.spent, monthRemaining: bs.remaining };
  }

  if (name === 'add_transaction') {
    const amt = assertAmount(a.amount, '金额');
    const note = clipStr(a.note, 60);
    if (!note) throw new Error('note 不能为空');
    const dt = assertDate(a.date);
    const { state, sha } = await loadLedger();
    const card = (a.card_id || a.card_name) ? findCard(state, a.card_id, a.card_name) : null;
    if ((a.card_id || a.card_name) && !card) throw new Error(`未找到储值卡：${a.card_name || a.card_id}`);
    if (card) {
      const sp = J.spendCard(state, card.id, amt, dt, note, { group: a.group });
      await saveLedger(state, sha, `mcp card_spend: ${card.name} ${note} ${amt}`);
      return { ok: true, txId: sp.tx.id, card: card.name, balance: card.balance, amount: amt, note: sp.tx.note, countsInLivingExpense: false };
    }
    const group = (a.group === 'food' || a.group === 'life' || a.group === 'game') ? a.group : J.classifyGroup(note, 'life');
    const th = state.settings.bigThreshold || 500;
    const tx = { id: J.uid(), date: dt, amount: amt, group, note, big: amt >= th, at: Date.now() };
    state.tx.push(tx);
    await saveLedger(state, sha, `mcp add_tx: ${note} ${amt}`);
    const bs = J.budgetStats(state, J.ymOf(dt));
    return { ok: true, txId: tx.id, group, note, amount: amt, big: !!tx.big, countsInLivingExpense: J.isLivingTx(tx), monthLivingSpent: bs.spent, monthRemaining: bs.remaining };
  }

  if (name === 'card_recharge') {
    const amt = assertAmount(a.amount, '充值金额');
    const dt = assertDate(a.date);
    const { state, sha } = await loadLedger();
    const card = findCard(state, a.card_id, a.card_name);
    if (!card) throw new Error(`未找到储值卡：${a.card_name || a.card_id || '未指定'}`);
    const r = J.rechargeCard(state, card.id, amt, dt, clipStr(a.note, 40) || '充值');
    await saveLedger(state, sha, `mcp recharge: ${card.name} ${amt}`);
    const bs = J.budgetStats(state, J.ymOf(dt));
    return { ok: true, card: card.name, amount: amt, balance: card.balance, txId: r.tx.id, countsInLivingExpense: true, monthRemaining: bs.remaining };
  }

  if (name === 'card_reconcile') {
    const actual = J.round2(Number(a.actual_balance));
    if (!isFinite(actual) || actual < 0 || actual > MAX_AMOUNT) throw new Error('actual_balance 必须为 >= 0 的有效数字');
    const dt = assertDate(a.date);
    const { state, sha } = await loadLedger();
    const card = findCard(state, a.card_id, a.card_name);
    if (!card) throw new Error(`未找到储值卡：${a.card_name || a.card_id || '未指定'}`);
    const r = J.reconcileCard(state, card.id, actual, { date: dt });
    await saveLedger(state, sha, `mcp reconcile: ${card.name} -> ${actual}`);
    return { ok: true, card: card.name, kind: r.kind, diff: r.diff, balance: card.balance, countsInLivingExpense: false };
  }

  if (name === 'update_transaction') {
    if (!a.id) throw new Error('缺少 id');
    const { state, sha } = await loadLedger();
    const t = state.tx.find(x => x.id === a.id);
    if (!t) throw new Error(`未找到账单 ID：${a.id}`);
    const oldAmt = Number(t.amount) || 0;
    const newAmt = a.amount != null ? assertAmount(a.amount, '金额') : oldAmt;
    if (t.rechargeCardId) J.adjustCardForRechargeTx(state, t.rechargeCardId, oldAmt, newAmt, t.id);
    else if (t.cardId) J.adjustCardForTx(state, t.cardId, oldAmt, t.cardId, newAmt);
    t.amount = newAmt;
    if (a.group === 'food' || a.group === 'life' || a.group === 'game') t.group = a.group;
    if (a.note != null) t.note = clipStr(a.note, 60) || t.note;
    if (a.date != null) t.date = assertDate(a.date);
    t.updatedAt = Date.now();
    await saveLedger(state, sha, `mcp update_tx: ${t.id}`);
    return { ok: true, tx: { id: t.id, date: t.date, amount: t.amount, group: t.group, note: t.note, cardSpend: !!t.cardSpend } };
  }

  if (name === 'delete_transaction') {
    if (!a.id) throw new Error('缺少 id');
    if (a.confirm !== true) {
      throw new Error('安全拦截：删除账单需要显式传入 confirm: true。请先确认账单 ID 与内容。');
    }
    const { state, sha } = await loadLedger();
    const t = state.tx.find(x => x.id === a.id);
    if (!t) throw new Error(`未找到账单 ID：${a.id}`);
    if (t.rechargeCardId) J.adjustCardForRechargeTx(state, t.rechargeCardId, Number(t.amount) || 0, 0, t.id);
    else if (t.cardId) J.adjustCardForTx(state, t.cardId, Number(t.amount) || 0, null, 0);
    state.tx = state.tx.filter(x => x.id !== a.id);
    state.deletedIds[a.id] = Date.now();
    await saveLedger(state, sha, `mcp delete_tx: ${a.id}`);
    return { ok: true, deletedId: a.id, note: J.displayNote(t), amount: t.amount };
  }

  if (name === 'wish_save') {
    const { state, sha } = await loadLedger();
    const w = findWish(state, a.wish_id, a.wish_name);
    if (!w) throw new Error('未找到进行中的心愿');
    if (a.from_month_surplus) {
      const ym = assertYM(a.ym);
      const r = J.transferSurplusToWish(state, ym, w.id, { note: clipStr(a.note, 40) || undefined });
      if (!r.ok) return { ok: false, reason: '该月暂无可转入的剩余生活费（超额不扣）', wish: w.name, saved: w.saved, target: w.target };
      await saveLedger(state, sha, `mcp wish_surplus: ${ym} -> ${w.name}`);
      return { ok: true, wish: w.name, deposited: r.amount, saved: w.saved, target: w.target };
    }
    const amt = assertAmount(a.amount, '攒钱金额');
    const r = J.saveToWish(state, w.id, amt, J.todayStr(), clipStr(a.note, 40) || '攒一笔');
    await saveLedger(state, sha, `mcp wish_save: ${w.name} +${amt}`);
    return { ok: true, wish: w.name, deposited: r.amount, saved: w.saved, target: w.target };
  }

  throw new Error(`未知工具：${name}`);
}

/* ---------------- JSON-RPC 2.0 over stdio ---------------- */

function writeMsg(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

async function handleMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  const id = msg.id;
  const method = msg.method;
  // Notification (no id)
  if (id === undefined || id === null) return;

  try {
    if (method === 'initialize') {
      const clientVer = (msg.params && msg.params.protocolVersion) || '2024-11-05';
      return writeMsg({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: clientVer,
          capabilities: { tools: {} },
          serverInfo: { name: 'jizhang-mcp', version: '1.0.0' },
          instructions: SERVER_INSTRUCTIONS
        }
      });
    }
    if (method === 'ping') {
      return writeMsg({ jsonrpc: '2.0', id, result: {} });
    }
    if (method === 'tools/list') {
      return writeMsg({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    }
    if (method === 'tools/call') {
      const params = msg.params || {};
      const data = await callTool(params.name, params.arguments || {});
      return writeMsg({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }]
        }
      });
    }
    return writeMsg({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` }
    });
  } catch (err) {
    return writeMsg({
      jsonrpc: '2.0',
      id,
      result: {
        isError: true,
        content: [{ type: 'text', text: String((err && err.message) || err) }]
      }
    });
  }
}

let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  buf += chunk;
  let nl;
  while ((nl = buf.indexOf('\n')) !== -1) {
    const line = buf.slice(0, nl).trim();
    buf = buf.slice(nl + 1);
    if (!line) continue;
    try {
      const msg = JSON.parse(line);
      handleMessage(msg);
    } catch (e) {
      writeMsg({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    }
  }
});

process.stdin.on('end', () => process.exit(0));
