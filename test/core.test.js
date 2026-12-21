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
close('11 月流水', s.txTotal, 1625);
close('11 月订阅均摊', s.subTotal, 168 * 30 / 365);
close('11 月合计', s.total, 1625 + 168 * 30 / 365);
close('11 月大额', s.bigTotal, 1593);
eq('订阅算进支付方式', s.byPay.find(p => p.key === 'icbc').amount > 699, true);
eq('订阅自成一类', Math.round(s.byCat.find(c => c.key === 'sub').amount * 100) / 100, Math.round(168 * 30 / 365 * 100) / 100);
eq('大额笔数', s.bigItems.length, 2);
eq('大额排序', s.bigItems[0].amount, 894);
eq('无历史时不报总量异常', s.anomalies.filter(a => a.kind === 'up').length, 0);
ok('大额占比报警', s.anomalies.some(a => a.kind === 'big'));
ok('总结文字有多行', s.text.split('\n').length >= 3);

/* 历史异常 */
const old = [];
for (let m = 7; m <= 9; m++) {
  old.push({ id: 'x' + m, date: '2025-0' + m + '-05', amount: 800, cat: 'food', pay: 'wechat', note: '', big: false });
}
old.push({ id: 'y1', date: '2025-08-06', amount: 200, cat: 'traffic', pay: 'wechat', note: '', big: false });
old.push({ id: 'y2', date: '2025-09-06', amount: 200, cat: 'traffic', pay: 'wechat', note: '', big: false });
old.push({ id: 'y3', date: '2025-07-06', amount: 200, cat: 'traffic', pay: 'wechat', note: '', big: false });
const s2 = J.monthStats(st(old.concat(state.tx), state.subs), '2025-11', '2025-12-05');
ok('高于均值报警', s2.anomalies.some(a => a.kind === 'up'));
ok('大额占比报警', s2.anomalies.some(a => a.kind === 'big'));
ok('差值算对', s2.deltaPct > 0);
ok('按备注汇总包含最大项', s2.byNote[0].name === '三个 3A' && s2.byNote[0].amount === 894);
eq('旧数据无备注时保留分类名展示', J.displayNote({ cat: 'food', note: '' }), '餐饮');
eq('有备注时优先展示备注', J.displayNote({ cat: 'other', note: 'kfc' }), 'kfc');

/* 当前月日均只用已过天数 */
const cur = J.monthStats(st([
  { id: 'z', date: '2025-12-01', amount: 310, cat: 'food', pay: 'wechat', note: '', big: false }
], []), '2025-12', '2025-12-05');
eq('当前月日均', cur.daily, 62);

/* ---------- 月份列表 / 指纹 ---------- */
const mlist = J.monthsWithData(state, '2025-12-05');
eq('最新月在最前', mlist[0], '2025-12');
ok('包含有流水的 11 月', mlist.includes('2025-11'));
ok('包含订阅开始月', mlist.includes('2025-03'));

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

/* ---------- 预算与快速记账 ---------- */
const q1 = J.parseQuickInput('晚饭 35 零食 12', { defaultPay: 'alipay', bigThreshold: 500 });
eq('多笔自动拆单数量', q1.length, 2);
eq('拆单第一笔名称', q1[0].note, '晚饭');
eq('拆单第一笔金额', q1[0].amount, 35);
eq('拆单不强制加分类', q1[0].cat, undefined);
eq('拆单第二笔金额', q1[1].amount, 12);

const qKfc = J.parseQuickInput('kfc 50', { defaultPay: 'alipay', bigThreshold: 500 });
eq('kfc 50 记为备注 kfc', qKfc.length === 1 && qKfc[0].note === 'kfc' && qKfc[0].amount === 50, true);

const q2 = J.parseQuickInput('午饭23, 奶茶12.5 微信', { defaultPay: 'alipay', bigThreshold: 500 });
eq('逗号分隔+支付识别', q2.length, 2);
eq('支付识别为微信', q2[0].pay, 'wechat');
eq('小数金额', q2[1].amount, 12.5);

const q3 = J.parseQuickInput('耳机899', { defaultPay: 'alipay', bigThreshold: 500 });
eq('大额自动标记', q3[0].big, true);
eq('大额备注保留', q3[0].note, '耳机');

const noteMergeState = J.migrate({
  tx: [
    { id: 'n1', date: '2026-12-10', amount: 50, pay: 'alipay', note: 'kfc' },
    { id: 'n2', date: '2026-12-11', amount: 35, pay: 'wechat', note: 'KFC' }
  ],
  subs: []
});
const noteMergeStats = J.monthStats(noteMergeState, '2026-12', '2026-12-20');
eq('同名备注大小写合并汇总', noteMergeStats.byNote.length === 1 && noteMergeStats.byNote[0].amount === 85 && noteMergeStats.byNote[0].count === 2, true);

const bState = J.migrate({
  tx: [{ id: 'b1', date: '2026-12-19', amount: 2245.39, cat: 'food', pay: 'alipay', note: '餐饮' }],
  subs: [
    { id: 'bs1', name: '未来扣款', amount: 30, cycle: 'monthly', start: '2026-12-25', pay: 'wechat' },
    { id: 'bs2', name: '已扣款', amount: 20, cycle: 'monthly', start: '2026-12-05', pay: 'wechat' }
  ],
  settings: { monthlyBudget: 2500, kfcPrice: 35, bigThreshold: 500 }
});
eq('本月待扣订阅只算未来扣款日', J.pendingSubs(bState, '2026-12', '2026-12-20'), 30);
const bStats = J.budgetStats(bState, '2026-12', '2026-12-20');
eq('剩余天数含当天', bStats.daysLeft, 12);
eq('KFC 单价默认', bStats.kfcPrice, 35);
close('预算已支出含订阅均摊', bStats.spent, bStats.stats.total);
close('预算剩余=预算-已支出', bStats.remaining, 2500 - bStats.spent);
close('每日可用=剩余/剩余天数', bStats.dailyAvailable, (2500 - bStats.spent) / 12);

console.log('\n' + pass + ' 通过, ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
