/* 记账 core —— 纯逻辑，不碰 DOM。
 * 浏览器里挂到 window.JZ，Node 里 module.exports。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.JZ = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------------- 基础字典 ---------------- */

  var GROUPS = [
    { key: 'food', name: '饮食' },
    { key: 'life', name: '生活' },
    { key: 'game', name: '游戏' }
  ];

  var PAYS = [
    { key: 'alipay', name: '支付宝', short: '支付宝', color: '#1677ff' },
    { key: 'wechat', name: '微信', short: '微信', color: '#07c160' },
    { key: 'icbc', name: '工商银行卡', short: '工行卡', color: '#c8102e' }
  ];

  var CATS = [
    { key: 'food', name: '餐饮', icon: '🍜' },
    { key: 'traffic', name: '交通', icon: '🚇' },
    { key: 'shop', name: '购物', icon: '🛍️' },
    { key: 'digital', name: '数码', icon: '💻' },
    { key: 'game', name: '游戏', icon: '🎮' },
    { key: 'fun', name: '娱乐', icon: '🎬' },
    { key: 'study', name: '学习', icon: '📚' },
    { key: 'home', name: '住房', icon: '🏠' },
    { key: 'health', name: '医疗', icon: '💊' },
    { key: 'social', name: '人情', icon: '🎁' },
    { key: 'sub', name: '订阅', icon: '🔁' },
    { key: 'other', name: '其他', icon: '📦' }
  ];

  var CYCLES = [
    { key: 'monthly', name: '月度', months: 1 },
    { key: 'quarterly', name: '季度', months: 3 },
    { key: 'yearly', name: '年度', months: 12 }
  ];

  function byKey(list, key) {
    for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
    return null;
  }
  function groupOf(key) { return byKey(GROUPS, key) || GROUPS[1]; }
  function payOf(key) { return byKey(PAYS, key) || { key: key || 'other', name: '其他方式', short: '其他', color: '#8a8f98' }; }
  function displayNote(t) {
    if (!t) return '未备注';
    var n = String(t.note || '').trim();
    if (n) return n;
    if (t.group) return groupOf(t.group).name;
    if (t.cat) return catOf(t.cat).name;
    return '未备注';
  }
  function catOf(key) { return byKey(CATS, key) || byKey(CATS, 'other'); }
  function cycleOf(key) { return byKey(CYCLES, key) || CYCLES[0]; }

  /* ---------------- 日期 ---------------- */

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function ymd(y, m, d) { return y + '-' + pad2(m) + '-' + pad2(d); }

  function parseYMD(s) {
    var p = String(s || '').split('-');
    return { y: Number(p[0]) || 1970, m: Number(p[1]) || 1, d: Number(p[2]) || 1 };
  }

  function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }

  function todayStr(now) {
    var d = now ? new Date(now) : new Date();
    return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }

  function addDays(s, n) {
    var p = parseYMD(s);
    var t = Date.UTC(p.y, p.m - 1, p.d) + n * 86400000;
    var d = new Date(t);
    return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }

  /* 加/减 n 个月，日号超界时夹到当月最后一天（1月31日 + 1月 = 2月28/29日） */
  function addMonthsClamped(s, n) {
    var p = parseYMD(s);
    var total = p.y * 12 + (p.m - 1) + n;
    var ny = Math.floor(total / 12);
    var nm = ((total % 12) + 12) % 12 + 1;
    return ymd(ny, nm, Math.min(p.d, daysInMonth(ny, nm)));
  }

  function diffDays(a, b) {
    var A = parseYMD(a), B = parseYMD(b);
    return Math.round((Date.UTC(B.y, B.m - 1, B.d) - Date.UTC(A.y, A.m - 1, A.d)) / 86400000);
  }

  function ymOf(dateStr) { return String(dateStr || '').slice(0, 7); }

  function ymAdd(ym, n) {
    var p = ym.split('-');
    var total = Number(p[0]) * 12 + (Number(p[1]) - 1) + n;
    var y = Math.floor(total / 12);
    var m = ((total % 12) + 12) % 12 + 1;
    return y + '-' + pad2(m);
  }

  function monthRange(ym) {
    var p = ym.split('-');
    var y = Number(p[0]), m = Number(p[1]);
    var days = daysInMonth(y, m);
    return {
      ym: ym,
      first: ymd(y, m, 1),
      last: ymd(y, m, days),
      nextFirst: m === 12 ? ymd(y + 1, 1, 1) : ymd(y, m + 1, 1),
      days: days
    };
  }

  function ymLabel(ym) {
    var p = ym.split('-');
    return Number(p[0]) + '年' + Number(p[1]) + '月';
  }

  function ymShort(ym) {
    var p = ym.split('-');
    return Number(p[1]) + '月';
  }

  /* ---------------- 数字 ---------------- */

  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

  function money(n) {
    var v = round2(n);
    var neg = v < 0;
    var s = Math.abs(v).toFixed(2);
    var parts = s.split('.');
    var intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + intPart + '.' + parts[1];
  }

  function moneyShort(n) {
    var v = round2(n);
    return v === Math.round(v) ? money(v).replace(/\.00$/, '') : money(v);
  }

  function pct(part, whole) {
    if (!whole) return 0;
    return Math.round((part / whole) * 1000) / 10;
  }

  /* ---------------- 订阅摊销 ---------------- */

  /* 某个订阅在 ym 这个月应该摊多少（按天精确，均分到月） */
  function subShare(sub, ym) {
    var amount = Number(sub.amount) || 0;
    if (!amount || !sub.start) return 0;
    var M = cycleOf(sub.cycle).months;
    var r = monthRange(ym);
    var mStart = r.first, mEndEx = r.nextFirst;
    var endEx = sub.endDate ? addDays(sub.endDate, 1) : null;
    var share = 0;
    for (var k = 0; k < 600; k++) {
      var pStart = addMonthsClamped(sub.start, k * M);
      if (pStart >= mEndEx) break;
      if (endEx && pStart >= endEx) break;
      var pEndEx = addMonthsClamped(sub.start, (k + 1) * M);
      var fullDays = diffDays(pStart, pEndEx) || 1;
      var a = pStart > mStart ? pStart : mStart;
      var b = pEndEx < mEndEx ? pEndEx : mEndEx;
      if (endEx && endEx < b) b = endEx;
      var days = diffDays(a, b);
      if (days > 0) share += amount * days / fullDays;
    }
    return round2(share);
  }

  /* 这个月是否真的扣了钱（周期起始日落在本月） */
  function subCharge(sub, ym) {
    var amount = Number(sub.amount) || 0;
    if (!amount || !sub.start) return null;
    var M = cycleOf(sub.cycle).months;
    var r = monthRange(ym);
    var endEx = sub.endDate ? addDays(sub.endDate, 1) : null;
    for (var k = 0; k < 600; k++) {
      var pStart = addMonthsClamped(sub.start, k * M);
      if (pStart >= r.nextFirst) return null;
      if (endEx && pStart >= endEx) return null;
      if (pStart >= r.first) return { date: pStart, amount: round2(amount) };
    }
    return null;
  }

  /* 下一次扣款日（今天之后） */
  function nextBill(sub, today) {
    if (!sub.start) return null;
    var t = today || todayStr();
    if (sub.endDate && t > sub.endDate) return null;
    var M = cycleOf(sub.cycle).months;
    for (var k = 0; k < 600; k++) {
      var p = addMonthsClamped(sub.start, k * M);
      if (p > t) {
        if (sub.endDate && p > sub.endDate) return null;
        return p;
      }
    }
    return null;
  }

  /* 名义月均：年费/12、季费/3。用于订阅列表展示 */
  function subMonthly(sub) {
    return round2((Number(sub.amount) || 0) / cycleOf(sub.cycle).months);
  }

  /* ---------------- 月度统计 ---------------- */

  function txOfMonth(tx, ym) {
    var r = monthRange(ym);
    return (tx || []).filter(function (t) { return t.date >= r.first && t.date <= r.last; });
  }

  function isLivingTx(t) { return !!(t && !t.cardSpend && !t.big); }

  /* 只算生活费流水总额（不含订阅、不含储值卡刷卡、不含大额特别支出），给历史对比用，避免递归 */
  function rawTotal(state, ym) {
    var total = 0;
    txOfMonth(state.tx, ym).forEach(function (t) {
      if (isLivingTx(t)) total += Number(t.amount) || 0;
    });
    return round2(total);
  }

  function subItemsOf(state, ym) {
    var items = [];
    (state.subs || []).forEach(function (s) {
      var share = subShare(s, ym);
      var charge = subCharge(s, ym);
      if (share > 0 || charge) {
        items.push({
          id: s.id, name: s.name || '未命名订阅', cycle: s.cycle,
          cycleName: cycleOf(s.cycle).name,
          pay: s.pay, amount: Number(s.amount) || 0,
          share: share, charge: charge ? charge.amount : 0, chargeDate: charge ? charge.date : null
        });
      }
    });
    items.sort(function (a, b) { return b.share - a.share; });
    return items;
  }

  function monthStats(state, ym, today) {
    var r = monthRange(ym);
    var t = today || todayStr();
    var allTx = txOfMonth(state.tx, ym);
    var tx = allTx.filter(isLivingTx);
    var cardSpendTotal = 0, cardSpendCount = 0;
    var txTotal = 0, bigTotal = 0;
    var byGroupMap = {
      food: { key: 'food', name: '饮食', amount: 0, count: 0 },
      life: { key: 'life', name: '生活', amount: 0, count: 0 },
      game: { key: 'game', name: '游戏', amount: 0, count: 0 }
    };
    var byNoteMap = {}, bigItems = [];

    allTx.forEach(function (x) {
      var amt = Number(x.amount) || 0;
      if (x.cardSpend) {
        cardSpendTotal += amt;
        cardSpendCount += 1;
        return;
      }
      if (x.big) {
        bigTotal += amt;
        bigItems.push(x);
        return;
      }
      txTotal += amt;
      var gk = groupOfTx(x);
      byGroupMap[gk].amount += amt;
      byGroupMap[gk].count += 1;
      var label = displayNote(x);
      var normKey = label.toLowerCase();
      if (!byNoteMap[normKey]) byNoteMap[normKey] = { key: normKey, name: label, group: gk, amount: 0, count: 0 };
      byNoteMap[normKey].amount += amt;
      byNoteMap[normKey].count += 1;
    });

    /* 订阅独立统计，不再计入每月生活费总额 */
    var subItems = subItemsOf(state, ym);
    var subTotal = 0, chargedTotal = 0;
    subItems.forEach(function (s) {
      subTotal += s.share;
      chargedTotal += s.charge;
    });

    bigItems.sort(function (a, b) { return Number(b.amount) - Number(a.amount); });

    var total = round2(txTotal);
    var daysCounted = r.days;
    if (ym === ymOf(t)) daysCounted = Math.max(1, Number(t.slice(8, 10)) || 1);
    if (ym > ymOf(t)) daysCounted = 1;

    /* 历史对比：往前找最多 3 个有生活费流水的月 */
    var hist = [];
    for (var i = 1; i <= 6 && hist.length < 3; i++) {
      var pm = ymAdd(ym, -i);
      var pt = rawTotal(state, pm);
      var hasData = txOfMonth(state.tx, pm).some(isLivingTx);
      if (hasData) hist.push({ ym: pm, total: pt });
    }
    var prevAvg = 0;
    if (hist.length) {
      prevAvg = round2(hist.reduce(function (a, b) { return a + b.total; }, 0) / hist.length);
    }
    var deltaPct = prevAvg > 0 ? Math.round(((total - prevAvg) / prevAvg) * 100) : 0;

    var groupList = GROUPS.map(function (g) {
      var it = byGroupMap[g.key];
      return { key: g.key, name: g.name, amount: round2(it.amount), count: it.count };
    });

    var noteList = Object.keys(byNoteMap).map(function (k) {
      var it = byNoteMap[k];
      return { key: it.key, name: it.name, group: it.group, amount: round2(it.amount), count: it.count };
    }).filter(function (n) { return n.amount > 0; }).sort(function (a, b) { return b.amount - a.amount; });

    /* 异常判断（按生活费口径，大额已单独剥离不计入生活费） */
    var anomalies = [];
    if (prevAvg >= 100 && total > prevAvg * 1.5 && total - prevAvg > 200) {
      anomalies.push({
        kind: 'up',
        title: '本月生活费比平时多 ' + deltaPct + '%',
        text: '近 ' + hist.length + ' 个月平均 ¥' + money(prevAvg) + '，这个月 ¥' + money(total) + '。'
      });
    }

    var stats = {
      ym: ym,
      label: ymLabel(ym),
      days: r.days,
      daysCounted: daysCounted,
      total: total,
      txTotal: round2(txTotal),
      subTotal: round2(subTotal),
      bigTotal: round2(bigTotal),
      chargedTotal: round2(chargedTotal),
      daily: round2(total / daysCounted),
      txCount: tx.length,
      cardSpendTotal: round2(cardSpendTotal),
      cardSpendCount: cardSpendCount,
      prevAvg: prevAvg,
      prevCount: hist.length,
      deltaPct: deltaPct,
      byGroup: groupList,
      byNote: noteList,
      subItems: subItems,
      bigItems: bigItems.map(function (x) {
        return { id: x.id, date: x.date, note: displayNote(x), group: groupOfTx(x), amount: round2(x.amount) };
      }),
      anomalies: anomalies,
      livingTx: tx.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }),
      tx: allTx.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; })
    };
    stats.text = summaryText(stats);
    return stats;
  }

  /* ---------------- 总结文字 ---------------- */

  function summaryText(s) {
    var out = [];
    if (!s.total && !s.bigTotal && !s.subTotal) {
      return s.label + '没有记录支出。';
    }
    if (s.total > 0) {
      out.push(s.label + '生活费支出 ¥' + money(s.total) + '（不含大额与订阅），日均 ¥' + money(s.daily) + '。');

      if (s.prevAvg > 0) {
        if (s.deltaPct > 10) {
          out.push('比近 ' + s.prevCount + ' 个月的平均（¥' + money(s.prevAvg) + '）高 ' + s.deltaPct + '%，这个月手松了点。');
        } else if (s.deltaPct < -10) {
          out.push('比近 ' + s.prevCount + ' 个月的平均（¥' + money(s.prevAvg) + '）低 ' + Math.abs(s.deltaPct) + '%，控制得不错。');
        } else {
          out.push('和近 ' + s.prevCount + ' 个月的平均（¥' + money(s.prevAvg) + '）差不多。');
        }
      } else {
        out.push('这是第一笔有数据的月份，之后就能和历史对比了。');
      }

      if (s.byGroup && s.byGroup.length) {
        var gs = s.byGroup.filter(function (g) { return g.amount > 0; }).slice()
          .sort(function (a, b) { return b.amount - a.amount; })
          .map(function (g) {
            var gv = pct(g.amount, s.total);
            return g.name + ' ¥' + money(g.amount) + '（' + ((gv > 0 && gv < 1) ? '<1' : String(Math.round(gv))) + '%）';
          });
        if (gs.length) out.push('三大类分布：' + gs.join('、') + '。');
      }

      var topItems = s.byNote || [];
      if (topItems.length) {
        var cs = topItems.slice(0, 3).map(function (c) {
          return c.name + ' ¥' + money(c.amount);
        });
        out.push('花得最多的是' + cs.join('、') + '。');
      }
    } else {
      out.push(s.label + '没有记录日常生活费支出。');
    }

    var bigs = s.bigItems || [];
    if (bigs.length) {
      var names = bigs.slice(0, 3).map(function (b) {
        return displayNote(b) + ' ¥' + money(b.amount);
      });
      out.push('另：大额特别支出 ' + bigs.length + ' 笔（不计入生活费），合计 ¥' + money(s.bigTotal) + '：' + names.join('、') + (bigs.length > 3 ? ' 等' : '') + '。');
    }

    if (s.subItems && s.subItems.length) {
      var charged = s.subItems.filter(function (x) { return x.charge > 0; });
      var line = '另：订阅 ' + s.subItems.length + ' 项（不计入生活费），月均摊 ¥' + money(s.subTotal) + '。';
      if (charged.length) {
        line += '本月实际扣款 ¥' + money(s.chargedTotal) + '（' + charged.map(function (x) {
          return x.name + ' ' + x.cycleName + ' ¥' + money(x.charge);
        }).join('、') + '）。';
      } else {
        line += '本月没有订阅扣款。';
      }
      out.push(line);
    }

    return out.join('\n');
  }

  /* ---------------- 月份列表 ---------------- */

  function monthsWithData(state, today) {
    var cur = ymOf(today || todayStr());
    var first = cur;
    (state.tx || []).forEach(function (t) {
      var m = ymOf(t.date);
      if (m && m < first) first = m;
    });
    var out = [];
    var ym = first;
    for (var i = 0; i < 120 && ym <= cur; i++) {
      var hasTx = txOfMonth(state.tx, ym).some(isLivingTx);
      if (hasTx) out.push(ym);
      ym = ymAdd(ym, 1);
    }
    return out.sort().reverse();
  }

  /* 数据指纹：内容变了就说明快照过期 */
  function signature(state, ym) {
    var r = monthRange(ym);
    var tx = (state.tx || []).filter(function (t) { return t.date >= r.first && t.date <= r.last; })
      .map(function (t) { return [t.id, t.date, round2(t.amount), groupOfTx(t), t.big ? 1 : 0, t.cardSpend ? 1 : 0, t.note || '']; })
      .sort(function (a, b) { return String(a[0]) < String(b[0]) ? -1 : 1; });
    var subs = (state.subs || []).filter(function (s) {
      return s.start && s.start <= r.last;
    }).map(function (s) {
      return [s.id, s.name, round2(s.amount), s.cycle, s.start, s.endDate || ''];
    }).sort(function (a, b) { return String(a[0]) < String(b[0]) ? -1 : 1; });
    return JSON.stringify([ym, tx, subs]);
  }

  /* ---------------- 三大类自动归类与快速记账 ---------------- */

  var GAME_RE = /游戏|steam|switch|ns|ps5|ps4|psn|xbox|epic|3a|氪金|充值|点卡|皮肤|抽卡|通行证|战令|大月卡|小月卡|原神|崩铁|星铁|鸣潮|绝区零|王者|吃鸡|和平精英|英雄联盟|lol|csgo|cs2|valorant|瓦罗兰特|黑神话|悟空|法环|艾尔登|塞尔达|马里奥|任天堂|手柄|网吧|网咖|代练|dlc|加速器|uu加速|雷神|卡带|apex|dota|魔兽|暴雪|育碧|mc|我的世界|明日方舟|碧蓝|第五人格|三角洲|无畏契约/i;
  var FOOD_RE = /饮食|早饭|早餐|午饭|午餐|晚饭|晚餐|宵夜|夜宵|外卖|食堂|干饭|吃饭|米饭|炒饭|盖饭|拌饭|饭|餐|面条|拉面|拌面|泡面|面|米粉|米线|螺蛳粉|河粉|粉|饺|馄饨|抄手|包子|馒头|油条|豆浆|粥|烧饼|煎饼|手抓饼|奶茶|咖啡|拿铁|美式|瑞幸|库迪|星巴克|喜茶|霸王茶姬|蜜雪|古茗|茶百道|一点点|沪上阿姨|椰奶|饮料|可乐|雪碧|矿泉水|苏打水|气泡水|果汁|酸奶|牛奶|水果|西瓜|草莓|葡萄|苹果|香蕉|橙子|零食|薯片|饼干|糖|巧克力|坚果|面包|吐司|蛋糕|甜品|布丁|冰淇淋|雪糕|kfc|肯德基|麦当劳|麦麦|金拱门|汉堡|塔斯汀|华莱士|必胜客|萨莉亚|披萨|炸鸡|鸡排|烧烤|烤串|撸串|火锅|串串|麻辣烫|冒菜|关东煮|烤肉|烤鱼|日料|寿司|刺身|轻食|沙拉|小吃|卤味|鸭脖|买菜|蔬菜|肉|鸡蛋|茶/i;

  function classifyGroup(text, fallback) {
    var s = String(text || '').trim();
    if (!s) return fallback || 'life';
    if (/^游戏\b|^游戏[:：\s]/.test(s)) return 'game';
    if (/^饮食\b|^饮食[:：\s]/.test(s)) return 'food';
    if (/^生活\b|^生活[:：\s]/.test(s)) return 'life';
    if (/校园卡|饭卡/.test(s)) return 'food';
    if (/交通卡|公交卡|地铁卡|电费|水费|话费|燃气/.test(s)) return 'life';
    if (GAME_RE.test(s)) return 'game';
    if (FOOD_RE.test(s)) return 'food';
    return fallback || 'life';
  }

  /* 兼容旧数据：优先使用已选大类，其次映射旧分类，再按备注自动识别 */
  function groupOfTx(t) {
    if (!t) return 'life';
    if (t.group === 'food' || t.group === 'life' || t.group === 'game') return t.group;
    if (t.cat === 'food') return 'food';
    if (t.cat === 'game') return 'game';
    if (t.note) return classifyGroup(t.note, 'life');
    return 'life';
  }

  /* 保留 guessCategory 供旧调用/图标映射复用 */
  function guessCategory(name) {
    var g = classifyGroup(name, 'life');
    return g;
  }

  /* ---------------- 储值卡（校园卡等：充值计入生活费，刷卡/校准只扣卡内余额不重复计入） ---------------- */

  function cardOf(state, cardId) {
    if (!state || !cardId) return null;
    var list = state.cards || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === cardId) return list[i];
    return null;
  }

  function cardsTotalBalance(state) {
    var sum = 0;
    (state && state.cards || []).forEach(function (c) { sum += Number(c.balance) || 0; });
    return round2(sum);
  }

  function adjustCardForTx(state, oldCardId, oldAmt, newCardId, newAmt) {
    var oc = cardOf(state, oldCardId);
    if (oc && oldAmt > 0) { oc.balance = round2((Number(oc.balance) || 0) + round2(oldAmt)); oc.updatedAt = Date.now(); }
    var nc = cardOf(state, newCardId);
    if (nc && newAmt > 0) { nc.balance = round2((Number(nc.balance) || 0) - round2(newAmt)); nc.updatedAt = Date.now(); }
  }

  function adjustCardForRechargeTx(state, cardId, oldAmt, newAmt, txId) {
    var c = cardOf(state, cardId);
    if (!c) return;
    var delta = round2((Number(newAmt) || 0) - (Number(oldAmt) || 0));
    c.balance = round2((Number(c.balance) || 0) + delta);
    c.updatedAt = Date.now();
    if (Array.isArray(c.recharges) && txId) {
      if ((Number(newAmt) || 0) <= 0) {
        c.recharges = c.recharges.filter(function (r) { return r.txId !== txId; });
      } else {
        for (var i = 0; i < c.recharges.length; i++) {
          if (c.recharges[i].txId === txId) {
            c.recharges[i].amount = round2(Number(newAmt));
            break;
          }
        }
      }
    }
  }

  function rechargeCard(state, cardId, amount, date, note, opts) {
    var c = cardOf(state, cardId);
    var a = round2(Number(amount));
    if (!c || !a || a <= 0) return null;
    var o = opts || {};
    var dt = date || todayStr();
    var cleanNote = String(note || '').trim();
    var g = (c.defaultGroup === 'food' || c.defaultGroup === 'life' || c.defaultGroup === 'game') ? c.defaultGroup : 'food';
    var th = typeof o.bigThreshold === 'number'
      ? o.bigThreshold
      : (state.settings && typeof state.settings.bigThreshold === 'number' ? state.settings.bigThreshold : 500);
    var txNote = (!cleanNote || cleanNote === '充值') ? (c.name + '充值') : (c.name + '充值 · ' + cleanNote);
    var tx = {
      id: uid(),
      date: dt,
      amount: a,
      group: g,
      rechargeCardId: c.id,
      note: txNote,
      big: false,
      at: Date.now()
    };
    if (!Array.isArray(state.tx)) state.tx = [];
    state.tx.push(tx);
    if (!Array.isArray(c.recharges)) c.recharges = [];
    var rec = {
      id: uid(),
      date: dt,
      amount: a,
      note: cleanNote || '充值',
      txId: tx.id,
      at: Date.now()
    };
    c.recharges.push(rec);
    c.balance = round2((Number(c.balance) || 0) + a);
    c.updatedAt = Date.now();
    return { card: c, record: rec, tx: tx, amount: a };
  }

  function spendCard(state, cardId, amount, date, note, opts) {
    var c = cardOf(state, cardId);
    var a = round2(Number(amount));
    if (!c || !a || a <= 0) return null;
    var o = opts || {};
    var dt = date || todayStr();
    var cleanNote = String(note || '').trim();
    var fallbackGroup = (c.defaultGroup === 'food' || c.defaultGroup === 'life' || c.defaultGroup === 'game') ? c.defaultGroup : 'food';
    var g = (o.group === 'food' || o.group === 'life' || o.group === 'game')
      ? o.group
      : (cleanNote ? classifyGroup(cleanNote, fallbackGroup) : fallbackGroup);
    var tx = {
      id: uid(),
      date: dt,
      amount: a,
      group: g,
      cardId: c.id,
      cardSpend: true,
      note: cleanNote || (c.name + '消费'),
      big: false,
      at: Date.now()
    };
    if (!Array.isArray(state.tx)) state.tx = [];
    state.tx.push(tx);
    c.balance = round2((Number(c.balance) || 0) - a);
    c.updatedAt = Date.now();
    return { card: c, tx: tx, amount: a };
  }

  function reconcileCard(state, cardId, actualBalance, opts) {
    var c = cardOf(state, cardId);
    if (!c) return null;
    var actual = round2(Number(actualBalance));
    if (!isFinite(actual) || actual < 0) return null;
    var o = opts || {};
    var date = o.date || todayStr();
    var cur = round2(Number(c.balance) || 0);
    var diff = round2(cur - actual);
    if (diff === 0) return { kind: 'same', diff: 0, card: c };
    if (diff > 0) {
      if (!Array.isArray(c.spends)) c.spends = [];
      var srec = {
        id: uid(),
        date: date,
        amount: diff,
        note: o.note ? String(o.note).trim() : '余额校准扣减',
        at: Date.now()
      };
      c.spends.push(srec);
      c.balance = actual;
      c.updatedAt = Date.now();
      return { kind: 'spend', diff: diff, record: srec, tx: null, card: c };
    }
    var inc = round2(actual - cur);
    if (!Array.isArray(c.recharges)) c.recharges = [];
    var rec = { id: uid(), date: date, amount: inc, note: '余额校准调增', at: Date.now() };
    c.recharges.push(rec);
    c.balance = actual;
    c.updatedAt = Date.now();
    return { kind: 'topup', diff: inc, record: rec, tx: null, card: c };
  }

  function escapeRe(s) {
    return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function matchCardInText(text, cards) {
    if (!cards || !cards.length) return null;
    var s = String(text || '');
    var sorted = cards.slice().sort(function (a, b) {
      return String(b.name || '').length - String(a.name || '').length;
    });
    for (var i = 0; i < sorted.length; i++) {
      var name = String(sorted[i].name || '').trim();
      if (!name) continue;
      var re = new RegExp(escapeRe(name), 'i');
      if (re.test(s)) return { card: sorted[i], matched: name, rest: s.replace(re, ' ').trim() };
    }
    // 温和别名：「饭卡」自动匹配含「校园卡」的卡片（前提是没有单独叫饭卡的卡）
    if (/饭卡/.test(s)) {
      for (var j = 0; j < sorted.length; j++) {
        if (/校园卡/.test(String(sorted[j].name || ''))) {
          return { card: sorted[j], matched: '饭卡', rest: s.replace(/饭卡/, ' ').trim() };
        }
      }
    }
    return null;
  }

  /* ---------------- 心愿单（独立攒钱目标，不计入生活费；买下时可选记账） ---------------- */

  function wishOf(state, wishId) {
    if (!state || !wishId) return null;
    var list = state.wishes || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === wishId) return list[i];
    return null;
  }

  function wishesSummary(state) {
    var active = [], bought = [];
    var totalTarget = 0, totalSaved = 0;
    (state && state.wishes || []).forEach(function (w) {
      if (w.boughtAt) {
        bought.push(w);
      } else {
        active.push(w);
        totalTarget += Number(w.target) || 0;
        totalSaved += Number(w.saved) || 0;
      }
    });
    return {
      activeCount: active.length,
      boughtCount: bought.length,
      totalTarget: round2(totalTarget),
      totalSaved: round2(totalSaved),
      totalRemain: round2(Math.max(0, totalTarget - totalSaved))
    };
  }

  function addWish(state, opts) {
    var o = opts || {};
    var name = String(o.name || '').trim();
    var target = round2(Number(o.target));
    if (!name || !target || target <= 0) return null;
    var saved = Math.max(0, round2(Number(o.saved) || 0));
    var g = (o.group === 'food' || o.group === 'life' || o.group === 'game') ? o.group : classifyGroup(name, 'life');
    var w = {
      id: uid(),
      name: name,
      target: target,
      saved: saved,
      group: g,
      note: String(o.note || '').trim(),
      records: saved > 0 ? [{ id: uid(), date: o.date || todayStr(), amount: saved, note: '初始已攒', at: Date.now() }] : [],
      boughtAt: null,
      boughtTxId: null,
      createdAt: Date.now()
    };
    if (!Array.isArray(state.wishes)) state.wishes = [];
    state.wishes.unshift(w);
    return w;
  }

  function saveToWish(state, wishId, amount, date, note) {
    var w = wishOf(state, wishId);
    var a = round2(Number(amount));
    if (!w || !a || a <= 0) return null;
    if (!Array.isArray(w.records)) w.records = [];
    var rec = {
      id: uid(),
      date: date || todayStr(),
      amount: a,
      note: String(note || '').trim() || '攒一笔',
      at: Date.now()
    };
    w.records.push(rec);
    w.saved = round2((Number(w.saved) || 0) + a);
    w.updatedAt = Date.now();
    return { wish: w, record: rec, amount: a };
  }

  /* 计算 ym 月份尚未转入心愿单的剩余生活费（超额返回 0，绝不倒扣） */
  function monthSurplus(state, ym, today) {
    var budget = round2(Math.max(0, Number(state.settings && state.settings.monthlyBudget) || 0));
    if (budget <= 0) return 0;
    var st = monthStats(state, ym, today);
    var transferred = round2(Number(state.budgetTransfers && state.budgetTransfers[ym]) || 0);
    var avail = round2(budget - st.total - transferred);
    return avail > 0 ? avail : 0;
  }

  /* 将某月未用完的生活费存入心愿单（超额不扣，且防重复转入） */
  function transferSurplusToWish(state, ym, wishId, opts) {
    var o = opts || {};
    var avail = monthSurplus(state, ym, o.today);
    if (avail <= 0) return { ok: false, amount: 0, reason: 'none' };
    var w = wishId ? wishOf(state, wishId) : (state.wishes || []).filter(function (x) { return !x.boughtAt; })[0];
    if (!w || w.boughtAt) return { ok: false, amount: 0, reason: 'no-wish' };
    var amt = o.amount != null ? Math.min(avail, round2(Number(o.amount) || 0)) : avail;
    if (amt <= 0) return { ok: false, amount: 0, reason: 'none' };
    if (!state.budgetTransfers || typeof state.budgetTransfers !== 'object') state.budgetTransfers = {};
    state.budgetTransfers[ym] = round2((Number(state.budgetTransfers[ym]) || 0) + amt);
    var res = saveToWish(state, w.id, amt, o.date || todayStr(), o.note || (ymLabel(ym) + ' 剩余生活费转入'));
    if (res && res.record) res.record.surplusYM = ym;
    return { ok: true, amount: amt, wish: w, record: res ? res.record : null };
  }

  /* 修改单条心愿攒钱记录（自动同步心愿已攒总额及关联月度结余转入额） */
  function updateWishRecord(state, wishId, recId, patch) {
    var w = wishOf(state, wishId);
    if (!w || !Array.isArray(w.records)) return null;
    var p = patch || {};
    var rec = null;
    for (var i = 0; i < w.records.length; i++) {
      if (w.records[i].id === recId) { rec = w.records[i]; break; }
    }
    if (!rec) return null;
    var oldAmt = round2(Number(rec.amount) || 0);
    var newAmt = p.amount != null ? round2(Number(p.amount)) : oldAmt;
    if (!isFinite(newAmt) || newAmt === 0) return null;
    var delta = round2(newAmt - oldAmt);
    rec.amount = newAmt;
    if (p.date && /^\d{4}-\d{2}-\d{2}$/.test(String(p.date))) rec.date = String(p.date);
    if (p.note != null) rec.note = String(p.note).trim() || (newAmt >= 0 ? '攒一笔' : '手动调整');
    rec.updatedAt = Date.now();
    w.saved = round2(Math.max(0, (Number(w.saved) || 0) + delta));
    if (rec.surplusYM && state.budgetTransfers && state.budgetTransfers[rec.surplusYM] != null) {
      state.budgetTransfers[rec.surplusYM] = round2(Math.max(0, (Number(state.budgetTransfers[rec.surplusYM]) || 0) + delta));
    }
    w.updatedAt = Date.now();
    return { wish: w, record: rec, delta: delta };
  }

  /* 删除单条心愿攒钱记录（自动扣回已攒总额及关联月度结余转入额） */
  function deleteWishRecord(state, wishId, recId) {
    var w = wishOf(state, wishId);
    if (!w || !Array.isArray(w.records)) return null;
    var idx = -1;
    for (var i = 0; i < w.records.length; i++) {
      if (w.records[i].id === recId) { idx = i; break; }
    }
    if (idx < 0) return null;
    var rec = w.records[idx];
    var oldAmt = round2(Number(rec.amount) || 0);
    w.records.splice(idx, 1);
    w.saved = round2(Math.max(0, (Number(w.saved) || 0) - oldAmt));
    if (rec.surplusYM && state.budgetTransfers && state.budgetTransfers[rec.surplusYM] != null) {
      state.budgetTransfers[rec.surplusYM] = round2(Math.max(0, (Number(state.budgetTransfers[rec.surplusYM]) || 0) - oldAmt));
    }
    w.updatedAt = Date.now();
    return { wish: w, deleted: rec };
  }

  /* 跨月自动把上月未用完的生活费结转进首个进行中的心愿（超额不扣） */
  function autoRolloverSurplus(state, today) {
    var t = today || todayStr();
    var cur = ymOf(t);
    var activeWish = (state.wishes || []).filter(function (w) { return !w.boughtAt; })[0];
    if (!activeWish) return [];
    if (!state.budgetTransfers || typeof state.budgetTransfers !== 'object') state.budgetTransfers = {};
    var rolled = [];
    var months = monthsWithData(state, t);
    months.forEach(function (ym) {
      if (ym >= cur) return;
      if (state.budgetTransfers[ym] != null) return; // 该月已结转或已标记超额
      var avail = monthSurplus(state, ym, t);
      if (avail > 0) {
        var r = transferSurplusToWish(state, ym, activeWish.id, {
          today: t,
          date: t,
          note: ymLabel(ym) + ' 结余自动转入'
        });
        if (r.ok) rolled.push({ ym: ym, amount: r.amount, wishId: activeWish.id });
      } else {
        // 超额或用完：标记为 0，绝不从心愿单扣钱
        state.budgetTransfers[ym] = 0;
      }
    });
    return rolled;
  }

  /* 买下心愿：若已攒不足实付价，差额（补钱部分）自动计入生活费；已攒够则不扣生活费 */
  function buyWish(state, wishId, opts) {
    var w = wishOf(state, wishId);
    if (!w) return null;
    var o = opts || {};
    var date = o.date || todayStr();
    var price = round2(Number(o.amount) || Number(w.target) || 0);
    var saved = Math.max(0, round2(Number(w.saved) || 0));
    var topUp = round2(Math.max(0, price - saved));
    w.boughtAt = date;
    w.boughtPrice = price;
    w.topUpAmount = topUp;
    w.updatedAt = Date.now();
    var tx = null;
    if (topUp > 0) {
      var th = typeof o.bigThreshold === 'number'
        ? o.bigThreshold
        : (state.settings && typeof state.settings.bigThreshold === 'number' ? state.settings.bigThreshold : 500);
      tx = {
        id: uid(),
        date: date,
        amount: topUp,
        group: (w.group === 'food' || w.group === 'life' || w.group === 'game') ? w.group : 'life',
        note: saved > 0 ? (w.name + '（补差）') : w.name,
        big: false,
        at: Date.now()
      };
      if (!Array.isArray(state.tx)) state.tx = [];
      state.tx.push(tx);
      w.boughtTxId = tx.id;
    } else {
      w.boughtTxId = null;
    }
    return { wish: w, tx: tx, topUp: topUp };
  }

  function matchWishInText(text, wishes) {
    if (!wishes || !wishes.length) return null;
    var s = String(text || '');
    var active = wishes.filter(function (w) { return !w.boughtAt; }).sort(function (a, b) {
      return String(b.name || '').length - String(a.name || '').length;
    });
    for (var i = 0; i < active.length; i++) {
      var name = String(active[i].name || '').trim();
      if (!name) continue;
      var re = new RegExp(escapeRe(name), 'i');
      if (re.test(s)) return { wish: active[i], matched: name, rest: s.replace(re, ' ').trim() };
    }
    return null;
  }

  /* 解析自然语言快速记账：支持单笔/多笔自动拆单、三大类自动归类、储值卡充值/刷卡、心愿单添加/攒钱 */
  function parseQuickInput(text, opts) {
    var o = opts || {};
    var bigThreshold = typeof o.bigThreshold === 'number' ? o.bigThreshold : 500;
    var cards = Array.isArray(o.cards) ? o.cards : [];
    var wishes = Array.isArray(o.wishes) ? o.wishes : [];
    var raw = String(text || '').trim();
    if (!raw) return [];

    function pushItem(rawNote, amt) {
      var a = round2(Number(amt));
      if (!a || a <= 0) return;
      var s = String(rawNote || '').trim();

      // 心愿单：添加新心愿（「心愿 iPhone Air 5999」/「想买 iPhone Air 5999」）
      var wmAdd = s.match(/^(?:心愿单?|想买)[\s:：]+(.+)$/);
      if (wmAdd) {
        var wname = wmAdd[1].trim();
        if (wname) {
          items.push({
            kind: 'wish-add',
            name: wname,
            amount: a,
            group: classifyGroup(wname, 'life')
          });
          return;
        }
      }

      // 心愿单：给已有心愿攒钱（「攒 iPhone Air 500」/「存 iPhone Air 500」）
      if (/^(?:攒钱?|存心愿|心愿攒)[\s:：]?/.test(s)) {
        var stripped = s.replace(/^(?:攒钱?|存心愿|心愿攒)[\s:：]*/, '').trim();
        var wmSave = matchWishInText(stripped, wishes);
        if (wmSave) {
          items.push({
            kind: 'wish-save',
            wishId: wmSave.wish.id,
            wishName: wmSave.wish.name,
            amount: a,
            note: wmSave.rest || '攒一笔'
          });
          return;
        }
      }

      // 检查是否命中储值卡（充值计入生活费；刷卡只扣卡内余额不重复计入生活费）
      var cm = matchCardInText(s, cards);
      if (cm) {
        var rest = cm.rest;
        var isRecharge = /(?:充值|充钱|存钱|存入|^充$|[\s:：]充$|^充[\s:：]|^充(?=[^\u4e00-\u9fa5]|$))/.test(rest) ||
          /^充/.test(s) && s.indexOf(cm.matched) > 0;
        if (isRecharge) {
          var rnote = rest.replace(/充值|充钱|存钱|存入|充/g, '').replace(/^[:：\s]+|[:：\s]+$/g, '');
          var rg = (cm.card.defaultGroup === 'food' || cm.card.defaultGroup === 'life' || cm.card.defaultGroup === 'game') ? cm.card.defaultGroup : 'food';
          items.push({
            kind: 'recharge',
            cardId: cm.card.id,
            cardName: cm.card.name,
            group: rg,
            amount: a,
            big: a >= bigThreshold,
            note: rnote || '充值'
          });
          return;
        }
        var snote = rest.replace(/^[:：\s]+|[:：\s]+$/g, '');
        var sgrp = snote ? classifyGroup(snote, cm.card.defaultGroup || 'food') : (cm.card.defaultGroup || 'food');
        items.push({
          kind: 'card-spend',
          cardId: cm.card.id,
          cardName: cm.card.name,
          group: sgrp,
          amount: a,
          note: snote || (cm.card.name + '消费')
        });
        return;
      }

      var explicit = null;
      var note = s;
      var pm = s.match(/^(游戏|饮食|生活)[\s:：]+(.+)$/);
      if (pm) {
        explicit = pm[1] === '游戏' ? 'game' : (pm[1] === '饮食' ? 'food' : 'life');
        note = pm[2].trim();
      }
      var group = explicit || classifyGroup(note, 'life');
      items.push({
        kind: 'tx',
        note: note || (explicit ? groupOf(group).name : '未备注'),
        amount: a,
        group: group,
        big: a >= bigThreshold
      });
    }

    var cleaned = raw.replace(/[¥￥元块]/g, ' ');
    var chunks = cleaned.split(/[,，、;；\n]+/);
    var items = [];
    var numOnly = /^\d+(?:\.\d{1,2})?$/;

    chunks.forEach(function (chunk) {
      var seg = chunk.trim();
      if (!seg) return;
      var tokens = seg.split(/\s+/);
      var buf = [];
      for (var i = 0; i < tokens.length; i++) {
        var tk = tokens[i];
        var next = tokens[i + 1];
        if (numOnly.test(tk)) {
          if (buf.length) {
            pushItem(buf.join(' '), tk);
            buf = [];
          } else if (next && !numOnly.test(next) && !/\d/.test(next)) {
            pushItem(next, tk);
            i++;
          } else {
            pushItem('', tk);
          }
          continue;
        }
        // 中文+数字紧贴（如「午饭23」「奶茶12.5」「校园卡充200」），或英文+金额且后面不再跟纯数字（如「kfc50」，但不误拆「ps5 300」）
        var tailCn = tk.match(/^(.+[^\dA-Za-z])(\d+(?:\.\d{1,2})?)$/);
        if (tailCn) {
          buf.push(tailCn[1]);
          pushItem(buf.join(' '), tailCn[2]);
          buf = [];
          continue;
        }
        var headNum = tk.match(/^(\d+(?:\.\d{1,2})?)([^\dA-Za-z].*)$/);
        if (headNum) {
          pushItem(buf.concat([headNum[2]]).join(' '), headNum[1]);
          buf = [];
          continue;
        }
        var tailEn = tk.match(/^([A-Za-z]{2,})(\d+(?:\.\d{1,2})?)$/);
        if (tailEn && !(next && numOnly.test(next))) {
          buf.push(tailEn[1]);
          pushItem(buf.join(' '), tailEn[2]);
          buf = [];
          continue;
        }
        buf.push(tk);
      }
    });
    return items;
  }

  /* 识图系统提示词：口径以用户 2027-01-01 给定的《月账》完整记账规则为准 */
  function visionSysPrompt(opts) {
    var o = opts || {};
    var today = o.today || todayStr();
    var th = typeof o.bigThreshold === 'number' ? o.bigThreshold : 500;
    var cards = Array.isArray(o.cards) ? o.cards : [];
    var cardNames = cards.map(function (c) { return String((c && c.name) || '').trim(); }).filter(Boolean).join('、') || '无';
    return [
      '你是「月账」的中文记账识图助手。只从图片（消费小票、微信/支付宝/银行卡付款截图、外卖订单、储值卡消费/充值记录等）中提取实际发生的消费或充值，只返回严格 JSON，不要 markdown 代码块和任何解释。',
      '返回格式：{"items":[{"kind":"tx","amount":28.5,"note":"瑞幸咖啡","group":"food","date":"' + today + '","cardName":""}]}',
      '规则：',
      '1. amount 必须是最终实付金额（正数），忽略原价、划线价、优惠/满减、订单号、账户余额；同一笔订单只输出一条。',
      '2. group 只能三选一："food"=饮食（早午晚饭、外卖、食堂、奶茶、咖啡、零食、水果等）；"life"=生活（交通、日用、超市、购物、数码、学习、房租等）；"game"=游戏（Steam、主机、点卡、皮肤、氪金、加速器等）。按消费内容判断，图片里已写明三大类时优先采用。',
      '3. note 是具体消费内容或商户名，简短明确（一般不超过16字，如 KFC、瑞幸咖啡、地铁、Steam），禁止写「其他」「消费」「支出」这类空泛备注。例如 KFC 50 必须输出 group="food"、note="KFC"。',
      '4. date 用 YYYY-MM-DD：图里有日期就填对应日期，缺年份按 ' + today.slice(0, 4) + ' 年补全，完全没日期填 ' + today + '。',
      '5. kind 按是否储值卡区分：普通消费 kind="tx"；给已有储值卡（可用卡：' + cardNames + '）充值 kind="recharge" 并在 cardName 填卡名；用已有储值卡刷卡消费 kind="card-spend" 并在 cardName 填卡名。找不到对应储值卡时一律按普通消费 tx。',
      '6. 储值卡充值是计入当月生活费的：归入该卡默认大类，金额再大（即使单笔 ≥ ¥' + th + '）也必须用 kind="recharge" 输出并照常计入；储值卡刷卡只扣卡内余额、记录在账单里但不计入生活费（生活费只在充值那一次扣）。',
      '7. 普通消费单笔实付 ≥ ¥' + th + '（当前大额阈值）属于「大额/特别支出」：仍然输出为 kind="tx"，金额保持实付原值，不要拆分或改写；后台会自动标为大额并排除在生活费外。',
      '8. 不输出订阅会员（月度/季度/年度均独立管理，不计入生活费）、储值卡初始余额、余额校准、心愿单攒钱等非直接消费记录。',
      '9. 不记录也不输出支付方式（微信、支付宝、银行卡不区分）。',
      '10. 一张账单/订单截图含多笔实际消费时逐笔拆成多个 items；没有有效消费返回 {"items":[]}。'
    ].join('\n');
  }

  /* 解析 AI 视觉模型返回的账单 JSON（容错处理 markdown 代码块，自动匹配储值卡与三大类） */
  function parseVisionResult(rawText, opts) {
    var o = opts || {};
    var today = o.today || todayStr();
    var bigThreshold = typeof o.bigThreshold === 'number' ? o.bigThreshold : 500;
    var cards = Array.isArray(o.cards) ? o.cards : [];
    var s = String(rawText || '').trim();
    if (!s) return [];
    // 去掉可能的 ```json ... ``` 包裹
    var fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) s = fence[1].trim();
    var parsed = null;
    try {
      parsed = JSON.parse(s);
    } catch (e) {
      var a1 = s.indexOf('{'), a2 = s.lastIndexOf('}');
      var b1 = s.indexOf('['), b2 = s.lastIndexOf(']');
      try {
        if (a1 >= 0 && a2 > a1) parsed = JSON.parse(s.slice(a1, a2 + 1));
        else if (b1 >= 0 && b2 > b1) parsed = JSON.parse(s.slice(b1, b2 + 1));
      } catch (e2) { return []; }
    }
    var arr = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.items) ? parsed.items : (parsed && typeof parsed === 'object' && parsed.amount ? [parsed] : []));
    var out = [];
    arr.forEach(function (it) {
      if (!it || typeof it !== 'object') return;
      var rawAmt = String(it.amount == null ? '' : it.amount).trim().replace(/[¥￥元块,\s]/g, '');
      var amt = round2(Number(rawAmt));
      if (!isFinite(amt) || amt <= 0 || amt > 1000000) return;
      var note = String(it.note || it.merchant || it.title || '').trim().slice(0, 40);
      var dt = /^\d{4}-\d{2}-\d{2}$/.test(String(it.date || '').trim()) ? String(it.date).trim() : today;
      var kind = (it.kind === 'recharge' || it.kind === 'card-spend') ? it.kind : 'tx';
      var card = null;
      if (it.cardName) {
        var cm = matchCardInText(String(it.cardName), cards);
        if (cm) card = cm.card;
      }
      if (!card && (kind === 'recharge' || kind === 'card-spend' || /校园卡|饭卡/.test(note))) {
        var cm2 = matchCardInText(note, cards);
        if (cm2) card = cm2.card;
      }
      if ((kind === 'recharge' || kind === 'card-spend') && !card) {
        // 账本里还没建对应储值卡时，退回普通生活费账单
        kind = 'tx';
      }
      var fallbackGroup = (card && card.defaultGroup) ? card.defaultGroup : 'life';
      var g = (it.group === 'food' || it.group === 'life' || it.group === 'game')
        ? it.group
        : classifyGroup(note, fallbackGroup);
      out.push({
        kind: kind,
        amount: amt,
        note: note || (kind === 'recharge' && card ? (card.name + '充值') : groupOf(g).name),
        group: g,
        date: dt,
        cardId: card ? card.id : '',
        cardName: card ? card.name : '',
        big: kind !== 'card-spend' && amt >= bigThreshold
      });
    });
    return out;
  }

  /* 本月待扣订阅金额：只统计 ym 月份里扣款日尚未到来（> today）的订阅 */
  function pendingSubs(state, ym, today) {
    var t = today || todayStr();
    var cur = ymOf(t);
    var total = 0;
    if (ym < cur) return 0;
    (state.subs || []).forEach(function (s) {
      var c = subCharge(s, ym);
      if (!c) return;
      if (ym > cur || c.date > t) total += c.amount;
    });
    return round2(total);
  }

  /* 首页预算指标 */
  function budgetStats(state, ym, today) {
    var t = today || todayStr();
    var cur = ymOf(t);
    var r = monthRange(ym);
    var st = monthStats(state, ym, t);
    var budget = round2(Math.max(0, Number(state.settings && state.settings.monthlyBudget) || 0));
    var spent = st.total;
    var remaining = round2(budget - spent);
    var ratio = budget > 0 ? round2((spent / budget) * 100) : 0;
    var daysLeft = 0;
    if (ym === cur) {
      var td = Number(t.slice(8, 10)) || 1;
      daysLeft = Math.max(0, r.days - td);
    } else if (ym > cur) {
      daysLeft = r.days;
    }
    var dailyAvailable = daysLeft > 0
      ? round2(remaining / daysLeft)
      : (ym === cur ? round2(Math.max(0, remaining)) : 0);
    var kfcPrice = Math.max(1, Number(state.settings && state.settings.kfcPrice) || 35);
    var kfcCount = Math.floor(Math.abs(remaining) / kfcPrice);
    return {
      ym: ym,
      label: ymLabel(ym),
      budget: budget,
      spent: spent,
      remaining: remaining,
      ratio: ratio,
      barPct: Math.min(100, Math.max(0, ratio)),
      daysLeft: daysLeft,
      dailyAvailable: dailyAvailable,
      pendingSub: pendingSubs(state, ym, t),
      kfcPrice: kfcPrice,
      kfcCount: kfcCount,
      stats: st
    };
  }

  /* ---------------- 杂项 ---------------- */

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function migrate(raw) {
    var s = raw && typeof raw === 'object' ? raw : {};
    s.version = 1;
    if (!Array.isArray(s.tx)) s.tx = [];
    if (!Array.isArray(s.subs)) s.subs = [];
    if (!Array.isArray(s.cards)) s.cards = [];
    s.cards = s.cards.map(function (c) {
      return {
        id: c.id || uid(),
        name: String(c.name || '储值卡').trim(),
        balance: round2(Number(c.balance) || 0),
        defaultGroup: (c.defaultGroup === 'food' || c.defaultGroup === 'life' || c.defaultGroup === 'game') ? c.defaultGroup : 'food',
        recharges: Array.isArray(c.recharges) ? c.recharges : [],
        spends: Array.isArray(c.spends) ? c.spends : [],
        createdAt: c.createdAt || Date.now(),
        updatedAt: c.updatedAt || c.createdAt || 0
      };
    });
    if (!Array.isArray(s.wishes)) s.wishes = [];
    s.wishes = s.wishes.map(function (w) {
      return {
        id: w.id || uid(),
        name: String(w.name || '心愿').trim(),
        target: Math.max(0.01, round2(Number(w.target) || 0)),
        saved: Math.max(0, round2(Number(w.saved) || 0)),
        group: (w.group === 'food' || w.group === 'life' || w.group === 'game') ? w.group : 'life',
        note: String(w.note || '').trim(),
        records: Array.isArray(w.records) ? w.records.map(function (r) {
          if (!r || typeof r !== 'object') return null;
          return Object.assign({ id: uid(), date: todayStr(), amount: 0, note: '攒一笔', at: Date.now() }, r);
        }).filter(Boolean) : [],
        boughtAt: w.boughtAt || null,
        boughtPrice: w.boughtPrice != null ? round2(Number(w.boughtPrice) || 0) : null,
        topUpAmount: w.topUpAmount != null ? round2(Number(w.topUpAmount) || 0) : 0,
        boughtTxId: w.boughtTxId || null,
        createdAt: w.createdAt || Date.now(),
        updatedAt: w.updatedAt || w.createdAt || 0
      };
    });
    if (!s.budgetTransfers || typeof s.budgetTransfers !== 'object') s.budgetTransfers = {};
    if (!s.summaries || typeof s.summaries !== 'object') s.summaries = {};
    if (!s.deletedIds || typeof s.deletedIds !== 'object') s.deletedIds = {};
    if (typeof s.updatedAt !== 'number' || !isFinite(s.updatedAt)) s.updatedAt = 0;
    if (!s.settings || typeof s.settings !== 'object') s.settings = {};
    if (typeof s.settings.bigThreshold !== 'number') s.settings.bigThreshold = 500;
    if (typeof s.settings.monthlyBudget !== 'number' || s.settings.monthlyBudget < 0) s.settings.monthlyBudget = 2500;
    if (typeof s.settings.kfcPrice !== 'number' || s.settings.kfcPrice <= 0) s.settings.kfcPrice = 35;
    return s;
  }

  function itemStamp(x) {
    if (!x) return 0;
    return Number(x.updatedAt || x.at || x.createdAt || 0) || 0;
  }

  /* 双端同步冲突合并（手机网页 <-> 电脑本地 MCP，按 id 合并并尊重删除墓碑） */
  function syncMerge(localRaw, remoteRaw) {
    var L = migrate(JSON.parse(JSON.stringify(localRaw || emptyState())));
    var R = migrate(JSON.parse(JSON.stringify(remoteRaw || emptyState())));
    var localNewer = (L.updatedAt || 0) >= (R.updatedAt || 0);
    var now = Date.now();
    var cutoff = now - 90 * 86400000;
    var del = {};
    [L.deletedIds, R.deletedIds].forEach(function (src) {
      Object.keys(src || {}).forEach(function (id) {
        var ts = Number(src[id]) || 0;
        if (ts > cutoff && (!del[id] || ts > del[id])) del[id] = ts;
      });
    });

    function mergeList(la, ra) {
      var map = {};
      (la || []).forEach(function (x) { if (x && x.id) map[x.id] = { item: x, side: 'L' }; });
      (ra || []).forEach(function (x) {
        if (!x || !x.id) return;
        if (!map[x.id]) {
          map[x.id] = { item: x, side: 'R' };
        } else {
          var lt = itemStamp(map[x.id].item);
          var rt = itemStamp(x);
          if (rt > lt || (rt === lt && !localNewer)) {
            map[x.id] = { item: x, side: 'R' };
          }
        }
      });
      var out = [];
      Object.keys(map).forEach(function (id) {
        var it = map[id].item;
        if (del[id] && del[id] >= itemStamp(it)) return;
        out.push(it);
      });
      return out;
    }

    var mergedTx = mergeList(L.tx, R.tx);
    var mergedSubs = mergeList(L.subs, R.subs);
    var mergedCards = mergeList(L.cards, R.cards);
    var mergedWishes = mergeList(L.wishes, R.wishes);

    var bt = Object.assign({}, localNewer ? R.budgetTransfers : L.budgetTransfers, localNewer ? L.budgetTransfers : R.budgetTransfers);
    var sums = Object.assign({}, localNewer ? R.summaries : L.summaries, localNewer ? L.summaries : R.summaries);
    var settings = Object.assign({}, localNewer ? R.settings : L.settings, localNewer ? L.settings : R.settings);

    return migrate({
      version: 1,
      tx: mergedTx,
      subs: mergedSubs,
      cards: mergedCards,
      wishes: mergedWishes,
      budgetTransfers: bt,
      summaries: sums,
      deletedIds: del,
      updatedAt: Math.max(L.updatedAt || 0, R.updatedAt || 0, now),
      settings: settings
    });
  }

  function emptyState() {
    return migrate({ version: 1, tx: [], subs: [], cards: [], wishes: [], budgetTransfers: {}, summaries: {}, deletedIds: {}, updatedAt: 0, settings: { bigThreshold: 500, monthlyBudget: 2500, kfcPrice: 35 } });
  }

  return {
    GROUPS: GROUPS, PAYS: PAYS, CATS: CATS, CYCLES: CYCLES,
    groupOf: groupOf, groupOfTx: groupOfTx, classifyGroup: classifyGroup,
    payOf: payOf, catOf: catOf, cycleOf: cycleOf, displayNote: displayNote, isLivingTx: isLivingTx,
    ymd: ymd, parseYMD: parseYMD, todayStr: todayStr, addDays: addDays,
    addMonthsClamped: addMonthsClamped, diffDays: diffDays,
    ymOf: ymOf, ymAdd: ymAdd, ymLabel: ymLabel, ymShort: ymShort,
    monthRange: monthRange, daysInMonth: daysInMonth,
    round2: round2, money: money, moneyShort: moneyShort, pct: pct,
    subShare: subShare, subCharge: subCharge, nextBill: nextBill, subMonthly: subMonthly,
    txOfMonth: txOfMonth, subItemsOf: subItemsOf, monthStats: monthStats,
    summaryText: summaryText, monthsWithData: monthsWithData, signature: signature,
    cardOf: cardOf, cardsTotalBalance: cardsTotalBalance,
    adjustCardForTx: adjustCardForTx, adjustCardForRechargeTx: adjustCardForRechargeTx,
    rechargeCard: rechargeCard, spendCard: spendCard, reconcileCard: reconcileCard,
    wishOf: wishOf, wishesSummary: wishesSummary, addWish: addWish,
    saveToWish: saveToWish, updateWishRecord: updateWishRecord, deleteWishRecord: deleteWishRecord, buyWish: buyWish,
    monthSurplus: monthSurplus, transferSurplusToWish: transferSurplusToWish, autoRolloverSurplus: autoRolloverSurplus,
    guessCategory: guessCategory, parseQuickInput: parseQuickInput, visionSysPrompt: visionSysPrompt, parseVisionResult: parseVisionResult,
    pendingSubs: pendingSubs, budgetStats: budgetStats,
    uid: uid, migrate: migrate, syncMerge: syncMerge, emptyState: emptyState
  };
});
