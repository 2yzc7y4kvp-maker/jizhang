/* core.js 的断言测试：node test/core.test.js */
const J = require('../src/core.js');

let pass = 0, fail = 0;
const near = (a, b, eps = 0.02) => Math.abs(a - b) <= eps;

function eq(name, got, want) {
  if (got === want) { pass++; return; }
  fail++;
  console.log('✗ ' + name + '\n   got: ' + JSON.stringify(got) + '\n  want: ' + JSON.stringify(want));
}
function close(name, got, want, eps) {
  if (near(got, want, eps)) { pass++; return; }
  fail++;
  console.log('✗ ' + name + '\n   got: ' + got + '\n  want: ' + want);
}
function ok(name, cond) {
  if (cond) { pass++; return; }
  fail++;
  console.log('✗ ' + name);
}

/* ---------- 日期 ---------- */
eq('月末夹紧', J.addMonthsClamped('2025-01-31', 1), '2025-02-28');
eq('闰年夹紧', J.addMonthsClamped('2024-01-31', 1), '2024-02-29');
eq('跨年', J.addMonthsClamped('2025-12-15', 1), '2026-01-15');
eq('日号保持', J.addMonthsClamped('2025-01-31', 2), '2025-03-31');
eq('加一天', J.addDays('2025-02-28', 1), '2025-03-01');
eq('月范围', J.monthRange('2025-02').days, 28);
eq('下月一号', J.monthRange('2025-12').nextFirst, '2026-01-01');

/* ---------- 订阅摊销 ---------- */
const monthly = { id: 's1', name: '音乐', amount: 15, cycle: 'monthly', start: '2025-01-01', pay: 'wechat' };
close('月度整月', J.subShare(monthly, '2025-03'), 15);

const quarterly = { id: 's2', name: '季度', amount: 300, cycle: 'quarterly', start: '2025-01-10', pay: 'alipay' };
close('季度 1 月按天', J.subShare(quarterly, '2025-01'), 300 * 22 / 90);
close('季度 2 月', J.subShare(quarterly, '2025-02'), 300 * 28 / 90);
close('季度首月前为 0', J.subShare(quarterly, '2024-12'), 0);
let yearSum = 0;
for (let i = 1; i <= 12; i++) yearSum += J.subShare(quarterly, '2025-' + String(i).padStart(2, '0'));
close('季度全年摊完≈1170', yearSum, 1170, 1);

const yearly = { id: 's3', name: '年费', amount: 168, cycle: 'yearly', start: '2025-03-15', pay: 'icbc' };
close('年费 3 月只摊 17 天', J.subShare(yearly, '2025-03'), 168 * 17 / 365);
close('年费 2026-02 整月', J.subShare(yearly, '2026-02'), 168 * 28 / 365);
/* 2026-03 横跨两个年费周期：3/15 起进入第二年，所以 3 月仍是整月天数 */
close('年费跨周期月份仍按天摊', J.subShare(yearly, '2026-03'), 168 * 31 / 365);
close('年费第 12 个月还有', J.subShare(yearly, '2026-02') > 0 ? 1 : 0, 1);
close('未开始之前为 0', J.subShare(yearly, '2025-02'), 0);

const canceled = { id: 's4', name: '退订', amount: 30, cycle: 'monthly', start: '2025-01-01', endDate: '2025-03-15', pay: 'wechat' };
close('取消后不再摊', J.subShare(canceled, '2025-03'), 30 * 15 / 31);
close('取消次月为 0', J.subShare(canceled, '2025-04'), 0);

const future = { id: 's5', name: '未来', amount: 10, cycle: 'monthly', start: '2026-05-01', pay: 'wechat' };
close('未开始的月份为 0', J.subShare(future, '2026-01'), 0);

/* ---------- 扣款日 ---------- */
eq('年费扣款月', J.subCharge(yearly, '2025-03').amount, 168);
eq('非扣款月', J.subCharge(yearly, '2025-04'), null);
eq('次年同月再扣', J.subCharge(yearly, '2026-03').amount, 168);
eq('取消后不扣', J.subCharge(canceled, '2025-04'), null);
eq('下次扣款', J.nextBill(monthly, '2025-03-20'), '2025-04-01');
eq('下次扣款跨年', J.nextBill(yearly, '2025-03-20'), '2026-03-15');
eq('结束后无下次', J.nextBill(canceled, '2025-03-20'), null);

/* ---------- 月度统计 ---------- */
function st(tx, subs) {
  return J.migrate({ tx, subs, settings: { bigThreshold: 500 } });
}
const state = st([
  { id: 'a', date: '2025-11-03', amount: 32, cat: 'food', pay: 'alipay', note: '午饭', big: false },
  { id: 'b', date: '2025-11-10', amount: 699, cat: 'digital', pay: 'icbc', note: '内存条 32G', big: true },
  { id: 'c', date: '2025-11-18', amount: 894, cat: 'game', pay: 'alipay', note: '三个 3A', big: true }
], [Object.assign({}, yearly, { start: '2025-03-15' })]);

const s = J.monthStats(state, '2025-11', '2025-12-05');
close('11 月生活费流水不含大额', s.txTotal, 32);
close('11 月订阅均摊独立统计', s.subTotal, 168 * 30 / 365);
close('11 月生活费合计不含大额与订阅', s.total, 32);
close('11 月大额独立汇总', s.bigTotal, 1593);
eq('三大类只统计生活费：饮食 32', s.byGroup.find(g => g.key === 'food').amount, 32);
eq('三大类不含大额：生活 0', s.byGroup.find(g => g.key === 'life').amount, 0);
eq('三大类不含大额：游戏 0', s.byGroup.find(g => g.key === 'game').amount, 0);
eq('大额笔数', s.bigItems.length, 2);
eq('大额排序', s.bigItems[0].amount, 894);
eq('无历史时不报总量异常', s.anomalies.filter(a => a.kind === 'up').length, 0);
ok('总结文字有多行', s.text.split('\n').length >= 3);
ok('总结文字注明大额与订阅不计入生活费', s.text.includes('不计入生活费') && s.text.includes('大额特别支出'));

/* 历史异常（按日常生活费口径对比） */
const old = [];
for (let m = 7; m <= 9; m++) {
  old.push({ id: 'x' + m, date: '2025-0' + m + '-05', amount: 400, cat: 'food', pay: 'wechat', note: '', big: false });
}
old.push({ id: 'y1', date: '2025-08-06', amount: 100, cat: 'traffic', pay: 'wechat', note: '', big: false });
old.push({ id: 'y2', date: '2025-09-06', amount: 100, cat: 'traffic', pay: 'wechat', note: '', big: false });
old.push({ id: 'y3', date: '2025-07-06', amount: 100, cat: 'traffic', pay: 'wechat', note: '', big: false });
const highCur = [
  { id: 'h1', date: '2025-11-05', amount: 450, group: 'food', note: '聚餐', big: false },
  { id: 'h2', date: '2025-11-09', amount: 450, group: 'life', note: '购物', big: false },
  { id: 'h3', date: '2025-11-12', amount: 900, group: 'game', note: '主机', big: true }
];
const s2 = J.monthStats(st(old.concat(highCur), state.subs), '2025-11', '2025-12-05');
ok('高于均值报警（仅按生活费 900 vs 均值 500）', s2.anomalies.some(a => a.kind === 'up'));
ok('差值算对', s2.deltaPct === 80);
ok('按备注排行只含生活费不含大额主机', s2.byNote.length === 2 && !s2.byNote.some(n => n.name === '主机'));
eq('旧数据无备注时保留分类名展示', J.displayNote({ cat: 'food', note: '' }), '餐饮');
eq('有备注时优先展示备注', J.displayNote({ cat: 'other', note: 'kfc' }), 'kfc');

/* 当前月日均只用已过天数 */
const cur = J.monthStats(st([
  { id: 'z', date: '2025-12-01', amount: 310, cat: 'food', pay: 'wechat', note: '', big: false }
], []), '2025-12', '2025-12-05');
eq('当前月日均', cur.daily, 62);

/* ---------- 月份列表 / 指纹 ---------- */
const mlist = J.monthsWithData(state, '2025-12-05');
eq('最新有流水月在最前', mlist[0], '2025-11');
ok('包含有流水的 11 月', mlist.includes('2025-11'));
eq('纯订阅无流水月不混入生活费月份', mlist.includes('2025-03'), false);

const sig1 = J.signature(state, '2025-11');
state.tx[0].amount = 40;
const sig2 = J.signature(state, '2025-11');
ok('改金额指纹变化', sig1 !== sig2);
eq('指纹稳定', J.signature(state, '2025-11'), J.signature(state, '2025-11'));

/* ---------- 数字格式 ---------- */
eq('千分位', J.money(1234567.891), '1,234,567.89');
eq('整数', J.money(500), '500.00');
eq('短格式', J.moneyShort(500), '500');
eq('零', J.money(0), '0.00');
eq('月名', J.ymLabel('2025-03'), '2025年3月');

/* ---------- 预算与快速记账自动归类 ---------- */
const q1 = J.parseQuickInput('晚饭 35 零食 12', { bigThreshold: 500 });
eq('多笔自动拆单数量', q1.length, 2);
eq('拆单第一笔名称', q1[0].note, '晚饭');
eq('拆单第一笔金额', q1[0].amount, 35);
eq('晚饭自动归为饮食', q1[0].group, 'food');
eq('零食自动归为饮食', q1[1].group, 'food');
eq('拆单第二笔金额', q1[1].amount, 12);

const qKfc = J.parseQuickInput('kfc 50', { bigThreshold: 500 });
eq('kfc 50 记为备注 kfc 且归为饮食', qKfc.length === 1 && qKfc[0].note === 'kfc' && qKfc[0].amount === 50 && qKfc[0].group === 'food', true);

const qMix = J.parseQuickInput('steam 198 地铁 6 奶茶 15', { bigThreshold: 500 });
eq('混合拆单 3 笔', qMix.length, 3);
eq('steam 自动归为游戏', qMix[0].group, 'game');
eq('地铁自动归为生活', qMix[1].group, 'life');
eq('奶茶自动归为饮食', qMix[2].group, 'food');

const qPs5 = J.parseQuickInput('ps5 300', { bigThreshold: 500 });
eq('ps5 300 不误拆数字且归为游戏', qPs5.length === 1 && qPs5[0].note === 'ps5' && qPs5[0].amount === 300 && qPs5[0].group === 'game', true);

const qExp = J.parseQuickInput('游戏 买皮肤 68', { bigThreshold: 500 });
eq('显式大类前缀归类', qExp.length === 1 && qExp[0].note === '买皮肤' && qExp[0].group === 'game' && qExp[0].amount === 68, true);

const q3 = J.parseQuickInput('耳机899', { bigThreshold: 500 });
eq('大额自动标记', q3[0].big, true);
eq('耳机自动归为生活', q3[0].group, 'life');

const noteMergeState = J.migrate({
  tx: [
    { id: 'n1', date: '2026-12-10', amount: 50, note: 'kfc' },
    { id: 'n2', date: '2026-12-11', amount: 35, note: 'KFC' }
  ],
  subs: []
});
const noteMergeStats = J.monthStats(noteMergeState, '2026-12', '2026-12-20');
eq('同名备注大小写合并汇总', noteMergeStats.byNote.length === 1 && noteMergeStats.byNote[0].amount === 85 && noteMergeStats.byNote[0].count === 2, true);
eq('旧无 group 数据按备注自动归类为饮食', J.groupOfTx({ note: 'kfc' }), 'food');

const bState = J.migrate({
  tx: [{ id: 'b1', date: '2026-12-19', amount: 2245.39, group: 'food', note: '餐饮' }],
  subs: [
    { id: 'bs1', name: '未来扣款', amount: 30, cycle: 'monthly', start: '2026-12-25' },
    { id: 'bs2', name: '已扣款', amount: 20, cycle: 'monthly', start: '2026-12-05' }
  ],
  settings: { monthlyBudget: 2500, kfcPrice: 35, bigThreshold: 500 }
});
eq('本月待扣订阅只算未来扣款日', J.pendingSubs(bState, '2026-12', '2026-12-20'), 30);
const bStats = J.budgetStats(bState, '2026-12', '2026-12-20');
eq('剩余天数不含当天', bStats.daysLeft, 11);
eq('KFC 单价默认', bStats.kfcPrice, 35);
close('预算已用只算生活费不含订阅', bStats.spent, 2245.39);
close('预算剩余=预算-生活费', bStats.remaining, 2500 - 2245.39);
close('每日可用=剩余/不含今天的剩余天数', bStats.dailyAvailable, (2500 - 2245.39) / 11);
const bLastDay = J.budgetStats(bState, '2026-12', '2026-12-31');
eq('月底最后一天剩余天数为 0 且每日可用不除零', bLastDay.daysLeft === 0 && near(bLastDay.dailyAvailable, 2500 - 2245.39), true);

/* ---------- 储值卡（校园卡机制：充值计入生活费，刷卡/校准只扣余额不重复计入） ---------- */
eq('未建卡时校园卡充值自动归为饮食而非游戏', J.classifyGroup('校园卡充值'), 'food');
eq('未建卡时话费充值自动归为生活而非游戏', J.classifyGroup('话费充值'), 'life');

const cState = J.migrate({
  tx: [],
  subs: [],
  cards: [{ id: 'c1', name: '校园卡', balance: 200, defaultGroup: 'food', recharges: [], spends: [] }]
});
const rcRes = J.rechargeCard(cState, 'c1', 300, '2026-12-23', '微信转入');
eq('储值卡充值加余额', cState.cards[0].balance, 500);
eq('储值卡充值计入生活费流水', cState.tx.length === 1 && cState.tx[0].amount === 300 && cState.tx[0].group === 'food' && cState.tx[0].rechargeCardId === 'c1', true);
eq('储值卡充值计入月度生活费统计', J.monthStats(cState, '2026-12', '2026-12-23').total, 300);

J.adjustCardForRechargeTx(cState, 'c1', 300, 350, rcRes.tx.id);
eq('修改充值流水金额同步调卡余额', cState.cards[0].balance, 550);
J.adjustCardForRechargeTx(cState, 'c1', 350, 300, rcRes.tx.id);
eq('回调充值金额余额恢复 500', cState.cards[0].balance, 500);

const qcRec = J.parseQuickInput('校园卡 充值 200', { cards: cState.cards });
eq('快速记账识别储值卡充值', qcRec.length === 1 && qcRec[0].kind === 'recharge' && qcRec[0].cardId === 'c1' && qcRec[0].amount === 200 && qcRec[0].group === 'food', true);

const qcRec2 = J.parseQuickInput('充校园卡 100', { cards: cState.cards });
eq('快速记账识别前置充字', qcRec2.length === 1 && qcRec2[0].kind === 'recharge' && qcRec2[0].amount === 100, true);

const qcSpend = J.parseQuickInput('校园卡 食堂 15', { cards: cState.cards });
eq('快速记账识别刷卡消费为 card-spend', qcSpend.length === 1 && qcSpend[0].kind === 'card-spend' && qcSpend[0].cardId === 'c1' && qcSpend[0].note === '食堂', true);

const qcAlias = J.parseQuickInput('饭卡 12', { cards: cState.cards });
eq('饭卡别名匹配校园卡为 card-spend', qcAlias.length === 1 && qcAlias[0].kind === 'card-spend' && qcAlias[0].cardId === 'c1' && qcAlias[0].amount === 12, true);

J.spendCard(cState, 'c1', 15, '2026-12-23', '食堂');
eq('刷卡记入账单、扣卡余额且不重复计生活费', cState.cards[0].balance === 485 && cState.tx.length === 2 && cState.tx[1].cardSpend === true && J.monthStats(cState, '2026-12', '2026-12-23').total === 300, true);
eq('月度统计单独记录刷卡总额且不计入预算已用', J.monthStats(cState, '2026-12', '2026-12-23').cardSpendTotal === 15 && J.budgetStats(cState, '2026-12', '2026-12-23').spent === 300, true);

const recSpend = J.reconcileCard(cState, 'c1', 440, { date: '2026-12-23' });
eq('校准余额少于账面时只扣卡余额不重复记生活费', recSpend.kind === 'spend' && recSpend.diff === 45 && cState.cards[0].balance === 440 && cState.tx.length === 2, true);

const recTopup = J.reconcileCard(cState, 'c1', 460, { date: '2026-12-23' });
eq('校准余额多于账面时调增余额不加生活费', recTopup.kind === 'topup' && recTopup.diff === 20 && cState.cards[0].balance === 460 && cState.tx.length === 2, true);

/* ---------- 双端同步合并（syncMerge） ---------- */
const syncNow = Date.now();
const mLocal = J.migrate({
  tx: [
    { id: 'tA', date: '2026-12-20', amount: 30, group: 'food', note: '手机记账', at: syncNow - 5000 },
    { id: 'tDel', date: '2026-12-20', amount: 20, group: 'life', note: '待删', at: syncNow - 6000 }
  ],
  deletedIds: {},
  updatedAt: syncNow - 5000
});
const mRemote = J.migrate({
  tx: [
    { id: 'tB', date: '2026-12-21', amount: 50, group: 'game', note: '电脑MCP记账', at: syncNow - 3000 }
  ],
  deletedIds: { tDel: syncNow - 2000 },
  updatedAt: syncNow - 2000
});
const merged = J.syncMerge(mLocal, mRemote);
eq('syncMerge 保留双端新增并尊重删除墓碑', merged.tx.length === 2 && merged.tx.some(x => x.id === 'tA') && merged.tx.some(x => x.id === 'tB') && !merged.tx.some(x => x.id === 'tDel'), true);

/* ---------- 心愿单 ---------- */
const wState = J.emptyState();
const w1 = J.addWish(wState, { name: 'iPhone Air', target: 5999, saved: 1000, group: 'life' });
eq('添加心愿成功', wState.wishes.length === 1 && w1.saved === 1000 && w1.target === 5999, true);
J.saveToWish(wState, w1.id, 500, '2026-12-23', '省下来的');
eq('心愿攒钱增加已攒金额', w1.saved, 1500);
eq('心愿攒钱不计入生活费流水', wState.tx.length, 0);
const ws = J.wishesSummary(wState);
eq('心愿汇总剩余金额', ws.totalRemain, 4499);

const qwAdd = J.parseQuickInput('心愿 iPhone Air 5999', { wishes: wState.wishes });
eq('快速记账识别添加心愿', qwAdd.length === 1 && qwAdd[0].kind === 'wish-add' && qwAdd[0].name === 'iPhone Air' && qwAdd[0].amount === 5999, true);

const qwSave = J.parseQuickInput('攒 iPhone Air 500', { wishes: wState.wishes });
eq('快速记账识别心愿攒钱', qwSave.length === 1 && qwSave[0].kind === 'wish-save' && qwSave[0].wishId === w1.id && qwSave[0].amount === 500, true);

J.buyWish(wState, w1.id, { date: '2026-12-23', amount: 5999 });
eq('买下心愿时补差额计入生活费（不按大额剔除）', !!w1.boughtAt && w1.topUpAmount === 4499 && wState.tx.length === 1 && wState.tx[0].amount === 4499 && wState.tx[0].big === false && J.monthStats(wState, '2026-12', '2026-12-23').total === 4499, true);

const wFull = J.addWish(wState, { name: 'AirPods', target: 999, saved: 1000, group: 'life' });
const buyFull = J.buyWish(wState, wFull.id, { date: '2026-12-23', amount: 999 });
eq('已攒够买下时补差为 0 且不记生活费', buyFull.topUp === 0 && buyFull.tx === null && wState.tx.length === 1, true);

/* ---------- 剩余生活费存心愿 & 超额不扣 ---------- */
const rState = J.migrate({
  tx: [
    { id: 'r1', date: '2026-10-10', amount: 2800, group: 'life', note: '超额月' },
    { id: 'r2', date: '2026-11-10', amount: 1800, group: 'food', note: '结余月' },
    { id: 'r3', date: '2026-12-10', amount: 1900, group: 'food', note: '本月' }
  ],
  subs: [],
  wishes: [{ id: 'rw1', name: 'iPhone Air', target: 5999, saved: 500, group: 'life', records: [] }],
  settings: { monthlyBudget: 2500, kfcPrice: 35, bigThreshold: 500 }
});
eq('超额月可转结余为 0', J.monthSurplus(rState, '2026-10', '2026-12-23'), 0);
eq('结余月可转结余 700', J.monthSurplus(rState, '2026-11', '2026-12-23'), 700);
const rolled = J.autoRolloverSurplus(rState, '2026-12-23');
eq('自动结转只转结余月 700 且超额月不倒扣', rolled.length === 1 && rolled[0].amount === 700 && rState.wishes[0].saved === 1200, true);
eq('已结转月份不重复结转', J.autoRolloverSurplus(rState, '2026-12-23').length, 0);
const curDep = J.transferSurplusToWish(rState, '2026-12', 'rw1', { today: '2026-12-23' });
eq('当月剩余 600 手动存入心愿单', curDep.ok && curDep.amount === 600 && rState.wishes[0].saved === 1800, true);
eq('当月存入后剩余可转为 0', J.monthSurplus(rState, '2026-12', '2026-12-23'), 0);

const updRec = J.updateWishRecord(rState, 'rw1', curDep.record.id, { amount: 400, date: '2026-12-22', note: '改成400' });
eq('修改心愿攒钱记录同步更新已攒总额与结余', updRec && rState.wishes[0].saved === 1600 && curDep.record.note === '改成400' && J.monthSurplus(rState, '2026-12', '2026-12-23') === 200, true);

const delRec = J.deleteWishRecord(rState, 'rw1', curDep.record.id);
eq('删除心愿攒钱记录同步扣回已攒总额并恢复可转结余', delRec && rState.wishes[0].saved === 1200 && J.monthSurplus(rState, '2026-12', '2026-12-23') === 600, true);

/* ---------- 储值卡大额充值仍计入生活费 & 识图 JSON 解析 ---------- */
const bigRecState = J.migrate({ cards: [{ id: 'cb1', name: '校园卡', balance: 0, defaultGroup: 'food', recharges: [], spends: [] }] });
J.rechargeCard(bigRecState, 'cb1', 600, '2026-12-23', '学期充值');
eq('储值卡充值 600 即使超阈值仍计入生活费', bigRecState.tx[0].big === false && J.monthStats(bigRecState, '2026-12', '2026-12-23').total === 600, true);

const visRaw = '```json\n{"items":[{"kind":"tx","amount":"34.50","note":"瑞幸咖啡","group":"food","date":"2027-01-01"},{"kind":"card-spend","amount":15,"note":"食堂","cardName":"校园卡","date":"2027-01-01"},{"kind":"tx","amount":899,"note":"降噪耳机","group":"life"},{"kind":"tx","amount":-5,"note":"无效"}]}\n```';
const visItems = J.parseVisionResult(visRaw, { today: '2027-01-01', bigThreshold: 500, cards: bigRecState.cards });
eq('识图解析过滤无效项并拆出 3 笔', visItems.length, 3);
eq('识图识别普通饮食', visItems[0].kind === 'tx' && visItems[0].amount === 34.5 && visItems[0].group === 'food', true);
eq('识图自动关联校园卡刷卡', visItems[1].kind === 'card-spend' && visItems[1].cardId === 'cb1' && visItems[1].amount === 15, true);
eq('识图大额项自动标 big 且不计生活费', visItems[2].big === true && J.isLivingTx(visItems[2]) === false, true);

/* ---------- 识图系统提示词：遵守用户给定的《月账》完整记账规则 ---------- */
const vp = J.visionSysPrompt({ today: '2027-01-01', bigThreshold: 500, cards: [{ name: '校园卡' }] });
ok('识图提示词包含三大类及各自例子', vp.includes('"food"=饮食（早午晚饭、外卖、食堂、奶茶、咖啡、零食、水果等）') && vp.includes('"life"=生活（交通、日用、超市、购物、数码、学习、房租等）') && vp.includes('"game"=游戏（Steam、主机、点卡、皮肤、氪金、加速器等）'));
ok('识图提示词要求备注写具体消费内容，KFC 50 归饮食备注 KFC', vp.includes('KFC 50 必须输出 group="food"、note="KFC"') && vp.includes('禁止写「其他」'));
ok('识图提示词：金额取最终实付，忽略支付渠道', vp.includes('最终实付金额') && vp.includes('不记录也不输出支付方式'));
ok('识图提示词：储值卡充值即使超过阈值仍计入生活费', vp.includes('即使单笔 ≥ ¥500') && vp.includes('kind="recharge"') && vp.includes('归入该卡默认大类'));
ok('识图提示词：储值卡刷卡记账单但不计入生活费', vp.includes('kind="card-spend"') && vp.includes('但不计入生活费（生活费只在充值那一次扣）'));
ok('识图提示词：普通消费达到大额阈值仍输出、由后台标大额剔除', vp.includes('普通消费单笔实付 ≥ ¥500（当前大额阈值）') && vp.includes('自动标为大额并排除在生活费外'));
ok('识图提示词：订阅独立管理不计入生活费、心愿攒钱等不输出', vp.includes('月度/季度/年度均独立管理，不计入生活费') && vp.includes('心愿单攒钱等非直接消费记录'));
ok('识图提示词：可用储值卡名和动态大额阈值生效', vp.includes('可用卡：校园卡') && J.visionSysPrompt({ today: '2027-01-01', bigThreshold: 300, cards: [] }).includes('¥300'));
ok('识图提示词：无日期按 today 补齐且多笔拆单', vp.includes('完全没日期填 2027-01-01') && vp.includes('逐笔拆成多个 items'));

console.log('\n' + pass + ' 通过, ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
