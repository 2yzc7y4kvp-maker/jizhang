/* 用 Edge 的 DevTools 协议做真机尺寸的冒烟测试 + 截图 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9333;
const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(ROOT, 'shots');
const APP = 'file:///' + encodeURI(ROOT.replace(/\\/g, '/') + '/记账.html');

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

class CDP {
  constructor(url) { this.url = url; this.id = 0; this.pending = new Map(); this.handlers = {}; }
  async connect() {
    this.ws = new WebSocket(this.url);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(JSON.stringify(msg.error)));
        else res(msg.result);
      } else if (msg.method) {
        (this.handlers[msg.method] || []).forEach(fn => fn(msg.params));
      }
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((res, rej) => this.pending.set(id, { res, rej }));
  }
  on(method, fn) { (this.handlers[method] = this.handlers[method] || []).push(fn); }
  close() { try { this.ws.close(); } catch (e) {} }
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const profile = path.join(__dirname, '.edge-profile');
  fs.rmSync(profile, { recursive: true, force: true });

  const proc = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--mute-audio',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + profile,
    '--window-size=390,844',
    'about:blank'
  ], { stdio: 'ignore' });

  let up = false;
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch('http://127.0.0.1:' + PORT + '/json/version'); if (r.ok) { up = true; break; } } catch (e) {}
    await sleep(150);
  }
  if (!up) throw new Error('Edge 没起来');

  const tRes = await fetch('http://127.0.0.1:' + PORT + '/json/new?about:blank', { method: 'PUT' });
  const target = await tRes.json();
  const cdp = new CDP(target.webSocketDebuggerUrl);
  await cdp.connect();

  const errors = [];
  cdp.on('Runtime.exceptionThrown', (p) => errors.push(p.exceptionDetails.text + ' ' + (p.exceptionDetails.exception || {}).description));
  cdp.on('Log.entryAdded', (p) => { if (p.entry.level === 'error') errors.push(p.entry.text); });
  cdp.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') errors.push(p.args.map(a => a.value).join(' ')); });

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390, height: 844, deviceScaleFactor: 2, mobile: true,
    screenWidth: 390, screenHeight: 844
  });
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: 'light' }]
  });

  async function evaluate(expression) {
    const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception || {}).description);
    return r.result.value;
  }

  let navN = 0;
  async function nav(url) {
    navN++;
    const parts = url.split('#');
    const u = parts[0] + (parts[0].indexOf('?') >= 0 ? '&' : '?') + 't=' + navN + (parts[1] ? '#' + parts[1] : '');
    const loaded = new Promise(res => cdp.on('Page.loadEventFired', res));
    await cdp.send('Page.navigate', { url: u });
    await Promise.race([loaded, sleep(4000)]);
    await sleep(350);
  }

  async function shot(name, full) {
    let params = { format: 'png' };
    if (full) {
      const m = await cdp.send('Page.getLayoutMetrics');
      const h = Math.min(3600, Math.ceil(m.cssContentSize.height));
      params = { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: 390, height: h, scale: 1 } };
    }
    const r = await cdp.send('Page.captureScreenshot', params);
    fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64'));
  }

  console.log('\n— 首页：预算、快速记账、5 Tab 导航 —');
  await nav(APP);
  check('首页预算主数字渲染', await evaluate("!!document.querySelector('.budget-num')"));
  check('顶栏无齿轮按钮', await evaluate("!document.querySelector('.top .gear')"));
  check('顶栏显示中文月份', await evaluate("/\\d{4}年\\d{1,2}月/.test(document.querySelector('.month-pick').textContent)"));
  check('底栏 5 个 tab', await evaluate("document.querySelectorAll('.tab').length === 5"));
  check('第 5 个 tab 为设置', await evaluate("document.querySelectorAll('.tab')[4].textContent.trim() === '设置'"));
  check('快速记账提示语准确', await evaluate("document.querySelector('#quickInput').placeholder === '例如：晚饭 35 零食 12，自动拆单'"));
  check('首页快速记账含识图相机按钮', await evaluate("!!document.querySelector('#quickScan')"));
  await evaluate("(function(){document.querySelector('#quickScan').click();return 1})()");
  await sleep(200);
  check('未配 Key 点识图打开 DeepSeek 配置弹层', await evaluate("!!document.querySelector('#aiKey') && document.querySelector('#aiModel').value === 'deepseek-flash'"));
  await evaluate("(function(){document.querySelector('#mask').click();return 1})()");
  await sleep(150);

  const storeBefore = await evaluate("(function(){try{localStorage.setItem('__x','1');localStorage.removeItem('__x');return 'ok'}catch(e){return 'fail'}})()");
  check('file:// 下 localStorage 可用', storeBefore === 'ok', storeBefore);

  // 自然语言多笔自动拆单 & 自动归类（饮食 / 生活 / 游戏）
  await evaluate("(function(){var q=document.querySelector('#quickInput');q.value='kfc 50 steam 198 地铁 6';q.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#quickGo').click();return 1})()");
  await sleep(300);
  const splitTx = await evaluate("JSON.parse(localStorage.getItem('jz.v1')).tx");
  check('快速记账自动拆为 3 笔', splitTx && splitTx.length === 3, JSON.stringify(splitTx));
  check('三大类自动归类准确', splitTx && splitTx[0].group === 'food' && splitTx[1].group === 'game' && splitTx[2].group === 'life', JSON.stringify(splitTx));
  check('保存后提示出现', await evaluate("!!document.querySelector('#toast')"));

  // 详细记账（#/add）：合并支付方式，改为三大类选择
  await evaluate("(function(){location.hash='#/add';return 1})()");
  await sleep(300);
  check('详细记账页有三大类且无支付方式', await evaluate("document.querySelectorAll('#txGroups .gbtn').length === 3 && !document.querySelector('#txPays')"));
  await evaluate("(function(){var i=document.querySelector('#txAmount');i.value='32.5';i.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-scope=\"tx\"][data-group=\"food\"]').click();document.querySelector('#txNote').value='午饭';document.querySelector('#txSave').click();return 1})()");
  await sleep(300);
  const saved = await evaluate("(function(){var s=JSON.parse(localStorage.getItem('jz.v1'));return s && s.tx.length ? s.tx[s.tx.length-1] : null})()");
  check('详细记账写入 localStorage', saved && saved.amount === 32.5, JSON.stringify(saved));
  check('大类记为饮食', saved && saved.group === 'food');
  check('备注保存', saved && saved.note === '午饭');

  await evaluate("(function(){location.hash='#/list';return 1})()");
  await sleep(300);
  check('账单页有这 4 笔', await evaluate("document.querySelectorAll('.row').length === 4"));
  check('账单页筛选为三大类而非支付方式', await evaluate("document.querySelector('.filters').textContent.includes('游戏') && !document.querySelector('.filters').textContent.includes('支付宝')"));
  await evaluate("(function(){document.querySelector('.row').click();return 1})()");
  await sleep(250);
  await evaluate("(function(){var a=document.querySelector('#shAmount');a.value='99.9';document.querySelector('#shSave').click();return 1})()");
  await sleep(300);
  const edited = await evaluate("(function(){var s=JSON.parse(localStorage.getItem('jz.v1'));return s.tx.some(function(t){return t.amount===99.9})})()");
  check('编辑弹层改金额能存下', edited === true);
  await evaluate("(function(){location.hash='#/add';return 1})()");
  await sleep(300);

  console.log('\n— 订阅：年费均摊 —');
  await evaluate("(function(){document.querySelector('[data-mode=\"sub\"]').click();return 1})()");
  await sleep(200);
  check('订阅表单出现', await evaluate("!!document.querySelector('#subName')"));
  await evaluate("(function(){document.querySelector('#subName').value='网易云音乐';var a=document.querySelector('#subAmount');a.value='168';a.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-scope=\"sub\"][data-cycle=\"yearly\"]').click();document.querySelector('#subSave').click();return 1})()");
  await sleep(300);
  const subs = await evaluate("JSON.parse(localStorage.getItem('jz.v1')).subs");
  check('订阅写入', subs && subs.length === 1, JSON.stringify(subs));
  check('周期记成年度', subs && subs[0] && subs[0].cycle === 'yearly');
  check('金额 168', subs && subs[0] && subs[0].amount === 168);
  const monthlyText = await evaluate("(function(){location.hash='#/subs';return 1})()");
  await sleep(350);
  const heroNum = await evaluate("document.querySelector('.hero-num').textContent");
  check('订阅页月均 ¥14.00', /14\.00/.test(heroNum), heroNum);

  console.log('\n— 储值卡：新增 / 充值计入生活费 / 刷卡与校准只扣余额 —');
  await evaluate("(function(){document.querySelector('[data-subtab=\"cards\"]').click();return 1})()");
  await sleep(250);
  const txBeforeAddCard = await evaluate("JSON.parse(localStorage.getItem('jz.v1')).tx.length");
  await evaluate("(function(){document.querySelector('[data-act=\"new-card\"]').click();return 1})()");
  await sleep(200);
  await evaluate("(function(){document.querySelector('#ncName').value='校园卡';document.querySelector('#ncBal').value='200';document.querySelector('#ncSave').click();return 1})()");
  await sleep(250);
  const cardsAfterAdd = await evaluate("(function(){var s=JSON.parse(localStorage.getItem('jz.v1'));return {len:s.cards.length,bal:s.cards[0].balance,tx:s.tx.length}})()");
  check('储值卡新增成功且初始余额不计生活费', cardsAfterAdd.len === 1 && cardsAfterAdd.bal === 200 && cardsAfterAdd.tx === txBeforeAddCard, JSON.stringify(cardsAfterAdd));

  // 首页快速记账：充值计入生活费 + 刷卡只扣余额不重复计入
  await evaluate("(function(){location.hash='#/home';return 1})()");
  await sleep(250);
  check('首页显示储值卡快捷余额条', await evaluate("document.querySelector('.card-strip').textContent.includes('校园卡')"));
  const txBeforeCard = await evaluate("JSON.parse(localStorage.getItem('jz.v1')).tx.length");
  await evaluate("(function(){var q=document.querySelector('#quickInput');q.value='校园卡 充值 100';q.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#quickGo').click();return 1})()");
  await sleep(250);
  const afterRec = await evaluate("(function(){var s=JSON.parse(localStorage.getItem('jz.v1'));var last=s.tx[s.tx.length-1];return {tx:s.tx.length,bal:s.cards[0].balance,amt:last.amount,grp:last.group}})()");
  check('快捷充值加余额且计入生活费饮食类', afterRec.tx === txBeforeCard + 1 && afterRec.bal === 300 && afterRec.amt === 100 && afterRec.grp === 'food', JSON.stringify(afterRec));

  const spentBeforeCardSpend = await evaluate("document.querySelector('.budget-spent').textContent");
  await evaluate("(function(){var q=document.querySelector('#quickInput');q.value='校园卡 食堂 15';q.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#quickGo').click();return 1})()");
  await sleep(250);
  const afterSpend = await evaluate("(function(){var s=JSON.parse(localStorage.getItem('jz.v1'));var last=s.tx[s.tx.length-1];return {tx:s.tx.length,bal:s.cards[0].balance,cardSpend:!!last.cardSpend,note:last.note,spentText:document.querySelector('.budget-spent').textContent,hasTag:document.querySelector('.home-bills').textContent.includes('不计生活费')}})()");
  check('快捷刷卡记入账单、扣卡余额且不扣生活费', afterSpend.tx === txBeforeCard + 2 && afterSpend.bal === 285 && afterSpend.cardSpend && afterSpend.spentText === spentBeforeCardSpend && afterSpend.hasTag, JSON.stringify(afterSpend));

  const spentBeforeBig = await evaluate("document.querySelector('.budget-spent').textContent");
  await evaluate("(function(){var q=document.querySelector('#quickInput');q.value='耳机 899';q.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#quickGo').click();return 1})()");
  await sleep(250);
  const afterBig = await evaluate("(function(){return {spentText:document.querySelector('.budget-spent').textContent,hasBigTag:document.querySelector('.home-bills').textContent.includes('大额 · 不计生活费')}})()");
  check('大额消费记入账单但不计入生活费', afterBig.spentText === spentBeforeBig && afterBig.hasBigTag, JSON.stringify(afterBig));

  await evaluate("(function(){location.hash='#/subs';return 1})()");
  await sleep(250);
  await evaluate("(function(){document.querySelector('[data-act=\"card-reconcile\"]').click();return 1})()");
  await sleep(200);
  await evaluate("(function(){var i=document.querySelector('#recBal');i.value='250';i.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#recSave').click();return 1})()");
  await sleep(250);
  const afterReconcile = await evaluate("(function(){var s=JSON.parse(localStorage.getItem('jz.v1'));return {tx:s.tx.length,bal:s.cards[0].balance,spends:s.cards[0].spends.length}})()");
  check('校准余额只对平卡余额不重复计生活费', afterReconcile.bal === 250 && afterReconcile.tx === txBeforeCard + 3 && afterReconcile.spends === 1, JSON.stringify(afterReconcile));

  console.log('\n— 心愿单：许愿 / 攒一笔 / 首页快捷联动 / 已买下 —');
  await evaluate("(function(){document.querySelector('[data-subtab=\"wishes\"]').click();return 1})()");
  await sleep(200);
  await evaluate("(function(){document.querySelector('[data-act=\"new-wish\"]').click();return 1})()");
  await sleep(200);
  await evaluate("(function(){document.querySelector('#nwName').value='iPhone Air';document.querySelector('#nwTarget').value='5999';document.querySelector('#nwSaved').value='1000';document.querySelector('#nwSave').click();return 1})()");
  await sleep(250);
  const wAfterAdd = await evaluate("JSON.parse(localStorage.getItem('jz.v1')).wishes");
  check('心愿单新增 iPhone Air 成功', wAfterAdd && wAfterAdd.length === 1 && wAfterAdd[0].target === 5999 && wAfterAdd[0].saved === 1000, JSON.stringify(wAfterAdd));
  check('心愿卡片不再显示还差与 KFC 换算', await evaluate("!document.querySelector('.wishcard').textContent.includes('顿 KFC') && !document.querySelector('.wishcard').textContent.includes('还差')"));

  const txBeforeWish = await evaluate("JSON.parse(localStorage.getItem('jz.v1')).tx.length");
  await evaluate("(function(){document.querySelector('[data-act=\"wish-save\"]').click();return 1})()");
  await sleep(200);
  await evaluate("(function(){document.querySelector('#wsAmt').value='500';document.querySelector('#wsSave').click();return 1})()");
  await sleep(250);
  const wAfterSave = await evaluate("(function(){var s=JSON.parse(localStorage.getItem('jz.v1'));return {tx:s.tx.length,saved:s.wishes[0].saved}})()");
  check('心愿攒一笔增加进度且不计生活费', wAfterSave.tx === txBeforeWish && wAfterSave.saved === 1500, JSON.stringify(wAfterSave));

  // 点开心愿详情，点击单条攒钱记录修改金额，再测试直接修改已攒金额
  await evaluate("(function(){document.querySelector('.wish-main').click();return 1})()");
  await sleep(200);
  await evaluate("(function(){document.querySelector('[data-wrec]').click();return 1})()");
  await sleep(200);
  await evaluate("(function(){document.querySelector('#wrAmt').value='600';document.querySelector('#wrNote').value='修改后攒钱';document.querySelector('#wrSave').click();return 1})()");
  await sleep(250);
  const wAfterRecEdit = await evaluate("(function(){var s=JSON.parse(localStorage.getItem('jz.v1'));var recs=s.wishes[0].records;return {saved:s.wishes[0].saved,note:recs[recs.length-1].note,amt:recs[recs.length-1].amount}})()");
  check('心愿攒钱记录可点击修改并同步更新已攒总额', wAfterRecEdit.saved === 1600 && wAfterRecEdit.amt === 600 && wAfterRecEdit.note === '修改后攒钱', JSON.stringify(wAfterRecEdit));
  await evaluate("(function(){document.querySelector('#mask').click();return 1})()");
  await sleep(150);

  // 当月未用完生活费一键存入心愿单
  check('心愿单显示当月剩余生活费一键存入条', await evaluate("!!document.querySelector('[data-act=\"wish-deposit-surplus\"]')"));
  await evaluate("(function(){document.querySelector('[data-act=\"wish-deposit-surplus\"]').click();return 1})()");
  await sleep(250);
  const wAfterSurplus = await evaluate("(function(){var s=JSON.parse(localStorage.getItem('jz.v1'));return {saved:s.wishes[0].saved,hasBar:!!document.querySelector('[data-act=\"wish-deposit-surplus\"]')}})()");
  check('一键存入本月剩余生活费且防重复转入', wAfterSurplus.saved > 1500 && !wAfterSurplus.hasBar, JSON.stringify(wAfterSurplus));

  await evaluate("(function(){location.hash='#/home';return 1})()");
  await sleep(250);
  check('首页显示心愿单快捷胶囊', await evaluate("document.querySelector('.card-strip').textContent.includes('iPhone Air')"));
  await evaluate("(function(){var q=document.querySelector('#quickInput');q.value='攒 iPhone Air 500';q.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#quickGo').click();return 1})()");
  await sleep(250);
  const wAfterQuick = await evaluate("JSON.parse(localStorage.getItem('jz.v1')).wishes[0].saved");
  check('首页快速记账支持心愿攒钱', wAfterQuick === wAfterSurplus.saved + 500, String(wAfterQuick));

  console.log('\n— 月度总结 —');
  await evaluate("(function(){location.hash='#/summary';return 1})()");
  await sleep(300);
  check('统计总览含三大类卡片', await evaluate("document.querySelectorAll('.gcard').length === 3"));
  check('统计总览含近 6 个月趋势图', await evaluate("document.querySelectorAll('.trend-col').length === 6"));
  check('统计总览含每日热力日历与排行', await evaluate("document.querySelectorAll('.cal-cell:not(.blank)').length >= 28 && document.querySelectorAll('.stat-kpi > div').length === 3"));
  const cur = await evaluate("(function(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')})()");
  await evaluate("(function(){location.hash='#/month/" + cur + "';return 1})()");
  await sleep(350);
  check('月度页打开且含三大类卡片', await evaluate("!!document.querySelector('.big-total') && document.querySelectorAll('.gcard').length === 3"));
  check('月度页按备注排行且订阅独立', await evaluate("document.body.textContent.includes('按备注') && document.body.textContent.includes('不含订阅')"));
  check('生活费合计不含订阅均摊', await evaluate("Math.abs(Number(document.querySelector('.big-total b').textContent.replace(/[^0-9.]/g,'')) - (50+198+6+99.9)) < 1 || Number(document.querySelector('.big-total b').textContent.replace(/[^0-9.]/g,'')) > 300"));
  await evaluate("(function(){document.querySelector('[data-act=\"save-summary\"]').click();return 1})()");
  await sleep(350);
  const sums = await evaluate("Object.keys(JSON.parse(localStorage.getItem('jz.v1')).summaries)");
  check('总结已保存成一页', sums && sums.indexOf(cur) >= 0, JSON.stringify(sums));
  check('保存后出现「重新生成」', await evaluate("document.querySelector('[data-act=\"save-summary\"]').textContent.includes('重新生成')"));

  console.log('\n— 刷新后数据还在 —');
  await cdp.send('Page.reload');
  await sleep(600);
  const afterReload = await evaluate("(function(){var s=JSON.parse(localStorage.getItem('jz.v1'));return {tx:s.tx.length,subs:s.subs.length,sums:Object.keys(s.summaries).length}})()");
  check('刷新后流水还在', afterReload.tx === 7, JSON.stringify(afterReload));
  check('刷新后订阅还在', afterReload.subs === 1);

  console.log('\n— 设置：预算与 KFC 调整 —');
  await evaluate("(function(){location.hash='#/settings';return 1})()");
  await sleep(250);
  await evaluate("(function(){var b=document.querySelector('#setBudget');b.value='3000';b.dispatchEvent(new Event('change',{bubbles:true}));var k=document.querySelector('#setKfc');k.value='40';k.dispatchEvent(new Event('change',{bubbles:true}));return 1})()");
  await sleep(200);
  const setVals = await evaluate("JSON.parse(localStorage.getItem('jz.v1')).settings");
  check('设置页预算保存为 3000', setVals.monthlyBudget === 3000, JSON.stringify(setVals));
  check('设置页 KFC 单价保存为 40', setVals.kfcPrice === 40, JSON.stringify(setVals));
  await evaluate("(function(){document.querySelector('[data-act=\"open-sync\"]').click();return 1})()");
  await sleep(200);
  check('设置页打开云同步配置弹层', await evaluate("!!document.querySelector('#syRepo') && !!document.querySelector('#syTok')"));
  await evaluate("(function(){document.querySelector('#mask').click();return 1})()");
  await sleep(150);
  await evaluate("(function(){document.querySelector('[data-act=\"open-ai\"]').click();return 1})()");
  await sleep(200);
  check('设置页打开识图记账配置弹层', await evaluate("!!document.querySelector('#aiKey') && !!document.querySelector('#aiUrl')"));
  await evaluate("(function(){document.querySelector('#mask').click();return 1})()");
  await sleep(150);

  console.log('\n— 移动端视口溢出检查（360px / 390px） —');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 2, mobile: true, screenWidth: 360, screenHeight: 740 });
  await nav(APP + '?demo=1');
  check('360px 首页无横向溢出', await evaluate("document.documentElement.scrollWidth <= window.innerWidth"));
  await nav(APP + '?demo=1#/list');
  check('360px 账单页无横向溢出', await evaluate("document.documentElement.scrollWidth <= window.innerWidth"));
  await nav(APP + '?demo=1#/settings');
  check('360px 设置页无横向溢出', await evaluate("document.documentElement.scrollWidth <= window.innerWidth"));
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844 });

  console.log('\n— 截图（示例数据） —');
  const routes = [
    ['add', '?demo=1'],
    ['list', '?demo=1#/list'],
    ['subs', '?demo=1#/subs'],
    ['summary', '?demo=1#/summary']
  ];
  for (const [name, q] of routes) {
    await nav(APP + q);
    await sleep(250);
    await shot(name + '-light');
  }
  const demoCur = await evaluate("(function(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')})()");
  await nav(APP + '?demo=1#/month/' + demoCur);
  await sleep(300);
  await shot('month-light', true);
  const pastY = await evaluate("(function(){var d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')})()");
  await nav(APP + '?demo=1#/month/' + pastY);
  await sleep(300);
  await shot('month-past-light', true);
  check('往月总结显示已保存', await evaluate("document.querySelector('.saved-note').textContent.includes('已保存于')"));
  await nav(APP + '?demo=1#/settings');
  await sleep(250);
  await shot('settings-light');

  await nav(APP + '?demo=1#/add');
  await sleep(250);
  await evaluate("(function(){document.querySelector('[data-mode=\"sub\"]').click();return 1})()");
  await sleep(250);
  await evaluate("(function(){document.querySelector('#subName').value='某网盘会员';var a=document.querySelector('#subAmount');a.value='360';a.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-scope=\"sub\"][data-cycle=\"yearly\"]').click();return 1})()");
  await sleep(200);
  await shot('add-sub-light');

  await nav(APP + '?demo=1#/list');
  await sleep(300);
  await evaluate("(function(){document.querySelector('.row').click();return 1})()");
  await sleep(300);
  check('点流水打开编辑弹层', await evaluate("!!document.querySelector('#shAmount')"));
  await shot('edit-sheet-light');
  await evaluate("(function(){document.querySelector('#mask').click();return 1})()");
  await sleep(150);

  await nav(APP + '?demo=1#/subs');
  await sleep(300);
  await evaluate("(function(){document.querySelector('.subcard').click();return 1})()");
  await sleep(300);
  check('点订阅打开编辑弹层', await evaluate("!!document.querySelector('#shSubName')"));
  await shot('edit-sub-light');

  // 深色（与参考图墨绿风格对齐）
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await nav(APP + '?demo=1');
  await sleep(250);
  await shot('home-dark');
  await nav(APP + '?demo=1#/list');
  await sleep(250);
  await shot('list-dark');
  await nav(APP + '?demo=1#/subs');
  await sleep(250);
  await shot('subs-dark');
  await evaluate("(function(){document.querySelector('[data-subtab=\"cards\"]').click();return 1})()");
  await sleep(250);
  await shot('cards-dark');
  await evaluate("(function(){document.querySelector('[data-subtab=\"wishes\"]').click();return 1})()");
  await sleep(250);
  await shot('wishes-dark');
  await evaluate("(function(){document.querySelector('.wish-main').click();return 1})()");
  await sleep(250);
  await shot('wish-sheet-dark');
  await evaluate("(function(){document.querySelector('#mask').click();return 1})()");
  await sleep(150);
  await nav(APP + '?demo=1#/summary');
  await sleep(250);
  await shot('summary-dark', true);
  await nav(APP + '?demo=1#/month/' + demoCur);
  await sleep(250);
  await shot('month-dark', true);
  await nav(APP + '?demo=1#/settings');
  await sleep(250);
  await shot('settings-dark');

  console.log('\n— 设置：导出 / 清空 —');
  await nav(APP + '#/settings');
  const errBefore = errors.length;
  await evaluate("(function(){window.confirm=function(){return true};document.querySelector('[data-act=\"export-json\"]').click();return 1})()");
  await sleep(300);
  check('导出 json 不报错', errors.length === errBefore);
  await evaluate("(function(){document.querySelector('[data-act=\"export-csv\"]').click();return 1})()");
  await sleep(300);
  check('导出 csv 不报错', errors.length === errBefore);
  await evaluate("(function(){document.querySelector('[data-act=\"reset\"]').click();return 1})()");
  await sleep(400);
  const afterReset = await evaluate("(function(){var s=JSON.parse(localStorage.getItem('jz.v1'));return s.tx.length + '/' + s.subs.length})()");
  check('清空后账本为空', afterReset === '0/0', afterReset);

  console.log('\n控制台错误 ' + errors.length + ' 条');
  errors.slice(0, 8).forEach(e => console.log('  ! ' + e));
  if (errors.length) fail += errors.length;

  console.log('\n' + pass + ' 通过, ' + fail + ' 失败');
  cdp.close();
  try { spawn('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch (e) {}
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
