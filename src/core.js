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
  function payOf(key) { return byKey(PAYS, key) || { key: key || 'other', name: '其他方式', short: '其他', color: '#8a8f98' }; }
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

  /* 只算总额，给历史对比用，避免递归 */
  function rawTotal(state, ym) {
    var total = 0;
    txOfMonth(state.tx, ym).forEach(function (t) { total += Number(t.amount) || 0; });
    (state.subs || []).forEach(function (s) { total += subShare(s, ym); });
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
    var tx = txOfMonth(state.tx, ym);

    var txTotal = 0, bigTotal = 0;
    var byPay = {}, byCat = {}, bigItems = [];
    PAYS.forEach(function (p) { byPay[p.key] = 0; });
    CATS.forEach(function (c) { byCat[c.key] = 0; });

    tx.forEach(function (x) {
      var amt = Number(x.amount) || 0;
      txTotal += amt;
      byPay[x.pay] = (byPay[x.pay] || 0) + amt;
      var ck = byKey(CATS, x.cat) ? x.cat : 'other';
      byCat[ck] += amt;
      if (x.big) {
        bigTotal += amt;
        bigItems.push(x);
      }
    });

    var subItems = subItemsOf(state, ym);
    var subTotal = 0, chargedTotal = 0;
    subItems.forEach(function (s) {
      subTotal += s.share;
      chargedTotal += s.charge;
      byPay[s.pay] = (byPay[s.pay] || 0) + s.share;
      byCat.sub += s.share;
    });

    bigItems.sort(function (a, b) { return Number(b.amount) - Number(a.amount); });

    var total = round2(txTotal + subTotal);
    var daysCounted = r.days;
    if (ym === ymOf(t)) daysCounted = Math.max(1, Number(t.slice(8, 10)) || 1);
    if (ym > ymOf(t)) daysCounted = 1;

    /* 历史对比：往前找最多 3 个有数据的月 */
    var hist = [];
    for (var i = 1; i <= 6 && hist.length < 3; i++) {
      var pm = ymAdd(ym, -i);
      var pt = rawTotal(state, pm);
      var hasData = txOfMonth(state.tx, pm).length > 0 || (state.subs || []).some(function (s) { return subShare(s, pm) > 0; });
      if (hasData) hist.push({ ym: pm, total: pt });
    }
    var prevAvg = 0;
    if (hist.length) {
      prevAvg = round2(hist.reduce(function (a, b) { return a + b.total; }, 0) / hist.length);
    }
    var deltaPct = prevAvg > 0 ? Math.round(((total - prevAvg) / prevAvg) * 100) : 0;

    var catList = CATS.map(function (c) {
      return { key: c.key, name: c.name, icon: c.icon, amount: round2(byCat[c.key]) };
    }).filter(function (c) { return c.amount > 0; }).sort(function (a, b) { return b.amount - a.amount; });

    var payList = PAYS.map(function (p) {
      return { key: p.key, name: p.name, short: p.short, color: p.color, amount: round2(byPay[p.key] || 0) };
    }).sort(function (a, b) { return b.amount - a.amount; });

    /* 异常判断 */
    var anomalies = [];
    if (prevAvg >= 100 && total > prevAvg * 1.5 && total - prevAvg > 200) {
      anomalies.push({
        kind: 'up',
        title: '本月花得比平时多 ' + deltaPct + '%',
        text: '近 ' + hist.length + ' 个月平均 ¥' + money(prevAvg) + '，这个月 ¥' + money(total) +
          (bigTotal > 0 ? '，其中大额特别支出 ¥' + money(bigTotal) + '。' : '。')
      });
    }
    if (bigTotal > 0 && total > 0 && bigTotal / total >= 0.3) {
      var topBig = bigItems[0];
      anomalies.push({
        kind: 'big',
        title: '大额支出占了这个月的 ' + Math.round(pct(bigTotal, total)) + '%',
        text: '单笔最大是 ' + (topBig.note || catOf(topBig.cat).name) + ' ¥' + money(topBig.amount) + '，其余日常花费 ¥' + money(txTotal - bigTotal) + '。'
      });
    }
    (function () {
      /* 分类突增：拿历史月份分类均值对比 */
      var cats = {};
      for (var i = 1; i <= 3; i++) {
        var pm = ymAdd(ym, -i);
        txOfMonth(state.tx, pm).forEach(function (x) {
          var ck = byKey(CATS, x.cat) ? x.cat : 'other';
          cats[ck] = (cats[ck] || 0) + (Number(x.amount) || 0);
        });
      }
      var best = null;
      catList.forEach(function (c) {
        if (c.key === 'sub') return;
        var avg = (cats[c.key] || 0) / 3;
        var spike = avg > 0 && c.amount > 300 && c.amount > avg * 2;
        var fresh = avg < 1 && c.amount >= 500;
        if (!spike && !fresh) return;
        var gap = c.amount - avg;
        if (!best || gap > best.gap) best = { c: c, avg: avg, gap: gap, fresh: fresh };
      });
      if (best) {
        anomalies.push({
          kind: 'cat',
          title: best.fresh
            ? '这个月第一次在「' + best.c.name + '」上花大钱'
            : best.c.name + '是平时的 ' + (Math.round(best.c.amount / best.avg * 10) / 10) + ' 倍',
          text: '这个月 ¥' + money(best.c.amount) +
            (best.fresh ? '，前三个月基本没在这一类上花钱。' : '，前三个月平均每月 ¥' + money(best.avg) + '。')
        });
      }
    })();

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
      prevAvg: prevAvg,
      prevCount: hist.length,
      deltaPct: deltaPct,
      byPay: payList,
      byCat: catList,
      subItems: subItems,
      bigItems: bigItems.map(function (x) {
        return { id: x.id, date: x.date, note: x.note || '', cat: x.cat, pay: x.pay, amount: round2(x.amount) };
      }),
      anomalies: anomalies,
      tx: tx.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; })
    };
    stats.text = summaryText(stats);
    return stats;
  }

  /* ---------------- 总结文字 ---------------- */

  function summaryText(s) {
    var out = [];
    if (!s.total) {
      return s.label + '没有记录支出。';
    }
    var dailyOnly = round2(s.txTotal - s.bigTotal);
    var first = s.label + '总支出 ¥' + money(s.total) + '，日均 ¥' + money(s.daily) + '。';
    var parts = [];
    if (dailyOnly) parts.push('日常 ¥' + money(dailyOnly));
    if (s.subTotal) parts.push('订阅均摊 ¥' + money(s.subTotal));
    if (s.bigTotal) parts.push('大额特别支出 ¥' + money(s.bigTotal));
    if (parts.length) first += '其中' + parts.join('、') + '。';
    out.push(first);

    if (s.prevAvg > 0) {
      if (s.deltaPct > 10) {
        out.push('比近 ' + s.prevCount + ' 个月的平均（¥' + money(s.prevAvg) + '）高 ' + s.deltaPct + '%，' +
          (s.bigTotal > 0 ? '主要是大额支出拉高的。' : '这个月手松了点。'));
      } else if (s.deltaPct < -10) {
        out.push('比近 ' + s.prevCount + ' 个月的平均（¥' + money(s.prevAvg) + '）低 ' + Math.abs(s.deltaPct) + '%，控制得不错。');
      } else {
        out.push('和近 ' + s.prevCount + ' 个月的平均（¥' + money(s.prevAvg) + '）差不多。');
      }
    } else {
      out.push('这是第一笔有数据的月份，之后就能和历史对比了。');
    }

    if (s.byPay && s.byPay.length) {
      var ps = s.byPay.filter(function (p) { return p.amount > 0; }).map(function (p) {
        var pv = pct(p.amount, s.total);
        return p.name + ' ¥' + money(p.amount) + '（' + ((pv > 0 && pv < 1) ? '<1' : String(Math.round(pv))) + '%）';
      });
      if (ps.length) out.push('支付方式：' + ps.join('、') + '。');
    }

    if (s.byCat.length) {
      var cs = s.byCat.slice(0, 3).map(function (c) {
        return c.name + ' ¥' + money(c.amount);
      });
      out.push('花得最多的是' + cs.join('、') + '。');
    }

    if (s.subItems.length) {
      var charged = s.subItems.filter(function (x) { return x.charge > 0; });
      var line = '订阅 ' + s.subItems.length + ' 项，均摊到每月 ¥' + money(s.subTotal) + '。';
      if (charged.length) {
        line += '本月实际扣款 ¥' + money(s.chargedTotal) + '（' + charged.map(function (x) {
          return x.name + ' ' + x.cycleName + ' ¥' + money(x.charge);
        }).join('、') + '）。';
      } else {
        line += '本月没有订阅扣款。';
      }
      out.push(line);
    }

    var bigs = s.bigItems || [];
    if (bigs.length) {
      var names = bigs.slice(0, 3).map(function (b) {
        return (b.note || catOf(b.cat).name) + ' ¥' + money(b.amount);
      });
      out.push('大额支出 ' + bigs.length + ' 笔：' + names.join('、') + (bigs.length > 3 ? ' 等' : '') + '。');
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
    (state.subs || []).forEach(function (s) {
      var m = ymOf(s.start);
      if (m && m < first) first = m;
    });
    var out = [];
    var ym = first;
    for (var i = 0; i < 120 && ym <= cur; i++) {
      var hasTx = txOfMonth(state.tx, ym).length > 0;
      var hasSub = (state.subs || []).some(function (s) { return subShare(s, ym) > 0; });
      if (hasTx || hasSub) out.push(ym);
      ym = ymAdd(ym, 1);
    }
    return out.sort().reverse();
  }

  /* 数据指纹：内容变了就说明快照过期 */
  function signature(state, ym) {
    var r = monthRange(ym);
    var tx = (state.tx || []).filter(function (t) { return t.date >= r.first && t.date <= r.last; })
      .map(function (t) { return [t.id, t.date, round2(t.amount), t.pay, t.cat, t.big ? 1 : 0, t.note || '']; })
      .sort(function (a, b) { return String(a[0]) < String(b[0]) ? -1 : 1; });
    var subs = (state.subs || []).filter(function (s) {
      return s.start && s.start <= r.last;
    }).map(function (s) {
      return [s.id, s.name, round2(s.amount), s.cycle, s.start, s.endDate || '', s.pay];
    }).sort(function (a, b) { return String(a[0]) < String(b[0]) ? -1 : 1; });
    return JSON.stringify([ym, tx, subs]);
  }

  /* ---------------- 预算与快速记账 ---------------- */

  var QUICK_CAT_RULES = [
    { key: 'food', re: /早餐|早饭|午餐|午饭|晚餐|晚饭|宵夜|夜宵|外卖|食堂|饭|餐|面|粉|饺|包子|奶茶|咖啡|饮料|水|果汁|水果|零食|面包|蛋糕|KFC|kfc|肯德基|麦当劳|汉堡|炸鸡|火锅|烧烤|小吃|瑞幸|星巴克|茶/ },
    { key: 'traffic', re: /地铁|公交|打车|滴滴|高德|出租|高铁|火车|机票|航班|骑行|单车|共享|停车|加油|油费|高速|过路/ },
    { key: 'digital', re: /手机|电脑|平板|耳机|键盘|鼠标|显示器|内存|硬盘|SSD|充电|数据线|数码|配件|iPad|Mac|显卡/ },
    { key: 'game', re: /游戏|Steam|steam|Switch|PS5|充值|氪金|皮肤|点卡|月卡/ },
    { key: 'fun', re: /电影|KTV|ktv|演出|演唱会|门票|旅游|桌游|密室|剧本杀|酒吧|台球|展览|娱乐/ },
    { key: 'study', re: /书|教材|课程|网课|学费|考试|报名|文具|打印|复印|资料|学习|笔记|词典/ },
    { key: 'home', re: /房租|水费|电费|燃气|物业|宽带|网费|住宿|日用|纸巾|洗衣|洗发|牙膏|沐浴|家居|家具|维修/ },
    { key: 'health', re: /药|医院|挂号|体检|看病|牙科|口罩|保健|创可贴|诊所|医疗/ },
    { key: 'social', re: /红包|份子|礼物|请客|聚餐|生日|送礼|人情|转账/ },
    { key: 'shop', re: /衣|裤|鞋|帽|包|淘宝|京东|拼多多|天猫|超市|囤货|购买|买|购物|护肤|化妆/ }
  ];

  function guessCategory(name) {
    var s = String(name || '');
    for (var i = 0; i < QUICK_CAT_RULES.length; i++) {
      if (QUICK_CAT_RULES[i].re.test(s)) return QUICK_CAT_RULES[i].key;
    }
    return 'other';
  }

  function detectPay(text) {
    var s = String(text || '');
    if (/支付宝|alipay/i.test(s)) return { key: 'alipay', rest: s.replace(/支付宝|alipay/ig, ' ') };
    if (/微信|wechat|wx/i.test(s)) return { key: 'wechat', rest: s.replace(/微信|wechat|wx/ig, ' ') };
    if (/工商银行卡|工行卡|工商银行|工行|icbc/i.test(s)) return { key: 'icbc', rest: s.replace(/工商银行卡|工行卡|工商银行|工行|icbc/ig, ' ') };
    return { key: null, rest: s };
  }

  /* 解析自然语言快速记账：支持单笔/多笔自动拆单（例如："晚饭 35 零食 12" 或 "午饭23, 奶茶12"） */
  function parseQuickInput(text, opts) {
    var o = opts || {};
    var defaultPay = o.defaultPay || 'alipay';
    var bigThreshold = typeof o.bigThreshold === 'number' ? o.bigThreshold : 500;
    var raw = String(text || '').trim();
    if (!raw) return [];

    // 先剔除“自动拆单”等口语提示（以防误粘贴）和全局支付方式
    var payInfo = detectPay(raw);
    var pay = payInfo.key || defaultPay;
    var cleaned = payInfo.rest.replace(/[¥￥元块]/g, ' ');

    // 匹配「名称 金额」或「金额 名称」组合，支持中文/英文逗号、顿号、分号、空格分隔
    var chunks = cleaned.split(/[,，、;；\n]+/);
    var items = [];
    var pairRe = /([^\d\s]+)\s*(\d+(?:\.\d{1,2})?)|(\d+(?:\.\d{1,2})?)\s*([^\d\s]+)/g;

    chunks.forEach(function (chunk) {
      var seg = chunk.trim();
      if (!seg) return;
      pairRe.lastIndex = 0;
      var matchedAny = false;
      var m;
      while ((m = pairRe.exec(seg)) !== null) {
        matchedAny = true;
        var note = (m[1] || m[4] || '').trim();
        var amt = round2(Number(m[2] || m[3]));
        if (!amt || amt <= 0) continue;
        var cat = guessCategory(note);
        items.push({
          note: note || catOf(cat).name,
          amount: amt,
          cat: cat,
          pay: pay,
          big: amt >= bigThreshold
        });
      }
      if (!matchedAny && /^\d+(?:\.\d{1,2})?$/.test(seg)) {
        var solo = round2(Number(seg));
        if (solo > 0) {
          items.push({
            note: '其他支出',
            amount: solo,
            cat: 'other',
            pay: pay,
            big: solo >= bigThreshold
          });
        }
      }
    });
    return items;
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
      daysLeft = Math.max(1, r.days - td + 1);
    } else if (ym > cur) {
      daysLeft = r.days;
    }
    var dailyAvailable = daysLeft > 0 ? round2(remaining / daysLeft) : 0;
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
    if (!s.summaries || typeof s.summaries !== 'object') s.summaries = {};
    if (!s.settings || typeof s.settings !== 'object') s.settings = {};
    if (typeof s.settings.bigThreshold !== 'number') s.settings.bigThreshold = 500;
    if (typeof s.settings.monthlyBudget !== 'number' || s.settings.monthlyBudget < 0) s.settings.monthlyBudget = 2500;
    if (typeof s.settings.kfcPrice !== 'number' || s.settings.kfcPrice <= 0) s.settings.kfcPrice = 35;
    return s;
  }

  function emptyState() {
    return migrate({ version: 1, tx: [], subs: [], summaries: {}, settings: { bigThreshold: 500, monthlyBudget: 2500, kfcPrice: 35 } });
  }

  return {
    PAYS: PAYS, CATS: CATS, CYCLES: CYCLES,
    payOf: payOf, catOf: catOf, cycleOf: cycleOf,
    ymd: ymd, parseYMD: parseYMD, todayStr: todayStr, addDays: addDays,
    addMonthsClamped: addMonthsClamped, diffDays: diffDays,
    ymOf: ymOf, ymAdd: ymAdd, ymLabel: ymLabel, ymShort: ymShort,
    monthRange: monthRange, daysInMonth: daysInMonth,
    round2: round2, money: money, moneyShort: moneyShort, pct: pct,
    subShare: subShare, subCharge: subCharge, nextBill: nextBill, subMonthly: subMonthly,
    txOfMonth: txOfMonth, subItemsOf: subItemsOf, monthStats: monthStats,
    summaryText: summaryText, monthsWithData: monthsWithData, signature: signature,
    guessCategory: guessCategory, parseQuickInput: parseQuickInput,
    pendingSubs: pendingSubs, budgetStats: budgetStats,
    uid: uid, migrate: migrate, emptyState: emptyState
  };
});
