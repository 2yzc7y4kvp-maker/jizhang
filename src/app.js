/* 月账 —— 界面与交互 */
(function () {
  'use strict';

  var J = window.JZ;
  var KEY = 'jz.v1';
  var VERSION = '1.1';
  var state = null;
  var storageOK = true;
  var demoMode = false;
  var ui = {
    mode: 'tx',          // tx | sub
    cat: 'food',
    pay: 'alipay',
    subPay: 'wechat',
    subCycle: 'monthly',
    homeYM: J.ymOf(J.todayStr()),
    listYM: J.ymOf(J.todayStr()),
    lastDate: J.todayStr(),
    filter: 'all',
    monthYM: null,
    statScope: 'month',  // month | year
    statDay: null
  };
  var toastTimer = null;

  /* ================= 极简线性 SVG 图标 ================= */

  var CAT_SVGS = {
    food: '<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M8.5 7c0-1 .8-1.5.8-2.5M12 7c0-1 .8-1.5.8-2.5M15.5 7c0-1 .8-1.5.8-2.5"/>',
    fries: '<path d="M6 10h12l-1.4 10H7.4z"/><path d="M8.2 10 7.4 4M10.8 10V3.5M13.2 10V4M15.8 10l.8-5.5"/>',
    drink: '<path d="M7 8h10l-1.2 12H8.2z"/><path d="M5.5 8h13M13.5 8l1.2-4.5H17"/>',
    snack: '<ellipse cx="12" cy="12" rx="4.5" ry="3.2" transform="rotate(-35 12 12)"/><path d="M8.4 14.5 5 16l.8-2.8L4 11l3 .4M15.6 9.5 19 8l-.8 2.8L20 13l-3-.4"/>',
    traffic: '<rect x="5" y="4" width="14" height="12" rx="3"/><path d="M5 10h14M8.5 19.5l1.5-3.5M15.5 19.5 14 16"/><circle cx="9" cy="13.2" r=".8" fill="currentColor" stroke="none"/><circle cx="15" cy="13.2" r=".8" fill="currentColor" stroke="none"/>',
    shop: '<path d="M6 8h12l-1 12H7z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    digital: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2.5 19h19"/>',
    game: '<path d="M6.5 9h11a4 4 0 0 1 3.7 5.5l-.8 2a2.2 2.2 0 0 1-3.6.7L15 15.5H9l-1.8 1.7a2.2 2.2 0 0 1-3.6-.7l-.8-2A4 4 0 0 1 6.5 9z"/><path d="M8 11.5v3M6.5 13h3"/><circle cx="15.8" cy="12.2" r=".8" fill="currentColor" stroke="none"/><circle cx="17.2" cy="13.8" r=".8" fill="currentColor" stroke="none"/>',
    fun: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M7.5 5v14M16.5 5v14M3.5 9.5h4M3.5 14.5h4M16.5 9.5h4M16.5 14.5h4"/>',
    study: '<path d="M4.5 5.5h6a2 2 0 0 1 2 2v12a1.6 1.6 0 0 0-1.6-1.6H4.5zM19.5 5.5h-6a2 2 0 0 0-2 2v12a1.6 1.6 0 0 1 1.6-1.6h6.4z"/>',
    home: '<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/>',
    health: '<rect x="4" y="6" width="16" height="12" rx="3"/><path d="M12 9v6M9 12h6"/>',
    social: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M3 9h18M12 9v11M12 9c-1.5-3-5-3-5-1s3 1 5 1zm0 0c1.5-3 5-3 5-1s-3 1-5 1z"/>',
    sub: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M8 3.5v3M16 3.5v3"/>',
    other: '<circle cx="6.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="17.5" cy="12" r="1.4" fill="currentColor" stroke="none"/>'
  };

  function iconSvg(key) {
    var inner = CAT_SVGS[key] || CAT_SVGS.other;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>';
  }

  function noteIcon(note, isSub) {
    if (isSub) return iconSvg('sub');
    var n = String(note || '');
    if (/KFC|kfc|肯德基|薯条|麦当劳|炸鸡|汉堡/.test(n)) return iconSvg('fries');
    if (/奶茶|咖啡|瑞幸|星巴克|茶|饮料|果汁/.test(n)) return iconSvg('drink');
    if (/零食|糖|饼干|薯片|巧克力|面包|蛋糕/.test(n)) return iconSvg('snack');
    var key = J.guessCategory(n);
    return iconSvg(key);
  }

  function shortDayHead(dateStr) {
    var today = J.todayStr();
    var yest = J.addDays(today, -1);
    var p = J.parseYMD(dateStr);
    var md = (p.m < 10 ? '0' : '') + p.m + '.' + (p.d < 10 ? '0' : '') + p.d;
    if (dateStr === today) return '<b>今天</b><small>' + md + '</small>';
    if (dateStr === yest) return '<b>昨天</b><small>' + md + '</small>';
    return '<b>' + md + '</b><small>' + weekday(dateStr) + '</small>';
  }

  /* ================= 基础工具 ================= */

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function parseAmount(v) {
    var s = String(v == null ? '' : v).replace(/[^\d.]/g, '');
    var n = Number(s);
    if (!isFinite(n) || n <= 0) return 0;
    return Math.round(n * 100) / 100;
  }

  function toast(msg) {
    var el = $('#toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1900);
  }

  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  function weekday(dateStr) {
    var p = J.parseYMD(dateStr);
    var d = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
    return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d];
  }

  function dayLabel(dateStr) {
    var p = J.parseYMD(dateStr);
    return p.m + '月' + p.d + '日';
  }

  function pctText(part, whole) {
    var v = J.pct(part, whole);
    if (part > 0 && v < 1) return '<1';
    return String(Math.round(v));
  }

  function payDot(payKey) {
    var p = J.payOf(payKey);
    return '<span class="paydot" style="background:' + p.color + '"></span>';
  }

  function backBtn(href) {
    return '<a class="back-btn" href="' + href + '" aria-label="返回">' +
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M15 5l-7 7 7 7"/></svg></a>';
  }

  /* ================= 存储 ================= */

  function testStorage() {
    try {
      localStorage.setItem('__jz_t', '1');
      localStorage.removeItem('__jz_t');
      return true;
    } catch (e) { return false; }
  }

  function loadState() {
    if (!storageOK) return J.emptyState();
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return J.emptyState();
      return J.migrate(JSON.parse(raw));
    } catch (e) {
      return J.emptyState();
    }
  }

  function save() {
    if (demoMode || !storageOK) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      toast('存不下了，先去设置里导出备份');
    }
  }

  function autoSnapshot() {
    var cur = J.ymOf(J.todayStr());
    var months = J.monthsWithData(state, J.todayStr());
    var changed = false;
    months.forEach(function (ym) {
      if (ym >= cur || state.summaries[ym]) return;
      var st = J.monthStats(state, ym);
      if (st.total <= 0) return;
      var slim = Object.assign({}, st);
      delete slim.tx;
      state.summaries[ym] = { at: new Date().toISOString(), sig: J.signature(state, ym), stats: slim, text: st.text };
      changed = true;
    });
    if (changed) save();
  }

  /* ================= 选择控件（分类/支付/周期） ================= */

  function wireChoices(root) {
    $$('[data-cat]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var scope = b.getAttribute('data-scope');
        $$('[data-scope="' + scope + '"][data-cat]', root).forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });
    $$('[data-pay]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var scope = b.getAttribute('data-scope');
        $$('[data-scope="' + scope + '"][data-pay]', root).forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });
    $$('[data-cycle]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var scope = b.getAttribute('data-scope');
        $$('[data-scope="' + scope + '"][data-cycle]', root).forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        var hint = $('[data-calc="' + scope + '"]', root);
        if (hint) updateCalc(root, scope, hint);
      });
    });
  }

  function getChoice(root, scope, attr) {
    var el = $('[data-scope="' + scope + '"][data-' + attr + '].on', root);
    return el ? el.getAttribute('data-' + attr) : null;
  }

  function updateCalc(root, scope, hint) {
    var input = $('#subAmount', root) || $('#shSubAmount', root);
    var amt = parseAmount(input ? input.value : '');
    var cycles = { monthly: 1, quarterly: 3, yearly: 12 };
    var cy = cycles[getChoice(root, scope, 'cycle')] || 1;
    var names = { 1: '每月', 3: '每季度', 12: '每年' };
    var m = amt / cy;
    if (!amt) {
      hint.textContent = '填上金额后，这里显示均摊到每月的数';
      return;
    }
    hint.innerHTML = '每' + (cy === 1 ? '月' : cy === 3 ? '季度' : '年') + '付 ¥' + J.money(amt) +
      '，均摊到每月 <b>¥' + J.money(m) + '</b>（÷' + cy + '）';
  }

  /* ================= 路由 ================= */

  function currentRoute() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    if (!h || h === 'home') return { name: 'home' };
    var m = h.match(/^month\/(\d{4}-\d{2})$/);
    if (m) return { name: 'month', ym: m[1] };
    if (['home', 'add', 'list', 'subs', 'summary', 'settings'].indexOf(h) >= 0) return { name: h };
    return { name: 'home' };
  }

  function render() {
    var r = currentRoute();
    var view = $('#view');
    var html = '';
    if (r.name === 'home') html = viewHome();
    else if (r.name === 'add') html = viewAdd();
    else if (r.name === 'list') html = viewList();
    else if (r.name === 'subs') html = viewSubs();
    else if (r.name === 'summary') html = viewSummary();
    else if (r.name === 'month') html = viewMonth(r.ym);
    else if (r.name === 'settings') html = viewSettings();
    view.innerHTML = html;

    renderTop(r);
    renderTabs(r);
    bindScreen(rootFor(r), r);
  }

  function rootFor() { return document.getElementById('view'); }

  function homeMonths() {
    var cur = J.ymOf(J.todayStr());
    var list = J.monthsWithData(state, J.todayStr());
    if (list.indexOf(cur) < 0) list.unshift(cur);
    if (list.indexOf(ui.homeYM) < 0) list.push(ui.homeYM);
    // 保证至少能往回切到最近 3 个月
    for (var i = 0; i < 3; i++) {
      var m = J.ymAdd(cur, -i);
      if (list.indexOf(m) < 0) list.push(m);
    }
    return list.sort().reverse();
  }

  function renderTop(r) {
    var box = $('#topRight');
    if (!box) return;
    if (r.name === 'home') {
      var months = homeMonths();
      var opts = months.map(function (ym) {
        return '<option value="' + ym + '"' + (ym === ui.homeYM ? ' selected' : '') + '>' + J.ymLabel(ym) + '</option>';
      }).join('');
      box.innerHTML = '<label class="month-pick" aria-label="选择月份">' +
        '<span>' + J.ymLabel(ui.homeYM) + '</span>' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>' +
        '<select id="homeMonthSelect">' + opts + '</select>' +
      '</label>';
      var sel = $('#homeMonthSelect', box);
      if (sel) {
        sel.addEventListener('change', function () {
          ui.homeYM = sel.value;
          ui.listYM = sel.value;
          render();
        });
      }
      return;
    }
    if (r.name === 'add') {
      box.innerHTML = '<div class="top-meta">' + J.ymLabel(J.ymOf(J.todayStr())) + '</div>';
      return;
    }
    box.innerHTML = '';
  }

  function renderTabs(r) {
    var active = { home: 'home', add: 'home', list: 'list', subs: 'subs', summary: 'summary', month: 'summary', settings: 'settings' }[r.name] || '';
    $$('.tab').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-tab') === active); });
  }

  /* ================= 首页（预算 + 快速记账 + 紧凑账单） ================= */

  function viewHome() {
    var ym = ui.homeYM;
    var bs = J.budgetStats(state, ym);
    var isOver = bs.remaining < 0;
    var barCls = isOver ? 'over' : (bs.ratio >= 85 ? 'warn' : '');
    var kfcText = isOver
      ? '超支约 <b>' + bs.kfcCount + '</b> 顿 KFC'
      : '约合 <b>' + bs.kfcCount + '</b> 顿 KFC';

    var tx = bs.stats.tx.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return (b.at || 0) - (a.at || 0);
    });
    var visible = tx.slice(0, 12);
    var groups = {};
    visible.forEach(function (t) {
      if (!groups[t.date]) groups[t.date] = [];
      groups[t.date].push(t);
    });
    var days = Object.keys(groups).sort().reverse();
    // 当日合计使用当月全部流水，避免截断时小计失真
    var dayTotals = {};
    tx.forEach(function (t) { dayTotals[t.date] = (dayTotals[t.date] || 0) + (Number(t.amount) || 0); });

    var listHtml = days.length
      ? days.map(function (d) {
          return '<div class="bill-group">' +
            '<div class="bill-dayhead"><div class="dl">' + shortDayHead(d) + '</div>' +
            '<span class="ds">¥' + J.money(dayTotals[d]) + '</span></div>' +
            groups[d].map(function (t) { return rowHtml(t, false, false); }).join('') +
          '</div>';
        }).join('') +
        (tx.length > visible.length ? '<a class="home-more" href="#/list">查看全部 ' + tx.length + ' 笔账单 →</a>' : '')
      : '<div class="home-empty">本月暂无账单，在上方输入即可记账</div>';

    return '<div class="screen">' +
      '<section class="budget-hero">' +
        '<div class="budget-label">' + (isOver ? '本月超支' : '本月剩余') + '</div>' +
        '<div class="budget-num' + (isOver ? ' over' : '') + '">¥' + J.money(Math.abs(bs.remaining)) + '</div>' +
        '<div class="budget-bar-row">' +
          '<div class="budget-track"><i class="budget-fill ' + barCls + '" style="width:' + bs.barPct + '%"></i></div>' +
          '<span class="budget-pct">' + bs.ratio.toFixed(1) + '%</span>' +
        '</div>' +
        '<div class="budget-spent">已支出 ¥' + J.money(bs.spent) + ' / 预算 ¥' + J.money(bs.budget) + '</div>' +
        '<div class="budget-metrics">' +
          '<div class="metric-col">' +
            '<small>每日可用</small>' +
            '<b' + (isOver ? ' class="over"' : '') + '>¥' + J.money(isOver ? 0 : bs.dailyAvailable) + '</b>' +
            '<span>' + (bs.daysLeft > 0 ? '剩余 ' + bs.daysLeft + ' 天' : '已过本月') + '</span>' +
          '</div>' +
          '<div class="metric-col">' +
            '<small>待扣订阅</small>' +
            '<b>¥' + J.money(bs.pendingSub) + '</b>' +
          '</div>' +
        '</div>' +
        '<div class="kfc-line">' + iconSvg('fries') + '<span>' + kfcText + '</span></div>' +
      '</section>' +
      '<section class="quick-card">' +
        '<div class="quick-head"><b>快速记账</b><a href="#/add">详细记账 ›</a></div>' +
        '<div class="quick-row">' +
          '<div class="quick-input-wrap">' +
            '<input id="quickInput" class="quick-input" type="text" placeholder="例如：晚饭 35 零食 12，自动拆单" autocomplete="off" enterkeyhint="done">' +
          '</div>' +
          '<button type="button" class="quick-go" id="quickGo" aria-label="记录">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="quick-preview empty" id="quickPreview"></div>' +
      '</section>' +
      '<section class="home-bills">' + listHtml + '</section>' +
    '</div>';
  }

  function bindHome() {
    var input = $('#quickInput');
    var goBtn = $('#quickGo');
    var prev = $('#quickPreview');
    if (!input || !goBtn) return;

    function refreshPreview() {
      if (!prev) return;
      var items = J.parseQuickInput(input.value, {
        defaultPay: ui.pay,
        bigThreshold: state.settings.bigThreshold || 500
      });
      if (!items.length) {
        prev.textContent = '';
        prev.classList.add('empty');
        return;
      }
      var sum = items.reduce(function (a, b) { return a + b.amount; }, 0);
      prev.textContent = items.length > 1
        ? '将拆为 ' + items.length + ' 笔 · 共 ¥' + J.money(sum) + '（' + items.map(function (x) { return x.note + ' ¥' + J.moneyShort(x.amount); }).join(' / ') + '）'
        : '识别：' + items[0].note + ' · ¥' + J.money(items[0].amount);
      prev.classList.remove('empty');
    }

    function submitQuick() {
      var raw = (input.value || '').trim();
      if (!raw) { input.focus(); return; }
      var items = J.parseQuickInput(raw, {
        defaultPay: ui.pay,
        bigThreshold: state.settings.bigThreshold || 500
      });
      if (!items.length) {
        toast('没识别出金额，试试「晚饭 35 零食 12」');
        input.focus();
        return;
      }
      var today = J.todayStr();
      var date = ui.homeYM === J.ymOf(today) ? today : (ui.homeYM + '-01');
      var now = Date.now();
      var total = 0;
      items.forEach(function (it, idx) {
        total += it.amount;
        state.tx.push({
          id: J.uid() + idx,
          date: date,
          amount: it.amount,
          pay: it.pay,
          note: it.note,
          big: !!it.big,
          at: now + idx
        });
      });
      ui.listYM = ui.homeYM;
      save();
      input.value = '';
      toast(items.length > 1 ? '已记 ' + items.length + ' 笔 · ¥' + J.money(total) : '已记下 ' + items[0].note + ' ¥' + J.money(total));
      render();
    }

    input.addEventListener('input', refreshPreview);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); submitQuick(); }
    });
    goBtn.addEventListener('click', submitQuick);
  }

  /* ================= 记一笔（详细表单 #/add） ================= */

  function catsHtml(selected, scope, withSub) {
    return J.CATS.filter(function (c) { return withSub || c.key !== 'sub'; }).map(function (c) {
      return '<button type="button" class="chip' + (c.key === selected ? ' on' : '') + '" data-cat="' + c.key + '" data-scope="' + scope + '">' +
        '<span class="ci">' + iconSvg(c.key) + '</span>' + c.name + '</button>';
    }).join('');
  }

  function paysHtml(selected, scope) {
    return J.PAYS.map(function (p) {
      return '<button type="button" class="pay' + (p.key === selected ? ' on' : '') + '" style="--pc:' + p.color + '" data-pay="' + p.key + '" data-scope="' + scope + '">' +
        '<span class="dot"></span>' + p.name + '</button>';
    }).join('');
  }

  function viewAdd() {
    var today = J.todayStr();
    var formDate = ui.lastDate || today;
    return '<div class="screen">' +
      '<div class="pagehead">' + backBtn('#/home') + '<h2>详细记账</h2></div>' +
      '<div class="seg mode-seg">' +
        '<button data-mode="tx" class="' + (ui.mode === 'tx' ? 'on' : '') + '">支出</button>' +
        '<button data-mode="sub" class="' + (ui.mode === 'sub' ? 'on' : '') + '">订阅</button>' +
      '</div>' +
      (ui.mode === 'tx' ? txFormHtml(formDate) : subFormHtml(today)) +
    '</div>';
  }

  function txFormHtml(today) {
    var th = state.settings.bigThreshold || 500;
    return '' +
      '<div class="amount-box">' +
        '<span class="cny">¥</span>' +
        '<input id="txAmount" class="amount-input" type="text" inputmode="decimal" placeholder="0.00" autocomplete="off" maxlength="10">' +
      '</div>' +
      '<div class="field">' +
        '<div class="flabel">备注</div>' +
        '<div class="fbox"><input id="txNote" placeholder="例如：KFC、午饭、地铁" maxlength="40" autocomplete="off"></div>' +
      '</div>' +
      '<div class="field">' +
        '<div class="flabel">支付方式</div>' +
        '<div class="pays" id="txPays">' + paysHtml(ui.pay, 'tx') + '</div>' +
      '</div>' +
      '<div class="field">' +
        '<label class="fbox"><span>日期</span><input id="txDate" type="date" value="' + today + '"></label>' +
      '</div>' +
      '<div class="switch-row">' +
        '<div class="sw-text"><b>特别支出 / 大额</b><small>超过 ¥' + th + ' 自动勾上，月统计里单独列出</small></div>' +
        '<button type="button" class="switch" id="txBig" aria-pressed="false"><i></i></button>' +
      '</div>' +
      '<button type="button" class="primary" id="txSave">记下这笔</button>';
  }

  function subFormHtml(today) {
    return '' +
      '<div class="field">' +
        '<div class="flabel">订阅名</div>' +
        '<div class="fbox"><input id="subName" placeholder="网易云音乐 / iCloud / 某某会员" maxlength="30"></div>' +
      '</div>' +
      '<div class="amount-box">' +
        '<span class="cny">¥</span>' +
        '<input id="subAmount" class="amount-input" type="text" inputmode="decimal" placeholder="0.00" autocomplete="off" maxlength="10">' +
      '</div>' +
      '<div class="field">' +
        '<div class="flabel">多久扣一次</div>' +
        '<div class="seg">' +
          '<button data-cycle="monthly" data-scope="sub" class="' + (ui.subCycle === 'monthly' ? 'on' : '') + '">月度</button>' +
          '<button data-cycle="quarterly" data-scope="sub" class="' + (ui.subCycle === 'quarterly' ? 'on' : '') + '">季度</button>' +
          '<button data-cycle="yearly" data-scope="sub" class="' + (ui.subCycle === 'yearly' ? 'on' : '') + '">年度</button>' +
        '</div>' +
        '<div class="calc-hint" data-calc="sub">填上金额后，这里显示均摊到每月的数</div>' +
      '</div>' +
      '<div class="field-row">' +
        '<label class="fbox"><span>第一次扣款</span><input id="subStart" type="date" value="' + today + '"></label>' +
        '<label class="fbox"><span>备注</span><input id="subNote" placeholder="选填" maxlength="40"></label>' +
      '</div>' +
      '<div class="field">' +
        '<div class="flabel">支付方式</div>' +
        '<div class="pays" id="subPays">' + paysHtml(ui.subPay, 'sub') + '</div>' +
      '</div>' +
      '<button type="button" class="primary" id="subSave">添加订阅</button>' +
      '<div class="tip">季度、年度订阅不会一次性算进当月，而是按天均摊到每个月。比如 ¥168 的年费，每个月只记 ¥14。</div>';
  }

  function recentHtml() {
    var today = J.todayStr();
    var list = state.tx.filter(function (t) { return t.date === today; })
      .sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    if (!list.length) return '';
    var sum = list.reduce(function (a, b) { return a + b.amount; }, 0);
    return '<div class="recent">' +
      '<h4><span>今天记了 ' + list.length + ' 笔 · ¥' + J.money(sum) + '</span><a href="#/list">看明细 →</a></h4>' +
      list.slice(0, 4).map(function (t) { return rowHtml(t, true); }).join('') +
      '</div>';
  }

  function rowHtml(t, noAct, showPay) {
    var label = J.displayNote(t);
    var p = J.payOf(t.pay);
    return '<button type="button" class="row"' + (noAct ? '' : ' data-act="open-tx" data-id="' + esc(t.id) + '"') + '>' +
      '<span class="cat-ico">' + noteIcon(label) + '</span>' +
      '<div class="row-main">' +
        '<span class="row-title">' + esc(label) + '</span>' +
        (showPay ? '<span class="row-cat">' + esc(p.short) + '</span>' : '') +
        (t.big ? '<span class="badge">大额</span>' : '') +
      '</div>' +
      '<span class="row-amt">¥' + J.money(t.amount) + '</span>' +
    '</button>';
  }

  function bindAdd() {
    $$('[data-mode]').forEach(function (b) {
      b.addEventListener('click', function () {
        ui.mode = b.getAttribute('data-mode');
        render();
      });
    });
    if (ui.mode === 'tx') bindAddTx(); else bindAddSub();
  }

  function bindAddTx() {
    var root = $('#view');
    wireChoices(root);

    var amount = $('#txAmount');
    var big = $('#txBig');
    var th = state.settings.bigThreshold || 500;
    var manual = false;

    function syncBig() {
      if (manual) return;
      var v = parseAmount(amount.value);
      big.classList.toggle('on', v >= th && v > 0);
      big.setAttribute('aria-pressed', big.classList.contains('on') ? 'true' : 'false');
    }

    amount.addEventListener('input', syncBig);
    big.addEventListener('click', function () {
      manual = true;
      big.classList.toggle('on');
      big.setAttribute('aria-pressed', big.classList.contains('on') ? 'true' : 'false');
    });

    $('#txSave').addEventListener('click', function () {
      var amt = parseAmount(amount.value);
      if (!amt) { toast('先填金额'); amount.focus(); return; }
      var date = $('#txDate').value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = J.todayStr();
      var pay = getChoice(root, 'tx', 'pay') || 'alipay';
      var note = ($('#txNote').value || '').trim() || '未备注';
      state.tx.push({
        id: J.uid(),
        date: date,
        amount: amt,
        pay: pay,
        note: note,
        big: big.classList.contains('on'),
        at: Date.now()
      });
      ui.pay = pay;
      ui.lastDate = date;
      ui.listYM = J.ymOf(date);
      save();
      toast('记下了 ' + note + ' ¥' + J.money(amt));
      render();
    });

    amount.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); amount.blur(); }
    });
  }

  function bindAddSub() {
    var root = $('#view');
    wireChoices(root);
    var amount = $('#subAmount');
    var hint = $('[data-calc="sub"]');
    amount.addEventListener('input', function () { updateCalc(root, 'sub', hint); });
    updateCalc(root, 'sub', hint);

    $('#subSave').addEventListener('click', function () {
      var name = ($('#subName').value || '').trim();
      var amt = parseAmount(amount.value);
      if (!name) { toast('给订阅起个名字'); $('#subName').focus(); return; }
      if (!amt) { toast('填一下每期金额'); amount.focus(); return; }
      var start = $('#subStart').value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) start = J.todayStr();
      state.subs.push({
        id: J.uid(),
        name: name,
        amount: amt,
        cycle: getChoice(root, 'sub', 'cycle') || 'monthly',
        start: start,
        endDate: null,
        pay: getChoice(root, 'sub', 'pay') || 'wechat',
        note: ($('#subNote').value || '').trim(),
        createdAt: Date.now()
      });
      ui.subCycle = getChoice(root, 'sub', 'cycle') || 'monthly';
      ui.subPay = getChoice(root, 'sub', 'pay') || 'wechat';
      save();
      var m = J.subMonthly(state.subs[state.subs.length - 1]);
      toast('订阅已添加，每月摊 ¥' + J.money(m));
      render();
    });
  }

  /* ================= 明细 ================= */

  function viewList() {
    var ym = ui.listYM;
    var st = J.monthStats(state, ym);
    var tx = st.tx.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return (b.at || 0) - (a.at || 0);
    });
    var list = tx.filter(function (t) {
      if (ui.filter === 'big') return t.big;
      if (ui.filter === 'all') return true;
      return t.pay === ui.filter;
    });

    var filters = [{ k: 'all', n: '全部' }, { k: 'big', n: '大额' }].concat(J.PAYS.map(function (p) {
      return { k: p.key, n: p.short };
    }));

    var groups = {};
    list.forEach(function (t) {
      if (!groups[t.date]) groups[t.date] = [];
      groups[t.date].push(t);
    });
    var days = Object.keys(groups).sort().reverse();

    var cur = J.ymOf(J.todayStr());
    var canNext = ym < cur;

    var subCard = '';
    if (st.subTotal > 0) {
      var subRows = J.subItemsOf(state, ym).map(function (s) {
        return '<div class="minirow">' +
          '<span class="n">' + esc(s.name) + '</span>' +
          '<span class="d">' + esc(s.cycleName) + ' ¥' + J.money(s.amount) + (s.charge ? ' · 本月扣款' : '') + '</span>' +
          '<span class="v">¥' + J.money(s.share) + '</span></div>';
      }).join('');
      subCard = '<div class="section-block" style="margin-top:16px">' +
        '<h3>本月订阅均摊 <span>¥' + J.money(st.subTotal) + '</span></h3>' + subRows +
      '</div>';
    }

    return '<div class="screen">' +
      '<div class="monthnav">' +
        '<button data-act="prev-month" aria-label="上月">‹</button>' +
        '<div class="mn-label">' + J.ymLabel(ym) + (ym === cur ? '<small>本月</small>' : '') + '</div>' +
        '<button data-act="next-month" aria-label="下月" style="' + (canNext ? '' : 'opacity:.25;pointer-events:none') + '">›</button>' +
      '</div>' +
      '<div class="strip">' +
        '<div><small>支出合计</small><b>¥' + J.money(st.total) + '</b></div>' +
        '<div><small>笔数</small><b>' + st.txCount + '</b></div>' +
        '<div><small>大额</small><b class="' + (st.bigTotal ? 'amber' : '') + '">¥' + J.moneyShort(st.bigTotal) + '</b></div>' +
      '</div>' +
      '<div class="filters">' + filters.map(function (f) {
        return '<button data-act="filter" data-filter="' + f.k + '" class="' + (ui.filter === f.k ? 'on' : '') + '">' + f.n + '</button>';
      }).join('') + '</div>' +
      (days.length ? days.map(function (d) {
        var sum = groups[d].reduce(function (a, b) { return a + b.amount; }, 0);
        return '<div class="bill-group">' +
          '<div class="bill-dayhead"><div class="dl">' + shortDayHead(d) + '</div><span class="ds">¥' + J.money(sum) + '</span></div>' +
          groups[d].map(function (t) { return rowHtml(t, false, true); }).join('') +
        '</div>';
      }).join('') : '<div class="empty"><p>' +
        (ui.filter === 'all'
          ? (st.subTotal > 0 ? '本月无流水，订阅均摊见下方' : '这个月还没有记录')
          : '这个筛选条件下没有记录') + '</p>' +
        '<button class="primary sm" style="max-width:200px;margin:0 auto" data-act="go-add">去记一笔</button></div>') +
      subCard +
    '</div>';
  }

  /* ================= 订阅 ================= */

  function activeSubs() {
    var today = J.todayStr();
    return state.subs.filter(function (s) { return !(s.endDate && s.endDate < today); });
  }

  function viewSubs() {
    var today = J.todayStr();
    var act = activeSubs();
    var monthly = act.reduce(function (a, s) { return a + J.subMonthly(s); }, 0);
    var ended = state.subs.filter(function (s) { return s.endDate && s.endDate < today; });

    var cards = act.slice().sort(function (a, b) { return J.subMonthly(b) - J.subMonthly(a); }).map(function (s) {
      var c = J.cycleOf(s.cycle);
      var nb = J.nextBill(s, today);
      var tagCls = c.key === 'quarterly' ? 'q' : c.key === 'yearly' ? 'y' : '';
      return '<button type="button" class="subcard" data-act="open-sub" data-id="' + esc(s.id) + '">' +
        '<div class="sub-top">' +
          '<span class="sub-name">' + esc(s.name) + '</span>' +
          '<span class="tag ' + tagCls + '">' + c.name + '</span>' +
          '<span class="sub-amt">¥' + J.money(s.amount) + '/' + (c.key === 'monthly' ? '月' : c.key === 'quarterly' ? '季' : '年') + '</span>' +
        '</div>' +
        '<div class="sub-meta">月均 <b>¥' + J.money(J.subMonthly(s)) + '</b>' +
          (nb ? ' · 下次 ' + nb + ' 扣款' : ' · 暂无下次扣款') +
          ' · ' + esc(J.payOf(s.pay).name) +
        '</div>' +
      '</button>';
    }).join('');

    var endedCards = ended.map(function (s) {
      var c = J.cycleOf(s.cycle);
      return '<button type="button" class="subcard off" data-act="open-sub" data-id="' + esc(s.id) + '">' +
        '<div class="sub-top">' +
          '<span class="sub-name">' + esc(s.name) + '</span>' +
          '<span class="tag">' + c.name + '</span>' +
          '<span class="sub-amt">¥' + J.money(s.amount) + '</span>' +
        '</div>' +
        '<div class="sub-meta">已结束 · ' + s.endDate + ' 停止</div>' +
      '</button>';
    }).join('');

    return '<div class="screen">' +
      '<div class="sub-hero">' +
        '<div class="sub-hero-label">每月订阅成本</div>' +
        '<div class="hero-num">¥' + J.money(monthly) + '<span>/ 月</span></div>' +
        '<div class="hero-sub">年化 ¥' + J.money(monthly * 12) + ' · ' + act.length + ' 项进行中</div>' +
      '</div>' +
      '<div class="section-title"><span>我的订阅</span><button data-act="new-sub">＋ 添加</button></div>' +
      (cards || '<div class="empty" style="padding:26px 0"><p>还没有订阅</p></div>') +
      (endedCards ? '<div class="section-title"><span>已结束</span></div>' + endedCards : '') +
      '<div class="tip">年费 / 季费按天均摊到每个月，实际扣款发生在扣款日当月。</div>' +
    '</div>';
  }

  /* ================= 统计总览（#/summary） ================= */

  function viewSummary() {
    var today = J.todayStr();
    var cur = J.ymOf(today);
    var months = J.monthsWithData(state, today);
    if (months.indexOf(cur) < 0) months.unshift(cur);
    if (!months.length) months = [cur];

    var year = cur.slice(0, 4);
    var yearTotal = 0, yearCount = 0;
    var statsByYM = {};
    months.forEach(function (ym) {
      var saved = state.summaries[ym];
      var st = saved ? saved.stats : J.monthStats(state, ym);
      statsByYM[ym] = st;
      if (ym.slice(0, 4) === year) {
        yearTotal += st.total;
        yearCount++;
      }
    });
    var yearAvg = yearCount > 0 ? J.round2(yearTotal / yearCount) : 0;
    var curLive = J.monthStats(state, cur);

    // 本月核心指标：日均 / 单笔最高 / 笔数
    var maxTx = null;
    curLive.tx.forEach(function (t) {
      if (!maxTx || Number(t.amount) > Number(maxTx.amount)) maxTx = t;
    });
    var actSubsCount = activeSubs().length;

    // 近 6 个月趋势柱状图（按时间正序）
    var trendYMs = [];
    for (var i = 5; i >= 0; i--) trendYMs.push(J.ymAdd(cur, -i));
    var trendData = trendYMs.map(function (ym) {
      var st = statsByYM[ym] || J.monthStats(state, ym);
      return { ym: ym, total: st.total, label: J.ymShort(ym) };
    });
    var maxTrend = Math.max.apply(null, trendData.map(function (d) { return d.total; }).concat([1]));
    var trendBars = trendData.map(function (d) {
      var h = d.total > 0 ? Math.max(8, Math.round((d.total / maxTrend) * 100)) : 5;
      var valText = d.total >= 1000 ? (d.total / 1000).toFixed(1) + 'k' : (d.total > 0 ? String(Math.round(d.total)) : '0');
      return '<a class="trend-col' + (d.ym === cur ? ' cur' : '') + '" href="#/month/' + d.ym + '">' +
        '<span class="trend-val">' + valText + '</span>' +
        '<div class="trend-bar-track"><i class="trend-bar" style="height:' + h + '%"></i></div>' +
        '<span class="trend-m">' + d.label + '</span>' +
      '</a>';
    }).join('');

    // 本月每日消费热力日历（周一为首列）
    var r = J.monthRange(cur);
    var pFirst = J.parseYMD(r.first);
    var firstDow = new Date(Date.UTC(pFirst.y, pFirst.m - 1, 1)).getUTCDay(); // 0=日..6=六
    var leadBlanks = (firstDow + 6) % 7;
    var byDay = {}, byDayCnt = {};
    curLive.tx.forEach(function (t) {
      byDay[t.date] = (byDay[t.date] || 0) + (Number(t.amount) || 0);
      byDayCnt[t.date] = (byDayCnt[t.date] || 0) + 1;
    });
    var dayVals = Object.keys(byDay).map(function (k) { return byDay[k]; });
    var maxDayAmt = Math.max.apply(null, dayVals.concat([1]));
    var peakDate = null, peakAmt = 0;
    Object.keys(byDay).forEach(function (d) {
      if (byDay[d] > peakAmt) { peakAmt = byDay[d]; peakDate = d; }
    });
    var todayDayNum = Number(today.slice(8, 10)) || 1;
    var zeroDays = 0;
    var calCells = [];
    for (var b = 0; b < leadBlanks; b++) calCells.push('<span class="cal-cell blank"></span>');
    for (var day = 1; day <= r.days; day++) {
      var ds = cur + '-' + (day < 10 ? '0' : '') + day;
      var amt = byDay[ds] || 0;
      var isFuture = ds > today;
      if (!isFuture && amt <= 0) zeroDays++;
      var lv = '';
      if (amt > 0) {
        var ratio = amt / maxDayAmt;
        lv = ratio >= 0.65 ? ' lv3' : (ratio >= 0.25 ? ' lv2' : ' lv1');
      }
      var cls = 'cal-cell' + lv + (ds === today ? ' today' : '') + (isFuture ? ' future' : '') + (ui.statDay === ds ? ' sel' : '');
      calCells.push('<button type="button" class="' + cls + '" data-act="stat-day" data-day="' + ds + '">' + day + '</button>');
    }
    var selDay = ui.statDay && ui.statDay.slice(0, 7) === cur ? ui.statDay : (peakDate || today);
    var selAmt = byDay[selDay] || 0;
    var selCnt = byDayCnt[selDay] || 0;
    var calDetail = selAmt > 0
      ? '<b>' + dayLabel(selDay) + '</b> · ' + selCnt + ' 笔 · ¥' + J.money(selAmt)
      : '<b>' + dayLabel(selDay) + '</b> · 无支出';

    // 支出排行 TOP 5（支持切换 本月 / 今年）
    var scope = ui.statScope === 'year' ? 'year' : 'month';
    var topNotes = [];
    var scopeTotal = 0;
    if (scope === 'month') {
      topNotes = curLive.byNote || [];
      scopeTotal = curLive.total;
    } else {
      var ymMap = {}, ySubTotal = 0;
      state.tx.forEach(function (t) {
        if (!t.date || t.date.slice(0, 4) !== year) return;
        var lbl = J.displayNote(t);
        var k = lbl.toLowerCase();
        if (!ymMap[k]) ymMap[k] = { key: k, name: lbl, amount: 0, count: 0 };
        ymMap[k].amount += Number(t.amount) || 0;
        ymMap[k].count += 1;
      });
      months.forEach(function (ym) {
        if (ym.slice(0, 4) === year) ySubTotal += (statsByYM[ym].subTotal || 0);
      });
      if (ySubTotal > 0) ymMap['__sub__'] = { key: '__sub__', name: '订阅均摊', amount: J.round2(ySubTotal), count: actSubsCount, isSub: true };
      topNotes = Object.keys(ymMap).map(function (k) {
        var it = ymMap[k];
        return { key: it.key, name: it.name, amount: J.round2(it.amount), count: it.count, isSub: !!it.isSub };
      }).filter(function (x) { return x.amount > 0; }).sort(function (a, b) { return b.amount - a.amount; });
      scopeTotal = yearTotal;
    }
    var maxNoteAmt = Math.max.apply(null, topNotes.map(function (n) { return n.amount; }).concat([1]));
    var topNoteBars = topNotes.length
      ? topNotes.slice(0, 5).map(function (n) {
          return '<div class="barline">' +
            '<div class="bar-top"><b>' + noteIcon(n.name, n.isSub) + esc(n.name) +
              (n.count > 1 ? '<span class="bar-sub">' + n.count + '笔</span>' : '') +
            '</b><span>¥' + J.money(n.amount) + ' · ' + pctText(n.amount, scopeTotal) + '%</span></div>' +
            '<div class="bar"><i style="width:' + Math.max(4, n.amount / maxNoteAmt * 100) + '%"></i></div>' +
          '</div>';
        }).join('')
      : '<div class="home-empty" style="padding:10px 0">暂无支出记录</div>';

    // 支付方式分布（本月）
    var activePays = (curLive.byPay || []).filter(function (p) { return p.amount > 0; });
    var paySection = '';
    if (activePays.length) {
      var payStack = activePays.map(function (p) {
        var w = curLive.total > 0 ? Math.max(4, Math.round((p.amount / curLive.total) * 1000) / 10) : 0;
        return '<i style="width:' + w + '%;background:' + p.color + ';opacity:.78"></i>';
      }).join('');
      var payLegend = activePays.map(function (p) {
        return '<span>' + payDot(p.key) + esc(p.short) + ' <small>¥' + J.moneyShort(p.amount) + ' · ' + pctText(p.amount, curLive.total) + '%</small></span>';
      }).join('');
      paySection = '<div class="section-block">' +
        '<h3>本月支付方式 <span>¥' + J.money(curLive.total) + '</span></h3>' +
        '<div class="stack-bar" style="margin:2px 0 4px">' + payStack + '</div>' +
        '<div class="pay-legend">' + payLegend + '</div>' +
      '</div>';
    }

    var cards = months.map(function (ym) {
      var saved = state.summaries[ym];
      var st = statsByYM[ym];
      var isCur = ym === cur;
      var status = isCur ? '本月进行中' : (saved ? '已保存' : '待生成');
      var cls = isCur ? 'pending' : (saved ? 'saved' : 'pending');
      var dailyOnly = Math.max(0, J.round2((st.txTotal || 0) - (st.bigTotal || 0)));
      return '<a class="mcard" href="#/month/' + ym + '">' +
        '<div class="mcard-l">' +
          '<b>' + J.ymLabel(ym) + '</b>' +
          '<small class="' + cls + '">' + status + '</small>' +
        '</div>' +
        '<div class="mcard-r">' +
          '<b>¥' + J.money(st.total) + '</b>' +
          '<small>日常 ' + J.moneyShort(dailyOnly) + ' · 订阅 ' + J.moneyShort(st.subTotal) + (st.bigTotal ? ' · 大额 ' + J.moneyShort(st.bigTotal) : '') + '</small>' +
        '</div>' +
        '<span class="mcard-arrow">›</span>' +
      '</a>';
    }).join('');

    return '<div class="screen">' +
      '<div class="stat-hero">' +
        '<div class="stat-hero-label">' + year + ' 年累计支出</div>' +
        '<div class="stat-hero-num">¥' + J.money(yearTotal) + '</div>' +
        '<div class="stat-hero-sub">共 ' + yearCount + ' 个月 · 月均 ¥' + J.money(yearAvg) + '</div>' +
      '</div>' +
      '<div class="stat-kpi">' +
        '<div><small>本月日均</small><b>¥' + J.money(curLive.daily) + '</b><span>已过 ' + todayDayNum + ' 天</span></div>' +
        '<div><small>本月最高单笔</small><b>' + (maxTx ? '¥' + J.moneyShort(maxTx.amount) : '¥0') + '</b><span>' + (maxTx ? esc(J.displayNote(maxTx)) : '暂无') + '</span></div>' +
        '<div><small>本月笔数</small><b>' + curLive.txCount + ' 笔</b><span>' + actSubsCount + ' 项订阅</span></div>' +
      '</div>' +
      '<div class="trend-wrap">' +
        '<div class="trend-head"><span>近 6 个月趋势</span><span>点击月份看详情</span></div>' +
        '<div class="trend-bars">' + trendBars + '</div>' +
      '</div>' +
      '<div class="cal-section">' +
        '<div class="cal-head"><b>' + J.ymLabel(cur) + ' 每日节律</b><span>' + zeroDays + ' 天无支出</span></div>' +
        '<div class="cal-wk"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div>' +
        '<div class="cal-grid">' + calCells.join('') + '</div>' +
        '<div class="cal-foot"><span>' + calDetail + '</span>' + (peakDate ? '<span>峰值 ' + dayLabel(peakDate) + ' · ¥' + J.moneyShort(peakAmt) + '</span>' : '') + '</div>' +
      '</div>' +
      '<div class="section-block">' +
        '<h3>支出排行 · 前 5 项' +
          '<span class="scope-tabs">' +
            '<button type="button" data-act="stat-scope" data-scope="month" class="' + (scope === 'month' ? 'on' : '') + '">本月</button>' +
            '<button type="button" data-act="stat-scope" data-scope="year" class="' + (scope === 'year' ? 'on' : '') + '">今年</button>' +
          '</span>' +
        '</h3>' +
        topNoteBars +
      '</div>' +
      paySection +
      '<div class="section-block">' +
        '<h3>月度归档 <span>' + months.length + ' 个月</span></h3>' +
        cards +
      '</div>' +
    '</div>';
  }

  /* ================= 月度统计页（#/month/YYYY-MM） ================= */

  function viewMonth(ym) {
    var saved = state.summaries[ym];
    var live = J.monthStats(state, ym);
    var st = saved ? saved.stats : live;
    var text = saved ? saved.text : live.text;
    var sig = J.signature(state, ym);
    var stale = saved ? saved.sig !== sig : false;
    var cur = J.ymOf(J.todayStr());
    ui.monthYM = ym;

    if (!st || (!st.total && !st.txCount && !(st.subItems && st.subItems.length))) {
      return '<div class="screen">' +
        '<div class="pagehead">' + backBtn('#/summary') + '<h2>' + J.ymLabel(ym) + '</h2></div>' +
        '<div class="empty"><p>这个月没有支出记录。</p>' +
        '<a class="primary sm" href="#/home" style="display:block;line-height:42px;text-decoration:none;text-align:center;max-width:200px;margin:0 auto">去记一笔</a></div>' +
      '</div>';
    }

    var dailyOnly = Math.max(0, J.round2((st.txTotal || 0) - (st.bigTotal || 0)));
    var noteList = (st.byNote && st.byNote.length) ? st.byNote : live.byNote;
    var maxPay = Math.max.apply(null, (st.byPay || []).map(function (p) { return p.amount; }).concat([1]));
    var maxNote = Math.max.apply(null, (noteList || []).map(function (n) { return n.amount; }).concat([1]));

    var dailyPct = st.total > 0 ? Math.round((dailyOnly / st.total) * 1000) / 10 : 0;
    var subPct = st.total > 0 ? Math.round((st.subTotal / st.total) * 1000) / 10 : 0;
    var bigPct = st.total > 0 ? Math.max(0, Math.round((100 - dailyPct - subPct) * 10) / 10) : 0;

    var noteBars = (noteList || []).slice(0, 6).map(function (n) {
      return '<div class="barline">' +
        '<div class="bar-top"><b>' + noteIcon(n.name, n.isSub) + esc(n.name) +
          (n.count > 1 ? '<span class="bar-sub">' + n.count + '笔</span>' : '') +
        '</b><span>¥' + J.money(n.amount) + ' · ' + pctText(n.amount, st.total) + '%</span></div>' +
        '<div class="bar"><i style="width:' + Math.max(4, n.amount / maxNote * 100) + '%"></i></div>' +
      '</div>';
    }).join('');

    var payBars = (st.byPay || []).filter(function (p) { return p.amount > 0; }).map(function (p) {
      return '<div class="barline">' +
        '<div class="bar-top"><b>' + payDot(p.key) + esc(p.name) + '</b><span>¥' + J.money(p.amount) + ' · ' + pctText(p.amount, st.total) + '%</span></div>' +
        '<div class="bar"><i style="width:' + Math.max(4, p.amount / maxPay * 100) + '%;opacity:.78"></i></div>' +
      '</div>';
    }).join('');

    var bigRows = (st.bigItems || []).map(function (b) {
      return '<div class="minirow">' +
        '<span class="n">' + esc(J.displayNote(b)) + '</span>' +
        '<span class="d">' + dayLabel(b.date) + ' · ' + esc(J.payOf(b.pay).short) + '</span>' +
        '<span class="v">¥' + J.money(b.amount) + '</span>' +
      '</div>';
    }).join('');

    var subRows = (st.subItems || []).map(function (s) {
      return '<div class="minirow">' +
        '<span class="n">' + esc(s.name) + (s.charge ? ' <span class="badge" style="background:var(--accent-soft);color:var(--accent)">本月扣款</span>' : '') + '</span>' +
        '<span class="d">' + esc(s.cycleName) + ' ¥' + J.money(s.amount) + '</span>' +
        '<span class="v">¥' + J.money(s.share) + '</span>' +
      '</div>';
    }).join('');

    var anoms = (st.anomalies || []).filter(function (a) { return a.kind !== 'cat'; }).map(function (a) {
      return '<div class="anom"><b>' + esc(a.title) + '</b><p>' + esc(a.text) + '</p></div>';
    }).join('');

    var deltaStr = st.prevAvg > 0
      ? ' · 较近 ' + st.prevCount + ' 月' + (st.deltaPct > 0 ? '高 ' + st.deltaPct + '%' : st.deltaPct < 0 ? '低 ' + Math.abs(st.deltaPct) + '%' : '持平')
      : '';

    var cashIn = st.txTotal;
    var cashOut = Math.round((st.txTotal + st.chargedTotal) * 100) / 100;

    var statusHtml = ym === cur
      ? '<span class="status-pill pending">进行中</span>'
      : (saved ? '<span class="status-pill">已封存</span>' : '<span class="status-pill pending">待封存</span>');

    var savedNote = saved
      ? '<div class="saved-note"><span class="dot2"></span>已保存于 ' + esc((saved.at || '').slice(0, 16).replace('T', ' ')) + (stale ? ' · 账本有变动，可重新生成' : '') + '</div>'
      : '<div class="saved-note"><span class="dot2" style="background:var(--warn)"></span>尚未封存，可点下方保存快照</div>';

    return '<div class="screen">' +
      '<div class="pagehead">' +
        backBtn('#/summary') +
        '<h2>' + J.ymLabel(ym) + statusHtml + '</h2>' +
        '<button type="button" class="head-act" data-act="copy-summary">复制</button>' +
      '</div>' +
      '<div class="big-total">' +
        '<small>当月总支出（含订阅均摊）</small>' +
        '<b>¥' + J.money(st.total) + '</b>' +
        '<em>日均 ¥' + J.money(st.daily) + ' · ' + st.txCount + ' 笔流水' + deltaStr + '</em>' +
      '</div>' +
      '<div class="split3">' +
        '<div><small><i class="sdot" style="background:var(--accent)"></i>日常</small><b>¥' + J.moneyShort(dailyOnly) + '</b></div>' +
        '<div><small><i class="sdot" style="background:var(--muted)"></i>订阅均摊</small><b>¥' + J.moneyShort(st.subTotal) + '</b></div>' +
        '<div><small><i class="sdot" style="background:var(--warn)"></i>大额特别</small><b class="w">¥' + J.moneyShort(st.bigTotal) + '</b></div>' +
      '</div>' +
      '<div class="stack-bar">' +
        (dailyPct > 0 ? '<i style="width:' + dailyPct + '%;background:var(--accent)"></i>' : '') +
        (subPct > 0 ? '<i style="width:' + subPct + '%;background:var(--muted)"></i>' : '') +
        (bigPct > 0 ? '<i style="width:' + bigPct + '%;background:var(--warn)"></i>' : '') +
      '</div>' +
      anoms +
      (noteBars ? '<div class="section-block"><h3>支出排行 <span>按备注 · 前 6 项</span></h3>' + noteBars + '</div>' : '') +
      (payBars ? '<div class="section-block"><h3>支付方式 <span>合计 ¥' + J.money(st.total) + '</span></h3>' + payBars + '</div>' : '') +
      (bigRows ? '<div class="section-block"><h3>大额 / 特别支出 <span>' + st.bigItems.length + ' 笔</span></h3>' + bigRows + '</div>' : '') +
      (subRows ? '<div class="section-block"><h3>订阅均摊 <span>共 ¥' + J.money(st.subTotal) + '</span></h3>' + subRows + '</div>' : '') +
      '<div class="section-block"><h3>现金流 <span>实际扣款</span></h3>' +
        '<div class="minirow"><span class="n">日常 + 大额支出</span><span class="v">¥' + J.money(cashIn) + '</span></div>' +
        '<div class="minirow"><span class="n">订阅实际扣款</span><span class="v">¥' + J.money(st.chargedTotal) + '</span></div>' +
        '<div class="minirow"><span class="n">合计从账户支出</span><span class="v">¥' + J.money(cashOut) + '</span></div>' +
      '</div>' +
      '<div class="summary-box"><h3>月度总结</h3><p class="summary-text">' + esc(text) + '</p>' + savedNote +
        '<div class="btn-row">' +
          '<button class="primary sm" data-act="save-summary">' + (saved ? '重新生成' : '保存这一页') + '</button>' +
          '<button class="primary sm ghost" data-act="copy-summary">复制文字</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function saveSummary(ym) {
    var st = J.monthStats(state, ym);
    var slim = Object.assign({}, st);
    delete slim.tx;
    state.summaries[ym] = {
      at: new Date().toISOString(),
      sig: J.signature(state, ym),
      stats: slim,
      text: st.text
    };
    save();
    toast('已保存 ' + J.ymLabel(ym) + ' 的总结');
    render();
  }

  function summaryExport(ym, st, text) {
    return '【' + J.ymLabel(ym) + ' 月账总结】\n总支出 ¥' + J.money(st.total) +
      '（日常 ¥' + J.money(st.txTotal - st.bigTotal) + ' / 订阅均摊 ¥' + J.money(st.subTotal) + ' / 大额 ¥' + J.money(st.bigTotal) + '）\n\n' +
      text + '\n\n—— 月账 App';
  }

  function copyText(t) {
    var done = function () { toast('已复制，可以直接发微信'); };
    var fail = function () {
      try {
        var ta = document.createElement('textarea');
        ta.value = t;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        done();
      } catch (e) {
        toast('复制不了，长按总结文字手动复制');
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(done, fail);
    } else fail();
  }

  /* ================= 设置 ================= */

  function viewSettings() {
    return '<div class="screen">' +
      '<div class="set-group">' +
        '<h3>预算与偏好</h3>' +
        '<div class="setrow">' +
          '<div class="st"><b>月度预算</b><small>首页剩余预算与每日可用按此计算</small></div>' +
          '<input type="number" id="setBudget" value="' + (state.settings.monthlyBudget != null ? state.settings.monthlyBudget : 2500) + '" step="100" min="0">' +
        '</div>' +
        '<div class="setrow">' +
          '<div class="st"><b>KFC 换算单价</b><small>每顿金额，用于首页剩余预算换算</small></div>' +
          '<input type="number" id="setKfc" value="' + (state.settings.kfcPrice || 35) + '" step="1" min="1">' +
        '</div>' +
        '<div class="setrow">' +
          '<div class="st"><b>大额阈值</b><small>单笔达到此金额自动标记为大额</small></div>' +
          '<input type="number" id="setBig" value="' + (state.settings.bigThreshold || 500) + '" step="100" min="0">' +
        '</div>' +
      '</div>' +
      '<div class="set-group">' +
        '<h3>数据与备份</h3>' +
        '<div class="setrow"><div class="st"><b>导出备份</b><small>流水、订阅与总结存为 .json</small></div><button class="act" data-act="export-json">导出</button></div>' +
        '<div class="setrow"><div class="st"><b>恢复备份</b><small>用 .json 备份覆盖当前账本</small></div><button class="act" data-act="import-json">导入</button></div>' +
        '<div class="setrow"><div class="st"><b>导出表格</b><small>流水导出为 .csv，可用 Excel 打开</small></div><button class="act" data-act="export-csv">导出</button></div>' +
        '<input type="file" id="importFile" accept=".json,application/json" style="display:none">' +
      '</div>' +
      '<div class="set-group">' +
        '<h3>其他</h3>' +
        '<div class="setrow"><div class="st"><b>载入示例数据</b><small>覆盖当前账本以预览效果</small></div><button class="act" data-act="demo">载入</button></div>' +
        '<div class="setrow"><div class="st"><b>清空所有数据</b><small>不可恢复，建议先导出备份</small></div><button class="act" style="color:var(--danger)" data-act="reset">清空</button></div>' +
      '</div>' +
      '<div class="set-group">' +
        '<h3>关于</h3>' +
        '<div class="about">' +
          '月账 <b>v' + VERSION + '</b> · 离线单文件，数据仅存于当前浏览器 localStorage。' +
          (storageOK ? '' : '<div class="warnbox">当前浏览器禁止本地存储，关闭页面后数据将丢失。请换用 Chrome / Safari / Edge 或定期导出备份。</div>') +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function exportJSON() {
    var data = JSON.stringify(state, null, 2);
    downloadFile('记账备份-' + J.todayStr() + '.json', data, 'application/json');
    toast('备份已导出');
  }

  function exportCSV() {
    var rows = [['日期', '备注', '金额', '支付方式', '大额']];
    state.tx.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (t) {
      rows.push([
        t.date,
        J.displayNote(t),
        t.amount.toFixed(2),
        J.payOf(t.pay).name,
        t.big ? '是' : ''
      ]);
    });
    var csv = rows.map(function (r) {
      return r.map(function (c) {
        var s = String(c);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    }).join('\r\n');
    downloadFile('记账流水-' + J.todayStr() + '.csv', '\ufeff' + csv, 'text/csv');
    toast('流水已导出');
  }

  function downloadFile(name, content, type) {
    try {
      var blob = new Blob([content], { type: type + ';charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 1500);
    } catch (e) {
      toast('这个浏览器不支持下载，换个浏览器试试');
    }
  }

  function importJSON(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var obj = JSON.parse(String(reader.result));
        if (!obj || !Array.isArray(obj.tx) || !Array.isArray(obj.subs)) throw new Error('bad');
        if (!confirm('导入会覆盖现在的所有数据，确定？')) return;
        state = J.migrate(obj);
        save();
        toast('已恢复备份');
        go('#/home');
        render();
      } catch (e) {
        toast('这个文件不对，导入失败');
      }
    };
    reader.readAsText(file);
  }

  /* ================= 编辑弹层 ================= */

  function openMask(inner) {
    closeMask();
    var mask = document.createElement('div');
    mask.className = 'mask';
    mask.id = 'mask';
    mask.innerHTML = '<div class="sheet">' + inner + '</div>';
    document.body.appendChild(mask);
    mask.addEventListener('click', function (e) {
      if (e.target === mask) closeMask();
    });
    return mask;
  }

  function closeMask() {
    var m = $('#mask');
    if (m) m.parentNode.removeChild(m);
  }

  function openTxSheet(id) {
    var t = state.tx.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    var curNote = J.displayNote(t);
    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>改这笔</h3>' +
      '<p class="sub">' + t.date + ' · ' + esc(J.payOf(t.pay).name) + '</p>' +
      '<div class="amount-box"><span class="cny">¥</span>' +
        '<input id="shAmount" class="amount-input" type="text" inputmode="decimal" value="' + t.amount.toFixed(2) + '"></div>' +
      '<div class="field"><div class="flabel">备注</div><div class="fbox"><input id="shNote" maxlength="40" placeholder="例如：KFC、午饭" value="' + esc(curNote === '未备注' ? '' : curNote) + '"></div></div>' +
      '<div class="field"><div class="flabel">支付方式</div><div class="pays">' + paysHtml(t.pay, 'shtx') + '</div></div>' +
      '<div class="field"><label class="fbox"><span>日期</span><input id="shDate" type="date" value="' + t.date + '"></label></div>' +
      '<div class="switch-row"><div class="sw-text"><b>特别支出 / 大额</b><small>在月统计里单独列出</small></div>' +
        '<button type="button" class="switch' + (t.big ? ' on' : '') + '" id="shBig"><i></i></button></div>' +
      '<button class="primary" id="shSave">保存修改</button>' +
      '<button class="primary warn sm" id="shDel">删掉这笔</button>'
    );
    wireChoices(mask);
    var big = $('#shBig', mask);
    big.addEventListener('click', function () { big.classList.toggle('on'); });
    $('#shSave', mask).addEventListener('click', function () {
      var amt = parseAmount($('#shAmount', mask).value);
      if (!amt) { toast('金额不能为空'); return; }
      t.amount = amt;
      t.pay = getChoice(mask, 'shtx', 'pay') || t.pay;
      t.date = $('#shDate', mask).value || t.date;
      t.note = ($('#shNote', mask).value || '').trim() || '未备注';
      t.big = big.classList.contains('on');
      ui.listYM = J.ymOf(t.date);
      save();
      closeMask();
      toast('改好了');
      render();
    });
    $('#shDel', mask).addEventListener('click', function () {
      if (!confirm('删掉这笔 ¥' + J.money(t.amount) + '？')) return;
      state.tx = state.tx.filter(function (x) { return x.id !== id; });
      save();
      closeMask();
      toast('已删除');
      render();
    });
  }

  function openSubSheet(id) {
    var s = state.subs.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>改订阅</h3>' +
      '<p class="sub">月均 ¥' + J.money(J.subMonthly(s)) + ' · ' + J.cycleOf(s.cycle).name + ' ¥' + J.money(s.amount) + '</p>' +
      '<div class="field"><div class="flabel">订阅名</div><div class="fbox"><input id="shSubName" maxlength="30" value="' + esc(s.name) + '"></div></div>' +
      '<div class="amount-box"><span class="cny">¥</span>' +
        '<input id="shSubAmount" class="amount-input" type="text" inputmode="decimal" value="' + s.amount.toFixed(2) + '"></div>' +
      '<div class="field"><div class="flabel">多久扣一次</div>' +
        '<div class="seg">' +
          J.CYCLES.map(function (c) {
            return '<button data-cycle="' + c.key + '" data-scope="shsub" class="' + (s.cycle === c.key ? 'on' : '') + '">' + c.name + '</button>';
          }).join('') +
        '</div>' +
        '<div class="calc-hint" data-calc="shsub">均摊到每月</div>' +
      '</div>' +
      '<div class="field-row">' +
        '<label class="fbox"><span>第一次扣款</span><input id="shSubStart" type="date" value="' + s.start + '"></label>' +
        '<label class="fbox"><span>停用日期</span><input id="shSubEnd" type="date" value="' + (s.endDate || '') + '"></label>' +
      '</div>' +
      '<div class="field"><div class="flabel">支付方式</div><div class="pays">' + paysHtml(s.pay, 'shsub') + '</div></div>' +
      '<button class="primary" id="shSubSave">保存修改</button>' +
      '<button class="primary warn sm" id="shSubDel">删掉这个订阅</button>'
    );
    wireChoices(mask);
    var amt = $('#shSubAmount', mask);
    var hint = $('[data-calc="shsub"]', mask);
    amt.addEventListener('input', function () { updateCalc(mask, 'shsub', hint); });
    updateCalc(mask, 'shsub', hint);
    $('#shSubSave', mask).addEventListener('click', function () {
      var a = parseAmount($('#shSubAmount', mask).value);
      var name = ($('#shSubName', mask).value || '').trim();
      if (!name) { toast('名字不能空'); return; }
      if (!a) { toast('金额不能空'); return; }
      s.name = name;
      s.amount = a;
      s.cycle = getChoice(mask, 'shsub', 'cycle') || s.cycle;
      s.pay = getChoice(mask, 'shsub', 'pay') || s.pay;
      s.start = $('#shSubStart', mask).value || s.start;
      s.endDate = $('#shSubEnd', mask).value || null;
      save();
      closeMask();
      toast('订阅改好了');
      render();
    });
    $('#shSubDel', mask).addEventListener('click', function () {
      if (!confirm('删掉订阅「' + s.name + '」？\n历史月份里它摊的钱也会一起消失。\n如果只是退订，把上面的「停用日期」改成今天，历史就不会变。')) return;
      state.subs = state.subs.filter(function (x) { return x.id !== id; });
      save();
      closeMask();
      toast('订阅已删除');
      render();
    });
  }

  /* ================= 事件 ================= */

  function bindScreen(root, r) {
    if (r.name === 'home') bindHome();
    if (r.name === 'add') bindAdd();
    if (r.name === 'month') {
      var saves = $$('[data-act="save-summary"]', root);
      saves.forEach(function (b) {
        b.addEventListener('click', function () { saveSummary(ui.monthYM); });
      });
      var copies = $$('[data-act="copy-summary"]', root);
      copies.forEach(function (b) {
        b.addEventListener('click', function () {
          var saved = state.summaries[ui.monthYM];
          var st = saved ? saved.stats : J.monthStats(state, ui.monthYM);
          var text = saved ? saved.text : st.text;
          copyText(summaryExport(ui.monthYM, st, text));
        });
      });
    }
    if (r.name === 'settings') bindSettings();
  }

  function bindSettings() {
    var budget = $('#setBudget');
    if (budget) {
      budget.addEventListener('change', function () {
        var v = Number(budget.value);
        if (!isFinite(v) || v < 0) v = 2500;
        state.settings.monthlyBudget = Math.round(v * 100) / 100;
        budget.value = state.settings.monthlyBudget;
        save();
        toast('月度预算已设为 ¥' + J.money(state.settings.monthlyBudget));
      });
    }
    var kfc = $('#setKfc');
    if (kfc) {
      kfc.addEventListener('change', function () {
        var v = Number(kfc.value);
        if (!isFinite(v) || v <= 0) v = 35;
        state.settings.kfcPrice = Math.round(v * 100) / 100;
        kfc.value = state.settings.kfcPrice;
        save();
        toast('KFC 单价已设为 ¥' + state.settings.kfcPrice);
      });
    }
    var inp = $('#setBig');
    if (inp) {
      inp.addEventListener('change', function () {
        var v = Number(inp.value);
        if (!isFinite(v) || v < 0) v = 500;
        state.settings.bigThreshold = Math.round(v);
        save();
        toast('大额阈值改成 ¥' + state.settings.bigThreshold);
      });
    }
    var file = $('#importFile');
    if (file) {
      file.addEventListener('change', function () {
        if (file.files && file.files[0]) importJSON(file.files[0]);
        file.value = '';
      });
    }
  }

  function resetAll() {
    if (!confirm('确定清空所有记账数据？这个操作不可恢复，建议先导出备份。')) return;
    if (!confirm('再确认一次：真的要清空吗？')) return;
    state = J.emptyState();
    save();
    toast('已清空');
    go('#/home');
    render();
  }

  function loadDemo() {
    if (!confirm('载入示例数据会覆盖现在的账本，继续？')) return;
    state = demoState();
    save();
    autoSnapshot();
    toast('示例数据载入完成');
    go('#/home');
    render();
  }

  var actions = {
    'prev-month': function () {
      ui.listYM = J.ymAdd(ui.listYM, -1);
      render();
    },
    'next-month': function () {
      var cur = J.ymOf(J.todayStr());
      if (ui.listYM >= cur) return;
      ui.listYM = J.ymAdd(ui.listYM, 1);
      render();
    },
    'filter': function (el) {
      ui.filter = el.getAttribute('data-filter');
      render();
    },
    'stat-scope': function (el) {
      ui.statScope = el.getAttribute('data-scope') === 'year' ? 'year' : 'month';
      render();
    },
    'stat-day': function (el) {
      ui.statDay = el.getAttribute('data-day');
      render();
    },
    'open-tx': function (el) { openTxSheet(el.getAttribute('data-id')); },
    'open-sub': function (el) { openSubSheet(el.getAttribute('data-id')); },
    'new-sub': function () { ui.mode = 'sub'; go('#/add'); },
    'go-add': function () { go('#/add'); },
    'copy-summary': function () {},
    'export-json': exportJSON,
    'export-csv': exportCSV,
    'import-json': function () { var f = $('#importFile'); if (f) f.click(); },
    'demo': loadDemo,
    'reset': resetAll
  };

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'copy-summary' || act === 'save-summary') return; // 由 bindScreen 处理
    var fn = actions[act];
    if (fn) { e.preventDefault(); fn(el); }
  });

  /* ================= 示例数据 ================= */

  function demoState() {
    var today = J.todayStr();
    var cur = J.ymOf(today);
    var m1 = J.ymAdd(cur, -1), m2 = J.ymAdd(cur, -2), m3 = J.ymAdd(cur, -3);
    var todayDay = Number(today.slice(8, 10));
    function d(ym, day) { return ym + '-' + (day < 10 ? '0' : '') + day; }
    function tx(ym, day, amount, cat, pay, note, big) {
      return {
        id: J.uid() + Math.random().toString(36).slice(2, 5),
        date: d(ym, Math.min(day, ym === cur ? todayDay : 28)),
        amount: amount, cat: cat, pay: pay, note: note, big: !!big, at: Date.now()
      };
    }
    var list = [
      // 上上上月
      tx(m3, 3, 28, 'food', 'wechat', '早饭'),
      tx(m3, 8, 42.5, 'food', 'alipay', '和室友吃饭'),
      tx(m3, 12, 6, 'traffic', 'alipay', '地铁'),
      tx(m3, 14, 268, 'shop', 'icbc', '换季衣服'),
      tx(m3, 17, 89, 'fun', 'wechat', '电影两张'),
      tx(m3, 21, 1200, 'home', 'icbc', '房租'),
      tx(m3, 25, 31, 'food', 'wechat', '奶茶+水果'),
      tx(m3, 27, 45, 'study', 'alipay', '参考书'),
      // 上上月
      tx(m2, 2, 26, 'food', 'wechat', '早饭'),
      tx(m2, 6, 56, 'food', 'alipay', '食堂'),
      tx(m2, 9, 12, 'traffic', 'wechat', '公交'),
      tx(m2, 11, 899, 'digital', 'icbc', '降噪耳机', true),
      tx(m2, 15, 1200, 'home', 'icbc', '房租'),
      tx(m2, 18, 188, 'social', 'wechat', '同学生日'),
      tx(m2, 22, 72, 'food', 'alipay', '外卖'),
      tx(m2, 26, 39, 'fun', 'wechat', '视频会员月卡'),
      // 上月
      tx(m1, 1, 33, 'food', 'wechat', '早饭'),
      tx(m1, 4, 68, 'food', 'alipay', '食堂'),
      tx(m1, 7, 25, 'traffic', 'alipay', '打车'),
      tx(m1, 10, 1200, 'home', 'icbc', '房租'),
      tx(m1, 13, 158, 'shop', 'wechat', '日用品'),
      tx(m1, 16, 46, 'food', 'alipay', '外卖'),
      tx(m1, 19, 30, 'fun', 'wechat', '游戏打折'),
      tx(m1, 23, 128, 'study', 'alipay', '网课'),
      tx(m1, 26, 52, 'food', 'wechat', '水果'),
      // 本月
      tx(cur, 1, 21, 'food', 'wechat', '早饭'),
      tx(cur, 2, 6, 'traffic', 'alipay', '地铁'),
      tx(cur, 3, 699, 'digital', 'icbc', '内存条 32G ×2', true),
      tx(cur, 3, 894, 'game', 'alipay', '三个 3A 游戏', true),
      tx(cur, 4, 38, 'food', 'wechat', '食堂'),
      tx(cur, 4, 15, 'food', 'alipay', '咖啡'),
      tx(cur, 5, 215, 'shop', 'icbc', '超市囤货')
    ];
    var subs = [
      { id: 'demo-s1', name: '网易云音乐', amount: 168, cycle: 'yearly', start: J.addMonthsClamped(today, -6).slice(0, 7) + '-15', endDate: null, pay: 'icbc', note: '年费', createdAt: Date.now() },
      { id: 'demo-s2', name: 'iCloud 200G', amount: 21, cycle: 'monthly', start: J.ymAdd(cur, -4) + '-01', endDate: null, pay: 'wechat', note: '', createdAt: Date.now() },
      { id: 'demo-s3', name: 'AI 会员', amount: 420, cycle: 'quarterly', start: J.ymAdd(cur, -5) + '-20', endDate: null, pay: 'alipay', note: '季付', createdAt: Date.now() },
      { id: 'demo-s4', name: '某视频会员', amount: 25, cycle: 'monthly', start: J.ymAdd(cur, -9) + '-01', endDate: J.ymAdd(cur, -2) + '-10', pay: 'wechat', note: '', createdAt: Date.now() }
    ];
    return J.migrate({ version: 1, tx: list, subs: subs, summaries: {}, settings: { bigThreshold: 500 } });
  }

  /* ================= 启动 ================= */

  function init() {
    var q = new URLSearchParams(location.search);
    demoMode = q.get('demo') === '1';
    storageOK = testStorage();
    state = demoMode ? demoState() : loadState();
    autoSnapshot();

    $$('.tab').forEach(function (a) {
      a.addEventListener('click', function () {
        var tab = a.getAttribute('data-tab');
        if (tab === 'home' && location.hash === '#/add') {
          ui.mode = 'tx';
        }
      });
    });

    window.addEventListener('hashchange', function () {
      window.scrollTo(0, 0);
      render();
    });
    window.addEventListener('scroll', function () {
      var top = $('.top');
      if (top) top.classList.toggle('scrolled', window.scrollY > 4);
    }, { passive: true });

    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
