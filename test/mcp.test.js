'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SERVER = path.join(__dirname, '..', 'mcp', 'server.js');
const TMP = path.join(os.tmpdir(), 'jizhang-mcp-test-' + Date.now() + '.json');

let pass = 0, fail = 0;
function check(name, ok, extra) {
  if (ok) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.error('  ✗ ' + name + (extra ? ' -> ' + extra : '')); }
}

function createClient(env) {
  const proc = spawn(process.execPath, [SERVER], {
    env: Object.assign({}, process.env, env),
    stdio: ['pipe', 'pipe', 'pipe']
  });
  let buf = '';
  const pending = new Map();
  let seq = 1;
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', chunk => {
    buf += chunk;
    let nl;
    while ((nl = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id && pending.has(msg.id)) {
        const resolve = pending.get(msg.id);
        pending.delete(msg.id);
        resolve(msg);
      }
    }
  });
  function rpc(method, params) {
    const id = seq++;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('timeout: ' + method)), 10000);
      pending.set(id, msg => { clearTimeout(t); resolve(msg); });
      proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }
  async function call(name, args) {
    const r = await rpc('tools/call', { name, arguments: args || {} });
    const txt = r.result && r.result.content && r.result.content[0] ? r.result.content[0].text : '';
    let parsed = null;
    try { parsed = JSON.parse(txt); } catch (e) {}
    return { isError: !!(r.result && r.result.isError), text: txt, data: parsed };
  }
  return { proc, rpc, call, close: () => { try { proc.stdin.end(); proc.kill(); } catch (e) {} } };
}

async function main() {
  // 初始化测试账本（带一张校园卡和一个心愿）
  fs.writeFileSync(TMP, JSON.stringify({
    version: 1,
    tx: [],
    subs: [],
    cards: [{ id: 'c-school', name: '校园卡', balance: 100, defaultGroup: 'food', recharges: [], spends: [] }],
    wishes: [{ id: 'w-air', name: 'iPhone Air', target: 5999, saved: 500, group: 'life', records: [] }],
    settings: { monthlyBudget: 2500, kfcPrice: 35, bigThreshold: 500 }
  }), 'utf8');

  const client = createClient({ JIZHANG_LOCAL_FILE: TMP });
  try {
    const init = await client.rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } });
    check('MCP initialize 成功', init.result && init.result.serverInfo && init.result.serverInfo.name === 'jizhang-mcp');
    const ins = (init.result && init.result.instructions) || '';
    check('MCP initialize 下发《月账》记账规则', ins.includes('只按「日常生活费」口径') && ins.includes('饮食') && ins.includes('大额/特别支出') && ins.includes('绝不从心愿单已攒金额里倒扣') && ins.includes('储值卡充值') && ins.includes('按天均摊算月均成本'), ins.slice(0, 120));

    const tools = await client.rpc('tools/list', {});
    const names = (tools.result.tools || []).map(t => t.name);
    check('tools/list 返回核心工具且无清空账本危险工具', names.includes('get_month_summary') && names.includes('quick_add') && !names.some(n => /reset|clear/i.test(n)), JSON.stringify(names));

    const rRec = await client.call('card_recharge', { card_name: '校园卡', amount: 200, date: '2027-01-01' });
    check('MCP 校园卡充值加余额且计入生活费', !rRec.isError && rRec.data.balance === 300 && rRec.data.countsInLivingExpense === true, rRec.text);

    const rSpend = await client.call('quick_add', { text: '校园卡 食堂 18 晚饭 32 耳机 899', date: '2027-01-01' });
    check('MCP quick_add 同时支持刷卡(不扣生活费)+大额(不扣生活费)+普通生活费', !rSpend.isError && rSpend.data.monthLivingSpent === 232 && rSpend.data.added.length === 3 && rSpend.data.added[2].countsInLivingExpense === false, rSpend.text);

    const rList = await client.call('list_transactions', { ym: '2027-01' });
    check('MCP list_transactions 含刷卡与大额且生活费汇总只算 232', !rList.isError && rList.data.count === 4 && rList.data.livingTotal === 232 && rList.data.cardSpendTotal === 18 && rList.data.bigTotal === 899, rList.text);

    const cardTx = rList.data.items.find(x => x.cardSpend);
    const rDelNoConfirm = await client.call('delete_transaction', { id: cardTx.id, confirm: false });
    check('MCP 删除未传 confirm:true 被安全拦截', rDelNoConfirm.isError === true, rDelNoConfirm.text);

    const rDelOk = await client.call('delete_transaction', { id: cardTx.id, confirm: true });
    const rSumAfter = await client.call('get_month_summary', { ym: '2027-01' });
    check('MCP 删除刷卡账单后校园卡余额自动退回 300', !rDelOk.isError && rSumAfter.data.cards[0].balance === 300, JSON.stringify(rSumAfter.data));
  } finally {
    client.close();
    try { fs.unlinkSync(TMP); } catch (e) {}
  }

  // 额外做一次只读验证：连接真实的私有仓库 2yzc7y4kvp-maker/jizhang-data（通过本机 gh auth token）
  const liveClient = createClient({ JIZHANG_LOCAL_FILE: '', JIZHANG_GITHUB_REPO: '2yzc7y4kvp-maker/jizhang-data' });
  try {
    await liveClient.rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'live-test', version: '1.0' } });
    const liveSum = await liveClient.call('get_month_summary', {});
    check('MCP 实连私有仓库 2yzc7y4kvp-maker/jizhang-data 只读验证通过', !liveSum.isError && liveSum.data && typeof liveSum.data.budget === 'number', liveSum.text);
  } finally {
    liveClient.close();
  }

  console.log('\nMCP 测试: ' + pass + ' 通过, ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
