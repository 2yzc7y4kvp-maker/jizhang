/* 月账 —— 界面与交互 */
(function () {
  'use strict';

  var J = window.JZ;
  var KEY = 'jz.v1';
  var SYNC_KEY = 'jz.sync.v1';
  var AI_KEY = 'jz.ai.v1';
  var VERSION = '1.3';
  var state = null;
  var storageOK = true;
  var demoMode = false;
  var syncCfg = null;
  var aiCfg = null;
  var syncTimer = null;
  var syncing = false;
  var scanning = false;
  var ui = {
    mode: 'tx',          // tx | sub
    subTab: 'subs',      // subs | cards
    group: 'food',       // food | life | game
    subCycle: 'monthly',
    homeYM: J.ymOf(J.todayStr()),
    listYM: J.ymOf(J.todayStr()),
    lastDate: J.todayStr(),
    filter: 'all',       // all | food | life | game | big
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
    life: '<path d="M6 8h12l-1 12H7z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    traffic: '<rect x="5" y="4" width="14" height="12" rx="3"/><path d="M5 10h14M8.5 19.5l1.5-3.5M15.5 19.5 14 16"/><circle cx="9" cy="13.2" r=".8" fill="currentColor" stroke="none"/><circle cx="15" cy="13.2" r=".8" fill="currentColor" stroke="none"/>',
    digital: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2.5 19h19"/>',
    game: '<path d="M6.5 9h11a4 4 0 0 1 3.7 5.5l-.8 2a2.2 2.2 0 0 1-3.6.7L15 15.5H9l-1.8 1.7a2.2 2.2 0 0 1-3.6-.7l-.8-2A4 4 0 0 1 6.5 9z"/><path d="M8 11.5v3M6.5 13h3"/><circle cx="15.8" cy="12.2" r=".8" fill="currentColor" stroke="none"/><circle cx="17.2" cy="13.8" r=".8" fill="currentColor" stroke="none"/>',
    home: '<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/>',
    sub: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M8 3.5v3M16 3.5v3"/>',
    star: '<path d="M12 3.2l2.5 5.4 5.9.8-4.3 4.1 1 5.9L12 16.6l-5.1 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
    camera: '<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.2-1.8a1.5 1.5 0 0 1 1.2-.7h3a1.5 1.5 0 0 1 1.2.7L15.9 6h1.6A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.5" r="3.2"/>',
    other: '<circle cx="6.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="17.5" cy="12" r="1.4" fill="currentColor" stroke="none"/>'
  };

  function iconSvg(key) {
    var inner = CAT_SVGS[key] || CAT_SVGS.life;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>';
  }

  function groupIcon(groupKey, note) {
    var n = String(note || '');
    if (groupKey === 'food') {
      if (/KFC|kfc|肯德基|薯条|麦当劳|炸鸡|汉堡/.test(n)) return iconSvg('fries');
      if (/奶茶|咖啡|瑞幸|星巴克|茶|饮料|果汁/.test(n)) return iconSvg('drink');
      if (/零食|糖|饼干|薯片|巧克力|面包|蛋糕/.test(n)) return iconSvg('snack');
      return iconSvg('food');
    }
    if (groupKey === 'game') return iconSvg('game');
    if (/地铁|公交|打车|滴滴|高铁|机票|停车|油/.test(n)) return iconSvg('traffic');
    if (/房租|水费|电费|物业|宽带/.test(n)) return iconSvg('home');
    if (/手机|电脑|耳机|内存|键盘|鼠标|显示器|数码|iphone|ipad|mac|airpods|watch|平板/i.test(n)) return iconSvg('digital');
    return iconSvg('life');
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

  function save(opts) {
    if (demoMode || !storageOK) return;
    var o = opts || {};
    if (!o.keepTimestamp) state.updatedAt = Date.now();
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      toast('存不下了，先去设置里导出备份');
    }
    if (!o.skipSync) scheduleSyncPush();
  }

  /* ================= 云同步（GitHub 私有仓库，Token 仅存本机） ================= */

  function loadSyncCfg() {
    var def = { enabled: false, repo: '2yzc7y4kvp-maker/jizhang-data', path: 'ledger.json', token: '', sha: '', lastSyncAt: '', lastErr: '' };
    if (!storageOK) return def;
    try {
      var raw = localStorage.getItem(SYNC_KEY);
      if (!raw) return def;
      var o = JSON.parse(raw);
      return Object.assign(def, o || {});
    } catch (e) { return def; }
  }

  function saveSyncCfg() {
    if (!storageOK || !syncCfg) return;
    try { localStorage.setItem(SYNC_KEY, JSON.stringify(syncCfg)); } catch (e) {}
  }

  function ghEncodeB64(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function ghDecodeB64(b64) {
    var bin = atob(String(b64 || '').replace(/\s+/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function ghApiUrl(cfg) {
    var repo = String(cfg.repo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/, '').replace(/^\/+|\/+$/g, '');
    var path = String(cfg.path || 'ledger.json').trim().replace(/^\/+/, '');
    return 'https://api.github.com/repos/' + repo + '/contents/' + path;
  }

  function ghHeaders(cfg) {
    return {
      'Authorization': 'Bearer ' + String(cfg.token || '').trim(),
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json'
    };
  }

  function ghFetchRemote(cfg) {
    return fetch(ghApiUrl(cfg) + '?_t=' + Date.now(), {
      method: 'GET',
      headers: ghHeaders(cfg),
      cache: 'no-store'
    }).then(function (res) {
      if (res.status === 404) return { exists: false, sha: '', data: null };
      if (!res.ok) {
        return res.json().catch(function () { return {}; }).then(function (err) {
          throw new Error((err && err.message) ? err.message : ('HTTP ' + res.status));
        });
      }
      return res.json().then(function (j) {
        var text = ghDecodeB64(j.content || '');
        return { exists: true, sha: j.sha || '', data: J.migrate(JSON.parse(text)) };
      });
    });
  }

  function ghPutRemote(cfg, dataObj, sha, message) {
    var body = {
      message: message || ('sync ledger ' + new Date().toISOString().slice(0, 19)),
      content: ghEncodeB64(JSON.stringify(dataObj, null, 2))
    };
    if (sha) body.sha = sha;
    return fetch(ghApiUrl(cfg), {
      method: 'PUT',
      headers: ghHeaders(cfg),
      body: JSON.stringify(body)
    }).then(function (res) {
      if (res.status === 409) return { conflict: true };
      if (!res.ok) {
        return res.json().catch(function () { return {}; }).then(function (err) {
          throw new Error((err && err.message) ? err.message : ('HTTP ' + res.status));
        });
      }
      return res.json().then(function (j) {
        return { conflict: false, sha: (j && j.content && j.content.sha) ? j.content.sha : '' };
      });
    });
  }

  function syncNow(opts) {
    var o = opts || {};
    if (demoMode || !syncCfg || !syncCfg.enabled || !syncCfg.token || !syncCfg.repo) return Promise.resolve(false);
    if (syncing) return Promise.resolve(false);
    syncing = true;
    return ghFetchRemote(syncCfg).then(function (remote) {
      var localEmpty = !state.tx.length && !state.subs.length && !state.cards.length && !state.wishes.length && !(state.updatedAt > 0);
      if (!remote.exists) {
        return ghPutRemote(syncCfg, state, '', 'init ledger from web').then(function (put) {
          if (put && put.sha) syncCfg.sha = put.sha;
          syncCfg.lastSyncAt = new Date().toISOString();
          syncCfg.lastErr = '';
          saveSyncCfg();
          if (!o.silent) toast('云同步完成（已初始化云端账本）');
          render();
          return true;
        });
      }
      var merged = localEmpty ? remote.data : J.syncMerge(state, remote.data);
      var changedLocal = JSON.stringify(merged) !== JSON.stringify(state);
      var needPush = JSON.stringify(merged) !== JSON.stringify(remote.data);
      if (changedLocal) {
        state = merged;
        save({ skipSync: true, keepTimestamp: true });
      }
      syncCfg.sha = remote.sha;
      if (!needPush) {
        syncCfg.lastSyncAt = new Date().toISOString();
        syncCfg.lastErr = '';
        saveSyncCfg();
        if (!o.silent) toast('云端已是最新');
        if (changedLocal) render();
        return true;
      }
      return ghPutRemote(syncCfg, state, remote.sha, 'sync ledger from web').then(function (put) {
        if (put && put.conflict) {
          // 并发冲突：再拉一次合并重试一次
          return ghFetchRemote(syncCfg).then(function (r2) {
            state = r2.exists ? J.syncMerge(state, r2.data) : state;
            save({ skipSync: true, keepTimestamp: true });
            return ghPutRemote(syncCfg, state, r2.sha || '', 'sync ledger merge retry');
          });
        }
        return put;
      }).then(function (put) {
        if (put && put.sha) syncCfg.sha = put.sha;
        syncCfg.lastSyncAt = new Date().toISOString();
        syncCfg.lastErr = '';
        saveSyncCfg();
        if (!o.silent) toast('云同步完成');
        render();
        return true;
      });
    }).catch(function (err) {
      syncCfg.lastErr = String((err && err.message) || err || '网络错误').slice(0, 80);
      saveSyncCfg();
      if (!o.silent) toast('同步失败：' + syncCfg.lastErr);
      if (route().name === 'settings') render();
      return false;
    }).finally(function () {
      syncing = false;
    });
  }

  function scheduleSyncPush() {
    if (demoMode || !syncCfg || !syncCfg.enabled || !syncCfg.token || !syncCfg.repo) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      syncNow({ silent: true });
    }, 1500);
  }

  function markDeleted(id) {
    if (!id) return;
    if (!state.deletedIds || typeof state.deletedIds !== 'object') state.deletedIds = {};
    state.deletedIds[id] = Date.now();
  }

  /* ================= 识图记账（AI 视觉，默认预设 DeepSeek） ================= */

  function loadAiCfg() {
    var def = { baseUrl: 'https://api.deepseek.com/chat/completions', model: 'deepseek-flash', apiKey: '' };
    if (!storageOK) return def;
    try {
      var raw = localStorage.getItem(AI_KEY);
      if (!raw) return def;
      var o = JSON.parse(raw);
      return Object.assign(def, o || {});
    } catch (e) { return def; }
  }

  function saveAiCfg() {
    if (!storageOK || !aiCfg) return;
    try { localStorage.setItem(AI_KEY, JSON.stringify(aiCfg)); } catch (e) {}
  }

  function compressImageToDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('读取图片失败')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('图片格式不支持')); };
        img.onload = function () {
          var maxSide = 1280;
          var w = img.naturalWidth || img.width || 1;
          var h = img.naturalHeight || img.height || 1;
          var scale = Math.min(1, maxSide / Math.max(w, h));
          var tw = Math.max(1, Math.round(w * scale));
          var th = Math.max(1, Math.round(h * scale));
          var canvas = document.createElement('canvas');
          canvas.width = tw;
          canvas.height = th;
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, tw, th);
          ctx.drawImage(img, 0, 0, tw, th);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  function recognizeBillImage(dataUrl) {
    var cfg = aiCfg || loadAiCfg();
    var key = String(cfg.apiKey || '').trim();
    if (!key) return Promise.reject(new Error('请先在设置中填写 DeepSeek API Key'));
    var url = String(cfg.baseUrl || 'https://api.deepseek.com/chat/completions').trim();
    var model = String(cfg.model || 'deepseek-flash').trim();
    var today = J.todayStr();
    var sysPrompt = J.visionSysPrompt({
      today: today,
      bigThreshold: state.settings.bigThreshold || 500,
      cards: state.cards || []
    });

    var body = {
      model: model,
      temperature: 0.1,
      messages: [
        { role: 'system', content: sysPrompt },
        {
          role: 'user',
          content: [
            { type: 'text', text: '请识别这张图片中的消费/充值记录，返回严格 JSON。' },
            { type: 'image_url', image_url: { url: dataUrl } }
          ]
        }
      ]
    };

    return fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + key,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    }).then(function (res) {
      if (!res.ok) {
        return res.json().catch(function () { return {}; }).then(function (err) {
          var msg = (err && err.error && err.error.message) || (err && err.message) || ('HTTP ' + res.status);
          throw new Error(msg);
        });
      }
      return res.json();
    }).then(function (j) {
      var content = j && j.choices && j.choices[0] && j.choices[0].message ? j.choices[0].message.content : '';
      if (Array.isArray(content)) {
        content = content.map(function (p) { return p && p.text ? p.text : ''; }).join('\n');
      }
      return J.parseVisionResult(content, {
        today: today,
        bigThreshold: state.settings.bigThreshold || 500,
        cards: state.cards || []
      });
    });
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

  function autoRolloverBudget() {
    if (demoMode) return;
    var rolled = J.autoRolloverSurplus(state, J.todayStr());
    if (rolled && rolled.length) {
      save();
    }
  }

  /* ================= 选择控件（大类/周期） ================= */

  function wireChoices(root) {
    $$('[data-group]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var scope = b.getAttribute('data-scope');
        $$('[data-scope="' + scope + '"][data-group]', root).forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });
    $$('[data-cardpick]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var scope = b.getAttribute('data-scope');
        $$('[data-scope="' + scope + '"][data-cardpick]', root).forEach(function (x) { x.classList.remove('on'); });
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
    // 当日合计区分生活费、大额与储值卡刷卡（大额与刷卡均不计入生活费小计）
    var dayLive = {}, dayBig = {}, dayCard = {};
    tx.forEach(function (t) {
      if (t.cardSpend) dayCard[t.date] = (dayCard[t.date] || 0) + (Number(t.amount) || 0);
      else if (t.big) dayBig[t.date] = (dayBig[t.date] || 0) + (Number(t.amount) || 0);
      else dayLive[t.date] = (dayLive[t.date] || 0) + (Number(t.amount) || 0);
    });
    function fmtDayHeadSum(d) {
      var lv = J.round2(dayLive[d] || 0), bg = J.round2(dayBig[d] || 0), cd = J.round2(dayCard[d] || 0);
      var parts = [];
      if (lv > 0) parts.push('¥' + J.money(lv));
      if (bg > 0) parts.push('大额¥' + J.moneyShort(bg));
      if (cd > 0) parts.push('卡¥' + J.moneyShort(cd));
      return parts.join(' · ') || '¥0.00';
    }

    var listHtml = days.length
      ? days.map(function (d) {
          return '<div class="bill-group">' +
            '<div class="bill-dayhead"><div class="dl">' + shortDayHead(d) + '</div>' +
            '<span class="ds">' + fmtDayHeadSum(d) + '</span></div>' +
            groups[d].map(function (t) { return rowHtml(t, false, false); }).join('') +
          '</div>';
        }).join('') +
        (tx.length > visible.length ? '<a class="home-more" href="#/list">查看全部 ' + tx.length + ' 笔账单 →</a>' : '')
      : '<div class="home-empty">本月暂无账单，在上方输入即可记账</div>';

    var activeWishes = (state.wishes || []).filter(function (w) { return !w.boughtAt; });
    var stripPills = (state.cards || []).map(function (c) {
      return '<button type="button" class="card-pill g-' + c.defaultGroup + '" data-act="open-card" data-id="' + esc(c.id) + '">' +
        '<span class="cdot"></span>' + esc(c.name) + ' <b>¥' + J.money(c.balance) + '</b></button>';
    }).concat(activeWishes.slice(0, 2).map(function (w) {
      var p = w.target > 0 ? Math.min(100, Math.round((w.saved / w.target) * 100)) : 0;
      return '<button type="button" class="card-pill wish-pill" data-act="open-wish" data-id="' + esc(w.id) + '">' +
        iconSvg('star') + '<span>' + esc(w.name) + '</span><small>' + p + '%</small></button>';
    }));

    return '<div class="screen">' +
      '<section class="budget-hero">' +
        '<div class="budget-label">' + (isOver ? '本月超支' : '本月剩余') + '</div>' +
        '<div class="budget-num' + (isOver ? ' over' : '') + '">¥' + J.money(Math.abs(bs.remaining)) + '</div>' +
        '<div class="budget-bar-row">' +
          '<div class="budget-track"><i class="budget-fill ' + barCls + '" style="width:' + bs.barPct + '%"></i></div>' +
          '<span class="budget-pct">' + bs.ratio.toFixed(1) + '%</span>' +
        '</div>' +
        '<div class="budget-spent">生活费已用 ¥' + J.money(bs.spent) + ' / 预算 ¥' + J.money(bs.budget) + '</div>' +
        '<div class="budget-metrics">' +
          '<div class="metric-col">' +
            '<small>每日可用</small>' +
            '<b' + (isOver ? ' class="over"' : '') + '>¥' + J.money(isOver ? 0 : bs.dailyAvailable) + '</b>' +
            '<span>' + (bs.daysLeft > 0 ? '剩余 ' + bs.daysLeft + ' 天' : '已过本月') + '</span>' +
          '</div>' +
          '<div class="metric-col">' +
            '<small>待扣订阅</small>' +
            '<b>¥' + J.money(bs.pendingSub) + '</b>' +
            '<span>不计入生活费</span>' +
          '</div>' +
        '</div>' +
        '<div class="kfc-line">' + iconSvg('fries') + '<span>' + kfcText + '</span></div>' +
      '</section>' +
      '<section class="quick-card">' +
        '<div class="quick-head"><b>快速记账</b><a href="#/add">详细记账 ›</a></div>' +
        '<div class="quick-row">' +
          '<div class="quick-input-wrap">' +
            '<input id="quickInput" class="quick-input" type="text" placeholder="例如：晚饭 35 零食 12，自动拆单" autocomplete="off" enterkeyhint="done">' +
            '<button type="button" class="quick-scan" id="quickScan" aria-label="识图记账" title="拍照或选图识账">' + iconSvg('camera') + '</button>' +
            '<input type="file" id="scanFile" accept="image/*" style="display:none">' +
          '</div>' +
          '<button type="button" class="quick-go" id="quickGo" aria-label="记录">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="quick-preview empty" id="quickPreview"></div>' +
      '</section>' +
      (stripPills.length ? '<div class="card-strip">' + stripPills.join('') + '</div>' : '') +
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
        bigThreshold: state.settings.bigThreshold || 500,
        cards: state.cards || [],
        wishes: state.wishes || []
      });
      if (!items.length) {
        prev.innerHTML = '';
        prev.classList.add('empty');
        return;
      }
      function fmtOne(x) {
        if (x.kind === 'wish-add') {
          return '<span class="qtag g-recharge">心愿</span>' + esc(x.name) + ' · 目标 ¥' + J.moneyShort(x.amount);
        }
        if (x.kind === 'wish-save') {
          return '<span class="qtag g-recharge">攒心愿</span>' + esc(x.wishName) + ' +¥' + J.moneyShort(x.amount) + '（不计生活费）';
        }
        if (x.kind === 'recharge') {
          var rg = x.group || 'food';
          return '<span class="qtag g-' + rg + '">' + J.groupOf(rg).name + '</span>' + esc(x.cardName) + '充值 ¥' + J.moneyShort(x.amount) + '（计入生活费）';
        }
        if (x.kind === 'card-spend') {
          return '<span class="qtag g-recharge">刷卡</span>' + esc(x.cardName) + (x.note && x.note !== (x.cardName + '消费') ? ' · ' + esc(x.note) : '') + ' ¥' + J.moneyShort(x.amount) + '（记账单 · 不扣生活费）';
        }
        return '<span class="qtag g-' + x.group + '">' + J.groupOf(x.group).name + '</span>' + esc(x.note) + ' ¥' + J.moneyShort(x.amount) +
          (x.big ? '（大额 · 不计生活费）' : '');
      }
      var sum = items.reduce(function (a, b) { return a + b.amount; }, 0);
      prev.innerHTML = items.length > 1
        ? '拆为 ' + items.length + ' 笔 · ¥' + J.money(sum) + '：' + items.map(fmtOne).join(' · ')
        : fmtOne(items[0]);
      prev.classList.remove('empty');
    }

    function submitQuick() {
      var raw = (input.value || '').trim();
      if (!raw) { input.focus(); return; }
      var items = J.parseQuickInput(raw, {
        bigThreshold: state.settings.bigThreshold || 500,
        cards: state.cards || [],
        wishes: state.wishes || []
      });
      if (!items.length) {
        toast('没识别出金额，试试「晚饭 35 零食 12」');
        input.focus();
        return;
      }
      var today = J.todayStr();
      var date = ui.homeYM === J.ymOf(today) ? today : (ui.homeYM + '-01');
      var now = Date.now();
      var txCount = 0, txTotal = 0, recCount = 0, recTotal = 0, csCount = 0, csTotal = 0, wishAdds = 0, wishSaves = 0;
      items.forEach(function (it, idx) {
        if (it.kind === 'wish-add') {
          J.addWish(state, { name: it.name, target: it.amount, group: it.group, date: date });
          wishAdds++;
          return;
        }
        if (it.kind === 'wish-save') {
          J.saveToWish(state, it.wishId, it.amount, date, it.note);
          wishSaves++;
          return;
        }
        if (it.kind === 'recharge') {
          J.rechargeCard(state, it.cardId, it.amount, date, it.note);
          recCount++;
          recTotal += it.amount;
          return;
        }
        if (it.kind === 'card-spend') {
          J.spendCard(state, it.cardId, it.amount, date, it.note, { group: it.group });
          csCount++;
          csTotal += it.amount;
          return;
        }
        txCount++;
        txTotal += it.amount;
        state.tx.push({
          id: J.uid() + idx,
          date: date,
          amount: it.amount,
          group: it.group,
          note: it.note,
          big: !!it.big,
          at: now + idx
        });
      });
      ui.listYM = ui.homeYM;
      save();
      input.value = '';
      if (wishAdds && !txCount && !recCount && !csCount && !wishSaves) {
        toast('已加入心愿单：' + items[0].name + ' ¥' + J.moneyShort(items[0].amount));
      } else if (wishSaves && !txCount && !recCount && !csCount && !wishAdds) {
        var w0 = J.wishOf(state, items[0].wishId);
        toast(items[0].wishName + ' 已攒 ¥' + J.moneyShort(items[0].amount) + (w0 ? '（进度 ' + Math.min(100, Math.round(w0.saved / w0.target * 100)) + '%）' : ''));
      } else if (recCount && !txCount && !csCount) {
        var c0 = J.cardOf(state, items[0].cardId);
        toast(items[0].cardName + '充值 ¥' + J.money(recTotal) + ' 已计入生活费' + (c0 ? '（余额 ¥' + J.money(c0.balance) + '）' : ''));
      } else if (csCount && !txCount && !recCount) {
        var c1 = J.cardOf(state, items[0].cardId);
        toast('已记账单 · ' + items[0].note + ' ¥' + J.money(csTotal) + (c1 ? '（扣' + c1.name + '余额 ¥' + J.money(c1.balance) + '，不计生活费）' : ''));
      } else if (recCount || csCount) {
        var segs = [];
        if (recCount) segs.push('充值计入 ¥' + J.money(recTotal));
        if (csCount) segs.push('刷卡扣余额 ¥' + J.money(csTotal));
        if (txCount) segs.push('记账 ' + txCount + ' 笔 ¥' + J.money(txTotal));
        toast(segs.join('，'));
      } else if (txCount > 1) {
        toast('已记 ' + txCount + ' 笔 · ¥' + J.money(txTotal));
      } else if (txCount === 1) {
        var firstTx = items.filter(function (x) { return x.kind === 'tx'; })[0];
        toast('已记入' + J.groupOf(firstTx.group).name + ' · ' + firstTx.note + ' ¥' + J.money(txTotal));
      } else {
        toast('已记录');
      }
      render();
    }

    input.addEventListener('input', refreshPreview);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); submitQuick(); }
    });
    goBtn.addEventListener('click', submitQuick);

    var scanBtn = $('#quickScan');
    var scanFile = $('#scanFile');
    if (scanBtn && scanFile) {
      scanBtn.addEventListener('click', function () {
        if (scanning) return;
        var cfg = aiCfg || loadAiCfg();
        if (!cfg.apiKey) {
          openAiSheet(true);
          return;
        }
        scanFile.click();
      });
      scanFile.addEventListener('change', function () {
        var f = scanFile.files && scanFile.files[0];
        scanFile.value = '';
        if (!f) return;
        scanning = true;
        scanBtn.classList.add('busy');
        if (prev) {
          prev.textContent = '正在识图解析账单…';
          prev.classList.remove('empty');
        }
        compressImageToDataUrl(f).then(function (dataUrl) {
          return recognizeBillImage(dataUrl).then(function (items) {
            return { items: items, dataUrl: dataUrl };
          });
        }).then(function (res) {
          if (!res.items || !res.items.length) {
            toast('没在图里识别出消费金额，可换清晰一点的截图试试');
            return;
          }
          openScanResultSheet(res.items, res.dataUrl);
        }).catch(function (err) {
          var m = String((err && err.message) || err || '识别失败').slice(0, 80);
          toast('识图失败：' + m);
        }).finally(function () {
          scanning = false;
          scanBtn.classList.remove('busy');
          refreshPreview();
        });
      });
    }
  }

  /* ================= 记一笔（详细表单 #/add） ================= */

  function groupsHtml(selected, scope) {
    return J.GROUPS.map(function (g) {
      return '<button type="button" class="gbtn g-' + g.key + (g.key === selected ? ' on' : '') + '" data-group="' + g.key + '" data-scope="' + scope + '">' +
        iconSvg(g.key) + '<span>' + g.name + '</span></button>';
    }).join('');
  }

  function groupBoardHtml(byGroup, total, clickable) {
    var list = (byGroup && byGroup.length) ? byGroup : J.GROUPS.map(function (g) {
      return { key: g.key, name: g.name, amount: 0, count: 0 };
    });
    var stack = list.map(function (g) {
      if (!g.amount || !total) return '';
      var w = Math.max(3, Math.round((g.amount / total) * 1000) / 10);
      return '<i style="width:' + w + '%;background:var(--g-' + g.key + ')"></i>';
    }).join('');
    var cards = list.map(function (g) {
      var p = total > 0 ? pctText(g.amount, total) + '%' : '0%';
      var tag = clickable ? 'button type="button" data-act="jump-group" data-group="' + g.key + '"' : 'div';
      var end = clickable ? '</button>' : '</div>';
      return '<' + tag + ' class="gcard g-' + g.key + '">' +
        '<div class="gcard-top"><span class="gcard-name">' + iconSvg(g.key) + g.name + '</span><span class="gcard-pct">' + p + '</span></div>' +
        '<div class="gcard-amt">¥' + J.moneyShort(g.amount) + '</div>' +
        '<div class="gcard-cnt">' + g.count + ' 笔</div>' +
      end;
    }).join('');
    return '<div class="stack-bar" style="margin:2px 0 0">' + stack + '</div>' +
      '<div class="group-cards">' + cards + '</div>';
  }

  function viewAdd() {
    var today = J.todayStr();
    var formDate = ui.lastDate || today;
    return '<div class="screen">' +
      '<div class="pagehead">' + backBtn('#/home') + '<h2>详细记账</h2></div>' +
      '<div class="seg mode-seg">' +
        '<button data-mode="tx" class="' + (ui.mode === 'tx' ? 'on' : '') + '">生活费</button>' +
        '<button data-mode="sub" class="' + (ui.mode === 'sub' ? 'on' : '') + '">订阅</button>' +
      '</div>' +
      (ui.mode === 'tx' ? txFormHtml(formDate) : subFormHtml(today)) +
    '</div>';
  }

  function cardPickHtml(selectedId, scope) {
    if (!state.cards || !state.cards.length) return '';
    return '<div class="field">' +
      '<div class="flabel">扣款方式（选储值卡会记入账单并扣余额，不扣生活费）</div>' +
      '<div class="card-pick">' +
        '<button type="button" data-cardpick="" data-scope="' + scope + '" class="' + (!selectedId ? 'on' : '') + '">普通支出</button>' +
        state.cards.map(function (c) {
          return '<button type="button" data-cardpick="' + esc(c.id) + '" data-scope="' + scope + '" class="' + (selectedId === c.id ? 'on' : '') + '">' +
            esc(c.name) + '（¥' + J.moneyShort(c.balance) + '）</button>';
        }).join('') +
      '</div>' +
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
        '<div class="flabel">大类（输入备注会自动识别）</div>' +
        '<div class="groups-pick" id="txGroups">' + groupsHtml(ui.group, 'tx') + '</div>' +
      '</div>' +
      '<div class="field-row">' +
        '<label class="fbox"><span>备注</span><input id="txNote" placeholder="例如：KFC、Steam、地铁" maxlength="40" autocomplete="off"></label>' +
        '<label class="fbox"><span>日期</span><input id="txDate" type="date" value="' + today + '"></label>' +
      '</div>' +
      cardPickHtml('', 'tx') +
      '<div class="switch-row">' +
        '<div class="sw-text"><b>特别支出 / 大额</b><small>超过 ¥' + th + ' 自动勾上，单独记录、不计入生活费</small></div>' +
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
      '<button type="button" class="primary" id="subSave">添加订阅</button>' +
      '<div class="tip">订阅单独管理，不计入每月生活费；季费、年费按天均摊展示月均成本。</div>';
  }

  function rowHtml(t, noAct) {
    var label = J.displayNote(t);
    var gk = J.groupOfTx(t);
    var g = J.groupOf(gk);
    var card = t.cardId ? J.cardOf(state, t.cardId) : (t.rechargeCardId ? J.cardOf(state, t.rechargeCardId) : null);
    var cardTag = '';
    if (t.cardSpend) {
      cardTag = '<span class="row-cardtag">' + esc(card ? card.name : '刷卡') + ' · 不计生活费</span>';
    } else if (card) {
      cardTag = '<span class="row-cardtag">' + esc(card.name) + '</span>';
    }
    var rowCls = t.cardSpend ? ' card-spend' : (t.big ? ' non-living' : '');
    return '<button type="button" class="row' + rowCls + '"' + (noAct ? '' : ' data-act="open-tx" data-id="' + esc(t.id) + '"') + '>' +
      '<span class="cat-ico g-' + gk + '">' + groupIcon(gk, label) + '</span>' +
      '<div class="row-main">' +
        '<span class="row-title">' + esc(label) + '</span>' +
        '<span class="row-cat g-' + gk + '">' + g.name + '</span>' +
        cardTag +
        (t.big && !t.cardSpend ? '<span class="badge">大额 · 不计生活费</span>' : '') +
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
    var noteInp = $('#txNote');
    var big = $('#txBig');
    var th = state.settings.bigThreshold || 500;
    var manualBig = false;
    var manualGroup = false;

    $$('[data-scope="tx"][data-group]', root).forEach(function (b) {
      b.addEventListener('click', function () { manualGroup = true; });
    });

    if (noteInp) {
      noteInp.addEventListener('input', function () {
        if (manualGroup) return;
        var text = (noteInp.value || '').trim();
        if (!text) return;
        var g = J.classifyGroup(text, 'life');
        $$('[data-scope="tx"][data-group]', root).forEach(function (x) {
          x.classList.toggle('on', x.getAttribute('data-group') === g);
        });
      });
    }

    function syncBig() {
      if (manualBig) return;
      var v = parseAmount(amount.value);
      big.classList.toggle('on', v >= th && v > 0);
      big.setAttribute('aria-pressed', big.classList.contains('on') ? 'true' : 'false');
    }

    amount.addEventListener('input', syncBig);
    big.addEventListener('click', function () {
      manualBig = true;
      big.classList.toggle('on');
      big.setAttribute('aria-pressed', big.classList.contains('on') ? 'true' : 'false');
    });

    $('#txSave').addEventListener('click', function () {
      var amt = parseAmount(amount.value);
      if (!amt) { toast('先填金额'); amount.focus(); return; }
      var date = $('#txDate').value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = J.todayStr();
      var group = getChoice(root, 'tx', 'group') || 'life';
      var cardId = getChoice(root, 'tx', 'cardpick') || '';
      var note = ($('#txNote').value || '').trim();
      if (cardId) {
        var sp = J.spendCard(state, cardId, amt, date, note, { group: group });
        ui.lastDate = date;
        ui.listYM = J.ymOf(date);
        save();
        toast('已记账单 · ' + (sp ? sp.tx.note : '刷卡消费') + ' ¥' + J.money(amt) + (sp ? '（扣' + sp.card.name + '余额 ¥' + J.money(sp.card.balance) + '，不计生活费）' : ''));
        render();
        return;
      }
      var txNote = note || J.groupOf(group).name;
      state.tx.push({
        id: J.uid(),
        date: date,
        amount: amt,
        group: group,
        note: txNote,
        big: big.classList.contains('on'),
        at: Date.now()
      });
      ui.group = group;
      ui.lastDate = date;
      ui.listYM = J.ymOf(date);
      save();
      toast('已记入' + J.groupOf(group).name + ' · ' + txNote + ' ¥' + J.money(amt));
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
        note: ($('#subNote').value || '').trim(),
        createdAt: Date.now()
      });
      ui.subCycle = getChoice(root, 'sub', 'cycle') || 'monthly';
      save();
      var m = J.subMonthly(state.subs[state.subs.length - 1]);
      toast('订阅已添加，每月摊 ¥' + J.money(m));
      render();
    });
  }

  /* ================= 账单（#/list） ================= */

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
      return J.groupOfTx(t) === ui.filter;
    });

    var filters = [
      { k: 'all', n: '全部', cls: '' },
      { k: 'food', n: '饮食', cls: 'g-food' },
      { k: 'life', n: '生活', cls: 'g-life' },
      { k: 'game', n: '游戏', cls: 'g-game' },
      { k: 'big', n: '大额', cls: '' }
    ];

    var groups = {};
    list.forEach(function (t) {
      if (!groups[t.date]) groups[t.date] = [];
      groups[t.date].push(t);
    });
    var days = Object.keys(groups).sort().reverse();

    var cur = J.ymOf(J.todayStr());
    var canNext = ym < cur;

    return '<div class="screen">' +
      '<div class="monthnav">' +
        '<button data-act="prev-month" aria-label="上月">‹</button>' +
        '<div class="mn-label">' + J.ymLabel(ym) + (ym === cur ? '<small>本月</small>' : '') + '</div>' +
        '<button data-act="next-month" aria-label="下月" style="' + (canNext ? '' : 'opacity:.25;pointer-events:none') + '">›</button>' +
      '</div>' +
      '<div class="strip">' +
        '<div><small>生活费合计</small><b>¥' + J.money(st.total) + '</b></div>' +
        '<div><small>账单笔数</small><b>' + st.tx.length + '</b></div>' +
        '<div><small>大额</small><b class="' + (st.bigTotal ? 'amber' : '') + '">¥' + J.moneyShort(st.bigTotal) + '</b></div>' +
      '</div>' +
      '<div class="filters">' + filters.map(function (f) {
        return '<button data-act="filter" data-filter="' + f.k + '" class="' + f.cls + (ui.filter === f.k ? ' on' : '') + '">' + f.n + '</button>';
      }).join('') + '</div>' +
      (days.length ? days.map(function (d) {
        var liveSum = 0, bigSum = 0, cardSum = 0;
        groups[d].forEach(function (x) {
          if (x.cardSpend) cardSum += Number(x.amount) || 0;
          else if (x.big) bigSum += Number(x.amount) || 0;
          else liveSum += Number(x.amount) || 0;
        });
        var dsParts = [];
        if (liveSum > 0) dsParts.push('¥' + J.money(liveSum));
        if (bigSum > 0) dsParts.push('大额¥' + J.moneyShort(bigSum));
        if (cardSum > 0) dsParts.push('卡¥' + J.moneyShort(cardSum));
        var dsText = dsParts.join(' · ') || '¥0.00';
        return '<div class="bill-group">' +
          '<div class="bill-dayhead"><div class="dl">' + shortDayHead(d) + '</div><span class="ds">' + dsText + '</span></div>' +
          groups[d].map(function (t) { return rowHtml(t, false); }).join('') +
        '</div>';
      }).join('') : '<div class="empty"><p>' +
        (ui.filter === 'all' ? '这个月还没有生活费记录' : '这个筛选条件下没有记录') + '</p>' +
        '<button class="primary sm" style="max-width:200px;margin:0 auto" data-act="go-add">去记一笔</button></div>') +
    '</div>';
  }

  /* ================= 订阅（独立管理，不计入生活费） ================= */

  function activeSubs() {
    var today = J.todayStr();
    return state.subs.filter(function (s) { return !(s.endDate && s.endDate < today); });
  }

  function viewCardsInner() {
    var cards = state.cards || [];
    var totalBal = J.cardsTotalBalance(state);
    var listHtml = cards.map(function (c) {
      var g = J.groupOf(c.defaultGroup);
      var recs = c.recharges || [];
      var lastRec = recs.length ? recs[recs.length - 1] : null;
      return '<div class="svcard">' +
        '<button type="button" class="svcard-main" data-act="open-card" data-id="' + esc(c.id) + '">' +
          '<span class="cat-ico g-' + c.defaultGroup + '">' + iconSvg(c.defaultGroup) + '</span>' +
          '<div class="svcard-info">' +
            '<div class="svcard-name">' + esc(c.name) + ' <span class="row-cat g-' + c.defaultGroup + '">默认' + g.name + '</span></div>' +
            '<div class="svcard-meta">' + (lastRec ? '上次充值 ' + lastRec.date + ' ¥' + J.moneyShort(lastRec.amount) : '点击卡片编辑或查看记录') + '</div>' +
          '</div>' +
          '<span class="svcard-bal' + (c.balance < 30 ? ' low' : '') + '">¥' + J.money(c.balance) + '</span>' +
        '</button>' +
        '<div class="svcard-acts">' +
          '<button type="button" class="svcard-btn accent" data-act="card-recharge" data-id="' + esc(c.id) + '">充值</button>' +
          '<button type="button" class="svcard-btn" data-act="card-reconcile" data-id="' + esc(c.id) + '">校准余额</button>' +
        '</div>' +
      '</div>';
    }).join('');

    return '' +
      '<div class="sub-hero">' +
        '<div class="sub-hero-label">储值卡总余额（充值即计入生活费）</div>' +
        '<div class="hero-num">¥' + J.money(totalBal) + '</div>' +
        '<div class="hero-sub">' + cards.length + ' 张卡片 · 刷卡记入账单扣余额，不重复扣生活费</div>' +
      '</div>' +
      '<div class="section-title"><span>我的储值卡</span><button data-act="new-card">＋ 添加卡片</button></div>' +
      (listHtml || '<div class="empty" style="padding:26px 0"><p>还没有储值卡（如校园卡、饭卡、交通卡）</p><button class="primary sm" style="max-width:200px;margin:0 auto" data-act="new-card">＋ 添加一张</button></div>') +
      '<div class="tip">往储值卡充值会直接计入当月生活费（归入卡片默认大类）；后续刷卡（如快速记账「校园卡 食堂 15」）也会记在账单里并扣卡余额，但不会重复扣生活费；点「校准余额」可直接对平余额。</div>';
  }

  function viewWishesInner() {
    var list = state.wishes || [];
    var active = list.filter(function (w) { return !w.boughtAt; });
    var bought = list.filter(function (w) { return !!w.boughtAt; });
    var ws = J.wishesSummary(state);
    var curYM = J.ymOf(J.todayStr());
    var curSurplus = J.monthSurplus(state, curYM);

    var surplusBar = (active.length && curSurplus > 0)
      ? '<div class="surplus-bar">' +
          '<div class="surplus-info"><b>本月剩余生活费可存 ¥' + J.money(curSurplus) + '</b><small>存入「' + esc(active[0].name) + '」，超额不扣</small></div>' +
          '<button type="button" class="surplus-btn" data-act="wish-deposit-surplus" data-id="' + esc(active[0].id) + '">一键存入</button>' +
        '</div>'
      : '';

    var activeHtml = active.map(function (w) {
      var remain = J.round2(Math.max(0, w.target - w.saved));
      var pctNum = w.target > 0 ? Math.min(100, J.round2((w.saved / w.target) * 100)) : 0;
      var ready = remain <= 0;
      return '<div class="wishcard">' +
        '<button type="button" class="wish-main" data-act="open-wish" data-id="' + esc(w.id) + '">' +
          '<div class="wish-top">' +
            '<span class="cat-ico g-' + w.group + '">' + groupIcon(w.group, w.name) + '</span>' +
            '<div class="wish-name"><span class="wn">' + esc(w.name) + '</span>' + (ready ? '<span class="wish-ready">已攒够</span>' : '') + '</div>' +
            '<span class="wish-pct">' + pctNum.toFixed(pctNum === 100 || pctNum === 0 ? 0 : 1) + '%</span>' +
          '</div>' +
          '<div class="wish-bar"><i style="width:' + pctNum + '%"></i></div>' +
          '<div class="wish-meta">' +
            '<span>已攒 <b>¥' + J.moneyShort(w.saved) + '</b> / ¥' + J.moneyShort(w.target) + '</span>' +
            (ready ? '<span>已攒够，可直接买下</span>' : '') +
          '</div>' +
          (w.note ? '<div class="wish-note">' + esc(w.note) + '</div>' : '') +
        '</button>' +
        '<div class="svcard-acts">' +
          '<button type="button" class="svcard-btn accent" data-act="wish-save" data-id="' + esc(w.id) + '">攒一笔</button>' +
          '<button type="button" class="svcard-btn" data-act="wish-buy" data-id="' + esc(w.id) + '">已买下</button>' +
        '</div>' +
      '</div>';
    }).join('');

    var boughtHtml = bought.map(function (w) {
      var price = w.boughtPrice != null ? w.boughtPrice : w.target;
      var topUp = Number(w.topUpAmount) || 0;
      return '<div class="wishcard done">' +
        '<button type="button" class="wish-main" data-act="open-wish" data-id="' + esc(w.id) + '">' +
          '<div class="wish-top">' +
            '<span class="cat-ico g-' + w.group + '">' + groupIcon(w.group, w.name) + '</span>' +
            '<div class="wish-name"><span class="wn">' + esc(w.name) + '</span><span class="wish-ready">已实现</span></div>' +
            '<span class="sub-amt">¥' + J.moneyShort(price) + '</span>' +
          '</div>' +
          '<div class="wish-meta" style="margin-top:6px"><span>实现于 ' + esc(w.boughtAt) + '</span><span>' + (topUp > 0 ? '补差 ¥' + J.moneyShort(topUp) + ' 计入生活费' : '已攒够 · 无需补钱') + '</span></div>' +
        '</button>' +
      '</div>';
    }).join('');

    return '' +
      '<div class="sub-hero">' +
        '<div class="sub-hero-label">心愿单已攒（未用完生活费可存入 · 超额不扣）</div>' +
        '<div class="hero-num">¥' + J.money(ws.totalSaved) + (ws.totalTarget > 0 ? '<span>/ ¥' + J.moneyShort(ws.totalTarget) + '</span>' : '') + '</div>' +
        '<div class="hero-sub">' + ws.activeCount + ' 个进行中' + (ws.boughtCount ? ' · 已实现 ' + ws.boughtCount + ' 个' : '') + '</div>' +
      '</div>' +
      surplusBar +
      '<div class="section-title"><span>我的心愿</span><button data-act="new-wish">＋ 许个心愿</button></div>' +
      (activeHtml || '<div class="empty" style="padding:26px 0"><p>还没有心愿（比如 iPhone Air、Switch、降噪耳机）</p><button class="primary sm" style="max-width:200px;margin:0 auto" data-act="new-wish">＋ 许个心愿</button></div>') +
      (boughtHtml ? '<div class="section-title"><span>已实现</span></div>' + boughtHtml : '') +
      '<div class="tip">每月未用完的生活费会自动结转或手动存入心愿单（超额绝不倒扣）；买下心愿时，如果已攒金额不足实付价，需要补的差额会自动计入当月生活费。</div>';
  }

  function viewSubs() {
    var activeWishCnt = (state.wishes || []).filter(function (w) { return !w.boughtAt; }).length;
    var seg = '<div class="seg mode-seg" style="margin-bottom:8px">' +
      '<button type="button" data-act="sub-tab" data-subtab="subs" class="' + (ui.subTab === 'subs' ? 'on' : '') + '">订阅</button>' +
      '<button type="button" data-act="sub-tab" data-subtab="cards" class="' + (ui.subTab === 'cards' ? 'on' : '') + '">储值卡' + (state.cards && state.cards.length ? ' · ' + state.cards.length : '') + '</button>' +
      '<button type="button" data-act="sub-tab" data-subtab="wishes" class="' + (ui.subTab === 'wishes' ? 'on' : '') + '">心愿单' + (activeWishCnt ? ' · ' + activeWishCnt : '') + '</button>' +
    '</div>';

    if (ui.subTab === 'cards') {
      return '<div class="screen">' + seg + viewCardsInner() + '</div>';
    }
    if (ui.subTab === 'wishes') {
      return '<div class="screen">' + seg + viewWishesInner() + '</div>';
    }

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
      seg +
      '<div class="sub-hero">' +
        '<div class="sub-hero-label">每月订阅成本（独立统计 · 不计入生活费）</div>' +
        '<div class="hero-num">¥' + J.money(monthly) + '<span>/ 月</span></div>' +
        '<div class="hero-sub">年化 ¥' + J.money(monthly * 12) + ' · ' + act.length + ' 项进行中</div>' +
      '</div>' +
      '<div class="section-title"><span>我的订阅</span><button data-act="new-sub">＋ 添加</button></div>' +
      (cards || '<div class="empty" style="padding:26px 0"><p>还没有订阅</p></div>') +
      (endedCards ? '<div class="section-title"><span>已结束</span></div>' + endedCards : '') +
      '<div class="tip">订阅开销独立记录，不会占用每月生活费预算；年费 / 季费按天均摊展示月均成本。</div>' +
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
      var st = J.monthStats(state, ym);
      statsByYM[ym] = st;
      if (ym.slice(0, 4) === year) {
        yearTotal += st.total;
        yearCount++;
      }
    });
    var yearAvg = yearCount > 0 ? J.round2(yearTotal / yearCount) : 0;
    var curLive = statsByYM[cur] || J.monthStats(state, cur);

    // 本月核心指标：日均 / 单笔最高 / 笔数（按生活费口径，不含储值卡刷卡）
    var curLiving = curLive.livingTx || curLive.tx.filter(J.isLivingTx);
    var maxTx = null;
    curLiving.forEach(function (t) {
      if (!maxTx || Number(t.amount) > Number(maxTx.amount)) maxTx = t;
    });
    var actSubs = activeSubs();
    var subMonthlyTotal = actSubs.reduce(function (a, s) { return a + J.subMonthly(s); }, 0);

    // 范围切换：本月 / 今年（同步驱动三大类分布 + 支出排行）
    var scope = ui.statScope === 'year' ? 'year' : 'month';
    var scopeGroups = [];
    var topNotes = [];
    var scopeTotal = 0;
    if (scope === 'month') {
      scopeGroups = curLive.byGroup;
      topNotes = curLive.byNote || [];
      scopeTotal = curLive.total;
    } else {
      var gMap = {
        food: { key: 'food', name: '饮食', amount: 0, count: 0 },
        life: { key: 'life', name: '生活', amount: 0, count: 0 },
        game: { key: 'game', name: '游戏', amount: 0, count: 0 }
      };
      var ymMap = {};
      state.tx.forEach(function (t) {
        if (!J.isLivingTx(t) || !t.date || t.date.slice(0, 4) !== year) return;
        var amt = Number(t.amount) || 0;
        var gk = J.groupOfTx(t);
        gMap[gk].amount += amt;
        gMap[gk].count += 1;
        var lbl = J.displayNote(t);
        var k = lbl.toLowerCase();
        if (!ymMap[k]) ymMap[k] = { key: k, name: lbl, group: gk, amount: 0, count: 0 };
        ymMap[k].amount += amt;
        ymMap[k].count += 1;
      });
      scopeGroups = J.GROUPS.map(function (g) {
        var it = gMap[g.key];
        return { key: g.key, name: g.name, amount: J.round2(it.amount), count: it.count };
      });
      topNotes = Object.keys(ymMap).map(function (k) {
        var it = ymMap[k];
        return { key: it.key, name: it.name, group: it.group, amount: J.round2(it.amount), count: it.count };
      }).filter(function (x) { return x.amount > 0; }).sort(function (a, b) { return b.amount - a.amount; });
      scopeTotal = yearTotal;
    }

    // 近 6 个月趋势柱状图（按生活费口径）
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
    var firstDow = new Date(Date.UTC(pFirst.y, pFirst.m - 1, 1)).getUTCDay();
    var leadBlanks = (firstDow + 6) % 7;
    var byDay = {}, byDayCnt = {};
    curLiving.forEach(function (t) {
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

    // 支出排行 TOP 5（按备注，条色跟随所属大类）
    var maxNoteAmt = Math.max.apply(null, topNotes.map(function (n) { return n.amount; }).concat([1]));
    var topNoteBars = topNotes.length
      ? topNotes.slice(0, 5).map(function (n) {
          var gk = n.group || J.classifyGroup(n.name, 'life');
          return '<div class="barline">' +
            '<div class="bar-top"><b>' + groupIcon(gk, n.name) + esc(n.name) +
              (n.count > 1 ? '<span class="bar-sub">' + n.count + '笔</span>' : '') +
            '</b><span>¥' + J.money(n.amount) + ' · ' + pctText(n.amount, scopeTotal) + '%</span></div>' +
            '<div class="bar"><i class="g-' + gk + '" style="width:' + Math.max(4, n.amount / maxNoteAmt * 100) + '%"></i></div>' +
          '</div>';
        }).join('')
      : '<div class="home-empty" style="padding:10px 0">暂无支出记录</div>';

    var cards = months.map(function (ym) {
      var saved = state.summaries[ym];
      var st = statsByYM[ym];
      var isCur = ym === cur;
      var status = isCur ? '本月进行中' : (saved ? '已保存' : '待生成');
      var cls = isCur ? 'pending' : (saved ? 'saved' : 'pending');
      var gSummary = st.byGroup.filter(function (g) { return g.amount > 0; }).map(function (g) {
        return g.name + ' ' + J.moneyShort(g.amount);
      }).join(' · ');
      return '<a class="mcard" href="#/month/' + ym + '">' +
        '<div class="mcard-l">' +
          '<b>' + J.ymLabel(ym) + '</b>' +
          '<small class="' + cls + '">' + status + '</small>' +
        '</div>' +
        '<div class="mcard-r">' +
          '<b>¥' + J.money(st.total) + '</b>' +
          '<small>' + (gSummary || '暂无记录') + '</small>' +
        '</div>' +
        '<span class="mcard-arrow">›</span>' +
      '</a>';
    }).join('');

    var scopeToggle = '<span class="scope-tabs">' +
      '<button type="button" data-act="stat-scope" data-scope="month" class="' + (scope === 'month' ? 'on' : '') + '">本月</button>' +
      '<button type="button" data-act="stat-scope" data-scope="year" class="' + (scope === 'year' ? 'on' : '') + '">今年</button>' +
    '</span>';

    return '<div class="screen">' +
      '<div class="stat-hero">' +
        '<div class="stat-hero-label">' + year + ' 年累计生活费（不含大额与订阅）</div>' +
        '<div class="stat-hero-num">¥' + J.money(yearTotal) + '</div>' +
        '<div class="stat-hero-sub">共 ' + yearCount + ' 个月 · 月均 ¥' + J.money(yearAvg) + '</div>' +
      '</div>' +
      '<div class="stat-kpi">' +
        '<div><small>本月日均</small><b>¥' + J.money(curLive.daily) + '</b><span>已过 ' + todayDayNum + ' 天</span></div>' +
        '<div><small>本月最高单笔</small><b>' + (maxTx ? '¥' + J.moneyShort(maxTx.amount) : '¥0') + '</b><span>' + (maxTx ? esc(J.displayNote(maxTx)) : '暂无') + '</span></div>' +
        '<div><small>本月笔数</small><b>' + curLive.txCount + ' 笔</b><span>生活费流水</span></div>' +
      '</div>' +
      '<div class="section-block">' +
        '<h3>三大类分布' + scopeToggle + '</h3>' +
        groupBoardHtml(scopeGroups, scopeTotal, true) +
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
        '<h3>支出排行 · 前 5 项' + scopeToggle + '</h3>' +
        topNoteBars +
      '</div>' +
      (actSubs.length ? '<div class="sub-note-bar"><span>独立订阅 · <b>¥' + J.money(subMonthlyTotal) + '/月</b>（' + actSubs.length + ' 项，不计入生活费）</span><a href="#/subs">查看 ›</a></div>' : '') +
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
    // 若旧快照没有 byGroup，使用实时计算的三大类口径展示
    var st = (saved && saved.stats && saved.stats.byGroup) ? saved.stats : live;
    var text = (saved && saved.stats && saved.stats.byGroup) ? saved.text : live.text;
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

    var noteList = (st.byNote && st.byNote.length) ? st.byNote : live.byNote;
    var maxNote = Math.max.apply(null, (noteList || []).map(function (n) { return n.amount; }).concat([1]));

    var noteBars = (noteList || []).slice(0, 6).map(function (n) {
      var gk = n.group || J.classifyGroup(n.name, 'life');
      return '<div class="barline">' +
        '<div class="bar-top"><b>' + groupIcon(gk, n.name) + esc(n.name) +
          (n.count > 1 ? '<span class="bar-sub">' + n.count + '笔</span>' : '') +
        '</b><span>¥' + J.money(n.amount) + ' · ' + pctText(n.amount, st.total) + '%</span></div>' +
        '<div class="bar"><i class="g-' + gk + '" style="width:' + Math.max(4, n.amount / maxNote * 100) + '%"></i></div>' +
      '</div>';
    }).join('');

    var bigRows = (st.bigItems || []).map(function (b) {
      var gk = b.group || J.groupOfTx(b);
      return '<div class="minirow">' +
        '<span class="n">' + esc(J.displayNote(b)) + '</span>' +
        '<span class="d">' + dayLabel(b.date) + ' · ' + J.groupOf(gk).name + '</span>' +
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
        '<small>当月生活费支出（不含大额与订阅）</small>' +
        '<b>¥' + J.money(st.total) + '</b>' +
        '<em>日均 ¥' + J.money(st.daily) + ' · ' + st.txCount + ' 笔生活费' + deltaStr + '</em>' +
      '</div>' +
      '<div class="section-block" style="padding-top:12px">' +
        '<h3>三大类分布 <span>饮食 / 生活 / 游戏</span></h3>' +
        groupBoardHtml(st.byGroup, st.total, false) +
      '</div>' +
      anoms +
      (noteBars ? '<div class="section-block"><h3>支出排行 <span>按备注 · 前 6 项</span></h3>' + noteBars + '</div>' : '') +
      (bigRows ? '<div class="section-block"><h3>大额 / 特别支出 <span>不计入生活费 · ' + st.bigItems.length + ' 笔 · ¥' + J.money(st.bigTotal) + '</span></h3>' + bigRows + '</div>' : '') +
      (subRows ? '<div class="section-block"><h3>订阅参考 <span>不计入生活费 · 月均摊 ¥' + J.money(st.subTotal) + '</span></h3>' + subRows + '</div>' : '') +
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
    return '【' + J.ymLabel(ym) + ' 月账总结】\n生活费支出 ¥' + J.money(st.total) +
      '（不含订阅）\n\n' + text + '\n\n—— 月账 App';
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
    var syncReady = !!(syncCfg && syncCfg.enabled && syncCfg.token && syncCfg.repo);
    var syncSub = '私有仓库同步，与电脑本地 MCP 互通（Token 仅存本机）';
    var dotCls = '';
    if (syncReady) {
      if (syncCfg.lastErr) {
        dotCls = ' err';
        syncSub = '上次同步失败：' + syncCfg.lastErr;
      } else if (syncCfg.lastSyncAt) {
        dotCls = ' ok';
        syncSub = '已同步 · ' + syncCfg.lastSyncAt.slice(5, 16).replace('T', ' ') + ' · ' + syncCfg.repo;
      } else {
        dotCls = ' ok';
        syncSub = '已启用 · ' + syncCfg.repo;
      }
    }
    var aiReady = !!(aiCfg && aiCfg.apiKey);
    var aiSub = aiReady
      ? ('已配置 · ' + (aiCfg.model || 'deepseek-flash') + '（Key 仅存本机）')
      : '拍照或选付款截图自动记账，默认预设 DeepSeek';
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
          '<div class="st"><b>大额阈值</b><small>单笔达到此金额标记为大额，不计入生活费</small></div>' +
          '<input type="number" id="setBig" value="' + (state.settings.bigThreshold || 500) + '" step="100" min="0">' +
        '</div>' +
      '</div>' +
      '<div class="set-group">' +
        '<h3>云同步（GitHub 私有库）</h3>' +
        '<div class="setrow">' +
          '<div class="st"><b><span class="sync-dot' + dotCls + '"></span>' + (syncReady ? '已开启云同步' : '未开启云同步') + '</b><small>' + esc(syncSub) + '</small></div>' +
          '<div class="sync-acts">' +
            (syncReady ? '<button class="act" data-act="sync-now">同步</button>' : '') +
            '<button class="act" data-act="open-sync">' + (syncReady ? '设置' : '配置') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="set-group">' +
        '<h3>识图记账（AI 视觉）</h3>' +
        '<div class="setrow">' +
          '<div class="st"><b><span class="sync-dot' + (aiReady ? ' ok' : '') + '"></span>' + (aiReady ? '已开启识图记账' : '未配置 API Key') + '</b><small>' + esc(aiSub) + '</small></div>' +
          '<button class="act" data-act="open-ai">' + (aiReady ? '设置' : '配置') + '</button>' +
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
    var rows = [['日期', '大类', '备注', '金额', '大额', '计入生活费']];
    state.tx.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (t) {
      rows.push([
        t.date,
        J.groupOf(J.groupOfTx(t)).name,
        J.displayNote(t),
        t.amount.toFixed(2),
        t.big && !t.cardSpend ? '是' : '',
        t.cardSpend ? '否（储值卡刷卡）' : (t.big ? '否（大额特别支出）' : '是')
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
    var curGroup = J.groupOfTx(t);
    var curCardId = t.cardId || '';
    var spendCardObj = curCardId ? J.cardOf(state, curCardId) : null;
    var rechargeCard = t.rechargeCardId ? J.cardOf(state, t.rechargeCardId) : null;
    var subText = t.date + ' · ' + J.groupOf(curGroup).name +
      (t.cardSpend ? (' · ' + (spendCardObj ? esc(spendCardObj.name) : '储值卡') + '刷卡（不计生活费）') :
        (rechargeCard ? (' · ' + esc(rechargeCard.name) + '充值') : ''));
    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>改这笔</h3>' +
      '<p class="sub">' + subText + '</p>' +
      '<div class="amount-box"><span class="cny">¥</span>' +
        '<input id="shAmount" class="amount-input" type="text" inputmode="decimal" value="' + t.amount.toFixed(2) + '"></div>' +
      '<div class="field"><div class="flabel">大类</div><div class="groups-pick">' + groupsHtml(curGroup, 'shtx') + '</div></div>' +
      '<div class="field-row">' +
        '<label class="fbox"><span>备注</span><input id="shNote" maxlength="40" placeholder="例如：KFC、Steam" value="' + esc(curNote === '未备注' ? '' : curNote) + '"></label>' +
        '<label class="fbox"><span>日期</span><input id="shDate" type="date" value="' + t.date + '"></label>' +
      '</div>' +
      (curCardId ? cardPickHtml(curCardId, 'shtx') : '') +
      (t.cardSpend ? '' : '<div class="switch-row"><div class="sw-text"><b>特别支出 / 大额</b><small>单独记录，不计入生活费</small></div>' +
        '<button type="button" class="switch' + (t.big ? ' on' : '') + '" id="shBig"><i></i></button></div>') +
      '<button class="primary" id="shSave">保存修改</button>' +
      '<button class="primary warn sm" id="shDel">删掉这笔</button>'
    );
    wireChoices(mask);
    var big = $('#shBig', mask);
    if (big) big.addEventListener('click', function () { big.classList.toggle('on'); });
    $('#shSave', mask).addEventListener('click', function () {
      var amt = parseAmount($('#shAmount', mask).value);
      if (!amt) { toast('金额不能为空'); return; }
      var oldAmt = Number(t.amount) || 0;
      if (t.rechargeCardId) {
        J.adjustCardForRechargeTx(state, t.rechargeCardId, oldAmt, amt, t.id);
      } else if (curCardId) {
        var newCardId = (state.cards && state.cards.length) ? (getChoice(mask, 'shtx', 'cardpick') || '') : curCardId;
        J.adjustCardForTx(state, curCardId, oldAmt, newCardId, amt);
        if (newCardId) { t.cardId = newCardId; t.cardSpend = true; }
        else { delete t.cardId; delete t.cardSpend; }
      }
      t.amount = amt;
      t.group = getChoice(mask, 'shtx', 'group') || curGroup;
      t.date = $('#shDate', mask).value || t.date;
      t.note = ($('#shNote', mask).value || '').trim() || J.groupOf(t.group).name;
      t.big = big ? big.classList.contains('on') : false;
      t.updatedAt = Date.now();
      ui.listYM = J.ymOf(t.date);
      save();
      closeMask();
      toast('改好了');
      render();
    });
    $('#shDel', mask).addEventListener('click', function () {
      var extraMsg = t.rechargeCardId ? '\n对应的储值卡余额也会同步扣回。' : (t.cardId ? '\n扣过的储值卡余额会自动退回。' : '');
      if (!confirm('删掉这笔 ¥' + J.money(t.amount) + '？' + extraMsg)) return;
      if (t.rechargeCardId) J.adjustCardForRechargeTx(state, t.rechargeCardId, Number(t.amount) || 0, 0, t.id);
      else if (t.cardId) J.adjustCardForTx(state, t.cardId, Number(t.amount) || 0, null, 0);
      state.tx = state.tx.filter(function (x) { return x.id !== id; });
      markDeleted(id);
      save();
      closeMask();
      toast('已删除');
      render();
    });
  }

  /* ================= 储值卡弹层（新增 / 充值 / 校准 / 编辑） ================= */

  function openNewCardSheet() {
    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>添加储值卡</h3>' +
      '<p class="sub">新建时的初始余额不计入生活费，后续每次充值都会自动计入生活费。</p>' +
      '<div class="field"><div class="flabel">卡片名称</div><div class="fbox"><input id="ncName" maxlength="20" placeholder="例如：校园卡、饭卡、交通卡"></div></div>' +
      '<div class="amount-box"><span class="cny">¥</span>' +
        '<input id="ncBal" class="amount-input" type="text" inputmode="decimal" placeholder="当前余额 0.00" autocomplete="off" maxlength="10"></div>' +
      '<div class="field"><div class="flabel">默认大类（充值计入生活费时归入）</div><div class="groups-pick">' + groupsHtml('food', 'nc') + '</div></div>' +
      '<button class="primary" id="ncSave">保存卡片</button>'
    );
    wireChoices(mask);
    $('#ncSave', mask).addEventListener('click', function () {
      var name = ($('#ncName', mask).value || '').trim();
      if (!name) { toast('先填卡片名称'); $('#ncName', mask).focus(); return; }
      var rawBal = String($('#ncBal', mask).value || '').replace(/[^\d.]/g, '');
      var bal = rawBal ? J.round2(Number(rawBal) || 0) : 0;
      var dg = getChoice(mask, 'nc', 'group') || 'food';
      if (!Array.isArray(state.cards)) state.cards = [];
      state.cards.push({
        id: J.uid(),
        name: name,
        balance: bal,
        defaultGroup: dg,
        recharges: bal > 0 ? [{ id: J.uid(), date: J.todayStr(), amount: bal, note: '初始余额', at: Date.now() }] : [],
        spends: [],
        createdAt: Date.now()
      });
      save();
      closeMask();
      toast('已添加 ' + name);
      render();
    });
  }

  function openRechargeSheet(id) {
    var c = J.cardOf(state, id);
    if (!c) return;
    var gName = J.groupOf(c.defaultGroup).name;
    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>' + esc(c.name) + ' · 充值</h3>' +
      '<p class="sub">当前余额 ¥' + J.money(c.balance) + ' · 充值计入本月生活费（归入「' + gName + '」）</p>' +
      '<div class="amount-box"><span class="cny">¥</span>' +
        '<input id="rcAmt" class="amount-input" type="text" inputmode="decimal" placeholder="0.00" autocomplete="off" maxlength="10"></div>' +
      '<div class="field-row">' +
        '<label class="fbox"><span>日期</span><input id="rcDate" type="date" value="' + J.todayStr() + '"></label>' +
        '<label class="fbox"><span>备注</span><input id="rcNote" maxlength="30" placeholder="充值（选填）"></label>' +
      '</div>' +
      '<button class="primary" id="rcSave">确认充值</button>'
    );
    var inp = $('#rcAmt', mask);
    setTimeout(function () { if (inp) inp.focus(); }, 60);
    $('#rcSave', mask).addEventListener('click', function () {
      var amt = parseAmount(inp.value);
      if (!amt) { toast('先填充值金额'); inp.focus(); return; }
      var dt = $('#rcDate', mask).value || J.todayStr();
      var note = ($('#rcNote', mask).value || '').trim() || '充值';
      J.rechargeCard(state, id, amt, dt, note);
      save();
      closeMask();
      toast(c.name + '充值 ¥' + J.money(amt) + ' 已计入' + gName + '（余额 ¥' + J.money(c.balance) + '）');
      render();
    });
  }

  function openReconcileSheet(id) {
    var c = J.cardOf(state, id);
    if (!c) return;
    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>' + esc(c.name) + ' · 校准余额</h3>' +
      '<p class="sub">当前系统余额 ¥' + J.money(c.balance) + '，输入卡里实际剩余金额即可对平（不重复计入生活费）</p>' +
      '<div class="amount-box"><span class="cny">¥</span>' +
        '<input id="recBal" class="amount-input" type="text" inputmode="decimal" placeholder="' + c.balance.toFixed(2) + '" autocomplete="off" maxlength="10"></div>' +
      '<div class="reconcile-preview" id="recPrev">输入实际余额后，将自动计算差额</div>' +
      '<button class="primary" id="recSave">确认校准</button>'
    );
    var inp = $('#recBal', mask);
    var prev = $('#recPrev', mask);
    function updatePrev() {
      var s = String(inp.value || '').replace(/[^\d.]/g, '');
      if (!s) {
        prev.className = 'reconcile-preview';
        prev.textContent = '输入实际余额后，将自动计算差额';
        return;
      }
      var actual = J.round2(Number(s));
      if (!isFinite(actual) || actual < 0) return;
      var diff = J.round2(c.balance - actual);
      if (diff > 0) {
        prev.className = 'reconcile-preview';
        prev.textContent = '少了 ¥' + J.money(diff) + '：将同步扣减卡内余额（充值时已计入生活费，不重复扣预算）';
      } else if (diff < 0) {
        prev.className = 'reconcile-preview';
        prev.textContent = '多了 ¥' + J.money(Math.abs(diff)) + '：将直接调增卡内余额（不计入生活费）';
      } else {
        prev.className = 'reconcile-preview';
        prev.textContent = '与当前余额一致，无需调整';
      }
    }
    inp.addEventListener('input', updatePrev);
    setTimeout(function () { if (inp) inp.focus(); }, 60);
    $('#recSave', mask).addEventListener('click', function () {
      var s = String(inp.value || '').replace(/[^\d.]/g, '');
      if (!s) { toast('先填卡里实际余额'); inp.focus(); return; }
      var actual = J.round2(Number(s));
      if (!isFinite(actual) || actual < 0) { toast('请输入有效余额'); return; }
      var res = J.reconcileCard(state, id, actual);
      save();
      closeMask();
      if (res && res.kind === 'spend') toast('卡内余额已扣减 ¥' + J.money(res.diff) + '，对平为 ¥' + J.money(c.balance));
      else if (res && res.kind === 'topup') toast('卡内余额已调增 ¥' + J.money(res.diff));
      else toast('余额已一致');
      render();
    });
  }

  function openCardSheet(id) {
    var c = J.cardOf(state, id);
    if (!c) return;
    var recs = (c.recharges || []).slice().reverse().slice(0, 5);
    var recHtml = recs.length
      ? '<div class="section-block" style="margin-top:16px"><h3>最近充值记录 <span>充值计入生活费</span></h3>' +
          recs.map(function (r) {
            return '<div class="minirow"><span class="n">' + esc(r.note || '充值') + '</span><span class="d">' + r.date + '</span><span class="v">+¥' + J.money(r.amount) + '</span></div>';
          }).join('') +
        '</div>'
      : '';
    var txSpends = (state.tx || []).filter(function (t) { return t.cardSpend && t.cardId === c.id; }).map(function (t) {
      return { date: t.date, amount: t.amount, note: J.displayNote(t), at: t.at || 0 };
    });
    var sps = txSpends.concat(c.spends || []).sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return (b.at || 0) - (a.at || 0);
    }).slice(0, 5);
    var spHtml = sps.length
      ? '<div class="section-block" style="margin-top:12px"><h3>最近刷卡 / 校准 <span>记账单 · 不计生活费</span></h3>' +
          sps.map(function (r) {
            return '<div class="minirow"><span class="n">' + esc(r.note || '刷卡消费') + '</span><span class="d">' + r.date + '</span><span class="v">-¥' + J.money(r.amount) + '</span></div>';
          }).join('') +
        '</div>'
      : '';
    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>' + esc(c.name) + '</h3>' +
      '<p class="sub">当前余额 ¥' + J.money(c.balance) + ' · 默认大类：' + J.groupOf(c.defaultGroup).name + '</p>' +
      '<div class="btn-row" style="margin:0 0 14px">' +
        '<button type="button" class="primary sm" id="csRecharge">充值</button>' +
        '<button type="button" class="primary sm ghost" id="csReconcile">校准余额</button>' +
      '</div>' +
      '<div class="field"><div class="flabel">卡片名称</div><div class="fbox"><input id="csName" maxlength="20" value="' + esc(c.name) + '"></div></div>' +
      '<div class="field"><div class="flabel">默认大类</div><div class="groups-pick">' + groupsHtml(c.defaultGroup, 'cs') + '</div></div>' +
      recHtml +
      spHtml +
      '<button class="primary" id="csSave">保存卡片设置</button>' +
      '<button class="primary warn sm" id="csDel">删除这张卡</button>'
    );
    wireChoices(mask);
    $('#csRecharge', mask).addEventListener('click', function () { openRechargeSheet(id); });
    $('#csReconcile', mask).addEventListener('click', function () { openReconcileSheet(id); });
    $('#csSave', mask).addEventListener('click', function () {
      var name = ($('#csName', mask).value || '').trim();
      if (!name) { toast('名称不能为空'); return; }
      c.name = name;
      c.defaultGroup = getChoice(mask, 'cs', 'group') || c.defaultGroup;
      save();
      closeMask();
      toast('卡片已更新');
      render();
    });
    $('#csDel', mask).addEventListener('click', function () {
      if (!confirm('删除储值卡「' + c.name + '」？\n已记过的历史消费账单会保留。')) return;
      state.cards = (state.cards || []).filter(function (x) { return x.id !== id; });
      markDeleted(id);
      save();
      closeMask();
      toast('卡片已删除');
      render();
    });
  }

  /* ================= 心愿单弹层（新增 / 攒一笔 / 已买下 / 详情） ================= */

  function openNewWishSheet() {
    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>许个心愿</h3>' +
      '<p class="sub">给想买的东西设个目标，平时攒钱不占生活费预算。</p>' +
      '<div class="field"><div class="flabel">想买什么</div><div class="fbox"><input id="nwName" maxlength="30" placeholder="例如：iPhone Air、Switch 2"></div></div>' +
      '<div class="amount-box"><span class="cny">¥</span>' +
        '<input id="nwTarget" class="amount-input" type="text" inputmode="decimal" placeholder="目标价格" autocomplete="off" maxlength="10"></div>' +
      '<div class="field-row">' +
        '<label class="fbox"><span>已攒金额（选填）</span><input id="nwSaved" type="text" inputmode="decimal" placeholder="0"></label>' +
        '<label class="fbox"><span>备注（选填）</span><input id="nwNote" maxlength="30" placeholder="型号 / 颜色"></label>' +
      '</div>' +
      '<div class="field"><div class="flabel">买下后归入大类</div><div class="groups-pick">' + groupsHtml('life', 'nw') + '</div></div>' +
      '<button class="primary" id="nwSave">加入心愿单</button>'
    );
    wireChoices(mask);
    var nameInp = $('#nwName', mask);
    var manualGroup = false;
    $$('[data-scope="nw"][data-group]', mask).forEach(function (b) {
      b.addEventListener('click', function () { manualGroup = true; });
    });
    nameInp.addEventListener('input', function () {
      if (manualGroup) return;
      var s = (nameInp.value || '').trim();
      if (!s) return;
      var g = J.classifyGroup(s, 'life');
      $$('[data-scope="nw"][data-group]', mask).forEach(function (x) {
        x.classList.toggle('on', x.getAttribute('data-group') === g);
      });
    });
    $('#nwSave', mask).addEventListener('click', function () {
      var name = (nameInp.value || '').trim();
      var target = parseAmount($('#nwTarget', mask).value);
      if (!name) { toast('先写想买什么'); nameInp.focus(); return; }
      if (!target) { toast('先填目标价格'); $('#nwTarget', mask).focus(); return; }
      var rawSaved = String($('#nwSaved', mask).value || '').replace(/[^\d.]/g, '');
      var saved = rawSaved ? J.round2(Number(rawSaved) || 0) : 0;
      J.addWish(state, {
        name: name,
        target: target,
        saved: saved,
        group: getChoice(mask, 'nw', 'group') || 'life',
        note: ($('#nwNote', mask).value || '').trim()
      });
      save();
      closeMask();
      toast('已加入心愿单：' + name);
      render();
    });
  }

  function openWishSaveSheet(id) {
    var w = J.wishOf(state, id);
    if (!w) return;
    var remain = J.round2(Math.max(0, w.target - w.saved));
    var curYM = J.ymOf(J.todayStr());
    var curSurplus = J.monthSurplus(state, curYM);
    var quickBtns = ['<button type="button" data-qamt="100">+¥100</button>', '<button type="button" data-qamt="500">+¥500</button>'];
    if (curSurplus > 0) {
      quickBtns.push('<button type="button" data-qamt="' + curSurplus.toFixed(2) + '" data-from-surplus="1">转入本月剩余 ¥' + J.moneyShort(curSurplus) + '</button>');
    }
    if (remain > 0) {
      quickBtns.push('<button type="button" data-qamt="' + remain.toFixed(2) + '">补齐差额 ¥' + J.moneyShort(remain) + '</button>');
    }
    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>' + esc(w.name) + ' · 攒一笔</h3>' +
      '<p class="sub">已攒 ¥' + J.money(w.saved) + ' / 目标 ¥' + J.money(w.target) + ' · 超额不扣心愿单</p>' +
      '<div class="amount-box"><span class="cny">¥</span>' +
        '<input id="wsAmt" class="amount-input" type="text" inputmode="decimal" placeholder="0.00" autocomplete="off" maxlength="10"></div>' +
      '<div class="quick-amts">' + quickBtns.join('') + '</div>' +
      '<div class="field-row">' +
        '<label class="fbox"><span>日期</span><input id="wsDate" type="date" value="' + J.todayStr() + '"></label>' +
        '<label class="fbox"><span>备注</span><input id="wsNote" maxlength="30" placeholder="攒一笔（选填）"></label>' +
      '</div>' +
      '<button class="primary" id="wsSave">存入心愿罐</button>'
    );
    var inp = $('#wsAmt', mask);
    var fromSurplus = false;
    $$('[data-qamt]', mask).forEach(function (b) {
      b.addEventListener('click', function () {
        inp.value = b.getAttribute('data-qamt');
        fromSurplus = b.getAttribute('data-from-surplus') === '1';
      });
    });
    inp.addEventListener('input', function () { fromSurplus = false; });
    setTimeout(function () { if (inp) inp.focus(); }, 60);
    $('#wsSave', mask).addEventListener('click', function () {
      var amt = parseAmount(inp.value);
      if (!amt) { toast('先填攒多少'); inp.focus(); return; }
      var dt = $('#wsDate', mask).value || J.todayStr();
      var note = ($('#wsNote', mask).value || '').trim();
      if (fromSurplus) {
        J.transferSurplusToWish(state, curYM, id, { amount: amt, date: dt, note: note || (J.ymLabel(curYM) + ' 剩余生活费转入') });
      } else {
        J.saveToWish(state, id, amt, dt, note || '攒一笔');
      }
      save();
      closeMask();
      var pct = Math.min(100, Math.round((w.saved / w.target) * 100));
      toast(w.name + ' +¥' + J.moneyShort(amt) + '（进度 ' + pct + '%）');
      render();
    });
  }

  function openWishBuySheet(id) {
    var w = J.wishOf(state, id);
    if (!w) return;
    var gName = J.groupOf(w.group).name;
    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>拿下「' + esc(w.name) + '」</h3>' +
      '<p class="sub">已攒 ¥' + J.money(w.saved) + '；如实付价高于已攒金额，需要补的差额会自动计入本月生活费。</p>' +
      '<div class="amount-box"><span class="cny">¥</span>' +
        '<input id="wbAmt" class="amount-input" type="text" inputmode="decimal" value="' + w.target.toFixed(2) + '"></div>' +
      '<div class="reconcile-preview" id="wbPrev"></div>' +
      '<div class="field"><label class="fbox"><span>购买日期</span><input id="wbDate" type="date" value="' + J.todayStr() + '"></label></div>' +
      '<button class="primary" id="wbSave">确认已买下</button>'
    );
    var inp = $('#wbAmt', mask);
    var prev = $('#wbPrev', mask);
    function updateBuyPrev() {
      var price = parseAmount(inp.value) || 0;
      var topUp = J.round2(Math.max(0, price - w.saved));
      if (topUp > 0) {
        prev.className = 'reconcile-preview warn';
        prev.textContent = '需补钱 ¥' + J.money(topUp) + '：将自动计入本月生活费（归入「' + gName + '」）';
      } else {
        prev.className = 'reconcile-preview';
        prev.textContent = '已攒 ¥' + J.money(w.saved) + ' 已覆盖实付价，无需补钱（不扣本月生活费）';
      }
    }
    inp.addEventListener('input', updateBuyPrev);
    updateBuyPrev();
    $('#wbSave', mask).addEventListener('click', function () {
      var price = parseAmount(inp.value) || w.target;
      var dt = $('#wbDate', mask).value || J.todayStr();
      var res = J.buyWish(state, id, { date: dt, amount: price });
      save();
      closeMask();
      if (res && res.topUp > 0) toast('恭喜拿下 ' + w.name + '，补差 ¥' + J.moneyShort(res.topUp) + ' 已计入生活费');
      else toast('恭喜拿下 ' + w.name + '，无需补钱！');
      render();
    });
  }

  function openWishRecordSheet(wishId, recId) {
    var w = J.wishOf(state, wishId);
    if (!w) return;
    var rec = (w.records || []).filter(function (r) { return r.id === recId; })[0];
    if (!rec) return;
    var isNeg = Number(rec.amount) < 0;
    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>修改攒钱记录</h3>' +
      '<p class="sub">' + esc(w.name) + ' · 修改或删除会自动更新已攒总额</p>' +
      '<div class="amount-box"><span class="cny">' + (isNeg ? '-¥' : '¥') + '</span>' +
        '<input id="wrAmt" class="amount-input" type="text" inputmode="decimal" value="' + Math.abs(Number(rec.amount) || 0).toFixed(2) + '" autocomplete="off" maxlength="10"></div>' +
      '<div class="field-row">' +
        '<label class="fbox"><span>日期</span><input id="wrDate" type="date" value="' + esc(rec.date || J.todayStr()) + '"></label>' +
        '<label class="fbox"><span>备注</span><input id="wrNote" maxlength="30" placeholder="攒一笔" value="' + esc(rec.note || '') + '"></label>' +
      '</div>' +
      '<button class="primary" id="wrSave">保存这条记录</button>' +
      '<div class="btn-row">' +
        '<button type="button" class="primary sm ghost" id="wrBack">返回心愿</button>' +
        '<button type="button" class="primary sm warn" id="wrDel">删除这条记录</button>' +
      '</div>'
    );
    $('#wrBack', mask).addEventListener('click', function () { openWishSheet(wishId); });
    $('#wrSave', mask).addEventListener('click', function () {
      var a = parseAmount($('#wrAmt', mask).value);
      if (!a) { toast('金额必须大于 0'); $('#wrAmt', mask).focus(); return; }
      var signed = isNeg ? -a : a;
      var dt = $('#wrDate', mask).value || rec.date || J.todayStr();
      var note = ($('#wrNote', mask).value || '').trim();
      J.updateWishRecord(state, wishId, recId, { amount: signed, date: dt, note: note });
      save();
      toast('攒钱记录已更新');
      render();
      openWishSheet(wishId);
    });
    $('#wrDel', mask).addEventListener('click', function () {
      if (!confirm('删除这条 ' + (isNeg ? '-¥' : '+¥') + J.money(Math.abs(rec.amount)) + ' 的记录？\n心愿已攒总额会自动同步扣回。')) return;
      J.deleteWishRecord(state, wishId, recId);
      save();
      toast('记录已删除');
      render();
      openWishSheet(wishId);
    });
  }

  function openWishSheet(id) {
    var w = J.wishOf(state, id);
    if (!w) return;
    var recs = (w.records || []).slice().reverse();
    var recHtml = recs.length
      ? '<div class="section-block" style="margin-top:16px"><h3>攒钱记录（共 ' + recs.length + ' 条）<span>点击可修改</span></h3>' +
          '<div class="wish-rec-list">' +
          recs.map(function (r) {
            var amt = Number(r.amount) || 0;
            var neg = amt < 0;
            return '<button type="button" class="minirow-btn" data-wrec="' + esc(r.id) + '">' +
              '<span class="n">' + esc(r.note || '攒一笔') + '</span>' +
              '<span class="d">' + esc(r.date || '') + '</span>' +
              '<span class="v' + (neg ? ' neg' : '') + '">' + (neg ? '-¥' : '+¥') + J.money(Math.abs(amt)) + '</span>' +
              '<span class="arr">›</span>' +
            '</button>';
          }).join('') +
          '</div>' +
        '</div>'
      : '';
    var topActs = w.boughtAt
      ? '<div class="field" style="margin:0 0 12px"><button type="button" class="primary sm ghost" id="wdReopen">重新放回进行中</button></div>'
      : '<div class="btn-row" style="margin:0 0 14px">' +
          '<button type="button" class="primary sm" id="wdSaveBtn">攒一笔</button>' +
          '<button type="button" class="primary sm ghost" id="wdBuyBtn">已买下</button>' +
        '</div>';
    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>' + esc(w.name) + '</h3>' +
      '<p class="sub">已攒 ¥' + J.money(w.saved) + ' / 目标 ¥' + J.money(w.target) + (w.boughtAt ? ' · 已实现于 ' + w.boughtAt : '') + '</p>' +
      topActs +
      '<div class="field"><div class="flabel">心愿名称</div><div class="fbox"><input id="wdName" maxlength="30" value="' + esc(w.name) + '"></div></div>' +
      '<div class="field-row">' +
        '<label class="fbox"><span>目标价格</span><input id="wdTarget" type="text" inputmode="decimal" value="' + w.target.toFixed(2) + '"></label>' +
        '<label class="fbox"><span>已攒金额</span><input id="wdSaved" type="text" inputmode="decimal" value="' + (Number(w.saved) || 0).toFixed(2) + '"></label>' +
      '</div>' +
      '<div class="field"><div class="flabel">备注</div><div class="fbox"><input id="wdNote" maxlength="30" placeholder="型号 / 颜色（选填）" value="' + esc(w.note || '') + '"></div></div>' +
      '<div class="field"><div class="flabel">所属大类</div><div class="groups-pick">' + groupsHtml(w.group, 'wd') + '</div></div>' +
      recHtml +
      '<button class="primary" id="wdSave">保存修改</button>' +
      '<button class="primary warn sm" id="wdDel">删除这个心愿</button>'
    );
    wireChoices(mask);
    $$('[data-wrec]', mask).forEach(function (b) {
      b.addEventListener('click', function () {
        openWishRecordSheet(id, b.getAttribute('data-wrec'));
      });
    });
    var sb = $('#wdSaveBtn', mask);
    if (sb) sb.addEventListener('click', function () { openWishSaveSheet(id); });
    var bb = $('#wdBuyBtn', mask);
    if (bb) bb.addEventListener('click', function () { openWishBuySheet(id); });
    var rb = $('#wdReopen', mask);
    if (rb) rb.addEventListener('click', function () {
      w.boughtAt = null;
      w.boughtTxId = null;
      w.updatedAt = Date.now();
      save();
      closeMask();
      toast('已放回心愿单');
      render();
    });
    $('#wdSave', mask).addEventListener('click', function () {
      var name = ($('#wdName', mask).value || '').trim();
      var target = parseAmount($('#wdTarget', mask).value);
      if (!name) { toast('名称不能为空'); return; }
      if (!target) { toast('目标价格不能为空'); return; }
      var rawSaved = String($('#wdSaved', mask).value || '').replace(/[^\d.]/g, '');
      var newSaved = rawSaved ? J.round2(Number(rawSaved) || 0) : 0;
      if (!isFinite(newSaved) || newSaved < 0) newSaved = 0;
      var diffSaved = J.round2(newSaved - (Number(w.saved) || 0));
      if (diffSaved !== 0) {
        if (!Array.isArray(w.records)) w.records = [];
        w.records.push({
          id: J.uid(),
          date: J.todayStr(),
          amount: diffSaved,
          note: '手动调整已攒金额',
          at: Date.now()
        });
        w.saved = newSaved;
      }
      w.name = name;
      w.target = target;
      w.note = ($('#wdNote', mask).value || '').trim();
      w.group = getChoice(mask, 'wd', 'group') || w.group;
      w.updatedAt = Date.now();
      save();
      closeMask();
      toast('心愿已更新');
      render();
    });
    $('#wdDel', mask).addEventListener('click', function () {
      if (!confirm('删除心愿「' + w.name + '」？')) return;
      state.wishes = (state.wishes || []).filter(function (x) { return x.id !== id; });
      markDeleted(id);
      save();
      closeMask();
      toast('已删除心愿');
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
      markDeleted(id);
      save();
      closeMask();
      toast('订阅已删除');
      render();
    });
  }

  function openSyncSheet() {
    var cfg = syncCfg || loadSyncCfg();
    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>云同步（GitHub 私有库）</h3>' +
      '<p class="sub">手机网页与电脑本地 MCP 共享同一份私有账本。Token 仅保存在当前设备本地，绝不写入代码或备份。</p>' +
      '<div class="switch-row" style="margin-top:8px"><div class="sw-text"><b>开启自动云同步</b><small>打开时自动拉取，记账后自动同步到私有仓库</small></div>' +
        '<button type="button" class="switch' + (cfg.enabled ? ' on' : '') + '" id="syOn"><i></i></button></div>' +
      '<div class="field"><div class="flabel">私有仓库（owner/repo）</div><div class="fbox"><input id="syRepo" value="' + esc(cfg.repo || '2yzc7y4kvp-maker/jizhang-data') + '" placeholder="2yzc7y4kvp-maker/jizhang-data" autocomplete="off"></div></div>' +
      '<div class="field"><div class="flabel">账本文件名</div><div class="fbox"><input id="syPath" value="' + esc(cfg.path || 'ledger.json') + '" placeholder="ledger.json" autocomplete="off"></div></div>' +
      '<div class="field"><div class="flabel">GitHub Fine-grained Token（仅勾选此私有库 Contents 读写）</div><div class="fbox"><input id="syTok" type="password" value="' + esc(cfg.token || '') + '" placeholder="github_pat_..." autocomplete="off"></div></div>' +
      '<button class="primary" id="sySave">保存并立即同步</button>' +
      (cfg.token ? '<button class="primary warn sm" id="syClear">清除本机 Token 并关闭</button>' : '')
    );
    var sw = $('#syOn', mask);
    sw.addEventListener('click', function () { sw.classList.toggle('on'); });
    $('#sySave', mask).addEventListener('click', function () {
      var repo = ($('#syRepo', mask).value || '').trim();
      var path = ($('#syPath', mask).value || '').trim() || 'ledger.json';
      var tok = ($('#syTok', mask).value || '').trim();
      var on = sw.classList.contains('on');
      if (on && (!repo || !tok)) { toast('开启同步需要填写仓库和 Token'); return; }
      syncCfg = Object.assign(cfg, { enabled: on, repo: repo, path: path, token: tok, lastErr: '' });
      saveSyncCfg();
      closeMask();
      if (on) {
        toast('正在连接私有仓库…');
        syncNow({ silent: false });
      } else {
        toast('已保存设置');
        render();
      }
    });
    var clr = $('#syClear', mask);
    if (clr) {
      clr.addEventListener('click', function () {
        syncCfg = Object.assign(cfg, { enabled: false, token: '', sha: '', lastErr: '' });
        saveSyncCfg();
        closeMask();
        toast('已清除本机 Token');
        render();
      });
    }
  }

  function openAiSheet(fromScan) {
    var cfg = aiCfg || loadAiCfg();
    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>识图记账（AI 视觉）</h3>' +
      '<p class="sub">' + (fromScan ? '首次识图请先填入 DeepSeek API Key，保存后再点相机图标即可拍照或选截图。' : '默认预设 DeepSeek 识图模型（deepseek-flash），也兼容任意 OpenAI 格式视觉接口。Key 仅存当前设备本地，绝不上传代码或云端。') + '</p>' +
      '<div class="field"><div class="flabel">API Key</div><div class="fbox"><input id="aiKey" type="password" value="' + esc(cfg.apiKey || '') + '" placeholder="sk-..." autocomplete="off"></div></div>' +
      '<div class="field-row">' +
        '<label class="fbox"><span>视觉模型</span><input id="aiModel" value="' + esc(cfg.model || 'deepseek-flash') + '" placeholder="deepseek-flash" autocomplete="off"></label>' +
        '<label class="fbox"><span>快速恢复默认</span><button type="button" id="aiResetDs" style="width:100%;text-align:left;font-size:13.5px;color:var(--accent);font-weight:600;height:22px">DeepSeek 识图</button></label>' +
      '</div>' +
      '<div class="field"><div class="flabel">接口地址（OpenAI 兼容 /chat/completions）</div><div class="fbox"><input id="aiUrl" value="' + esc(cfg.baseUrl || 'https://api.deepseek.com/chat/completions') + '" autocomplete="off"></div></div>' +
      '<button class="primary" id="aiSave">保存配置</button>' +
      (cfg.apiKey ? '<button class="primary warn sm" id="aiClear">清除本机 API Key</button>' : '')
    );
    $('#aiResetDs', mask).addEventListener('click', function () {
      $('#aiUrl', mask).value = 'https://api.deepseek.com/chat/completions';
      $('#aiModel', mask).value = 'deepseek-flash';
      toast('已恢复 DeepSeek 识图默认参数');
    });
    $('#aiSave', mask).addEventListener('click', function () {
      var key = ($('#aiKey', mask).value || '').trim();
      var model = ($('#aiModel', mask).value || '').trim() || 'deepseek-flash';
      var url = ($('#aiUrl', mask).value || '').trim() || 'https://api.deepseek.com/chat/completions';
      aiCfg = { baseUrl: url, model: model, apiKey: key };
      saveAiCfg();
      closeMask();
      toast(key ? '识图配置已保存' : '已保存（未填 Key）');
      render();
    });
    var clr = $('#aiClear', mask);
    if (clr) {
      clr.addEventListener('click', function () {
        aiCfg = Object.assign(cfg, { apiKey: '' });
        saveAiCfg();
        closeMask();
        toast('已清除本机 API Key');
        render();
      });
    }
  }

  function openScanResultSheet(items, previewDataUrl) {
    var draft = items.map(function (x) {
      return Object.assign({ checked: true }, x);
    });
    var listHtml = draft.map(function (it, i) {
      var kindDesc = it.kind === 'recharge'
        ? ('储值卡充值 · ' + esc(it.cardName) + '（计入生活费）')
        : (it.kind === 'card-spend' ? ('储值卡刷卡 · ' + esc(it.cardName) + '（记账单 · 不扣生活费）') : '');
      return '<div class="scan-item" data-idx="' + i + '">' +
        '<div class="scan-top">' +
          '<button type="button" class="scan-chk on" data-schk="' + i + '">✓</button>' +
          '<input class="scan-note" data-snote="' + i + '" value="' + esc(it.note) + '" maxlength="40">' +
          '<input class="scan-amt" data-samt="' + i + '" type="text" inputmode="decimal" value="' + it.amount.toFixed(2) + '">' +
        '</div>' +
        '<div class="scan-meta">' +
          '<div class="scan-grps">' +
            J.GROUPS.map(function (g) {
              return '<button type="button" class="g-' + g.key + (it.group === g.key ? ' on' : '') + '" data-sgrp="' + i + '" data-gk="' + g.key + '">' + g.name + '</button>';
            }).join('') +
          '</div>' +
          '<input class="scan-date" data-sdate="' + i + '" type="date" value="' + esc(it.date) + '">' +
        '</div>' +
        (kindDesc ? '<div class="scan-kind">' + kindDesc + '</div>' : '') +
      '</div>';
    }).join('');

    var mask = openMask(
      '<div class="handle"></div>' +
      '<h3>识图结果确认</h3>' +
      '<p class="sub">共识别出 ' + draft.length + ' 笔，核对或微调后一键入账</p>' +
      (previewDataUrl ? '<img class="scan-thumb" src="' + previewDataUrl + '" alt="截图预览">' : '') +
      '<div id="scanList">' + listHtml + '</div>' +
      '<button class="primary" id="scanCommit">确认记账</button>'
    );

    function syncCommitBtn() {
      var cnt = 0, sum = 0;
      draft.forEach(function (d) {
        if (!d.checked) return;
        var a = parseAmount(d.amount);
        if (a > 0) { cnt++; sum += a; }
      });
      var btn = $('#scanCommit', mask);
      if (btn) btn.textContent = cnt ? ('确认记账（' + cnt + ' 笔 · ¥' + J.money(sum) + '）') : '请至少勾选 1 笔';
    }
    syncCommitBtn();

    $$('[data-schk]', mask).forEach(function (b) {
      b.addEventListener('click', function () {
        var i = Number(b.getAttribute('data-schk'));
        draft[i].checked = !draft[i].checked;
        b.classList.toggle('on', draft[i].checked);
        var row = $('[data-idx="' + i + '"]', mask);
        if (row) row.classList.toggle('off', !draft[i].checked);
        syncCommitBtn();
      });
    });
    $$('[data-snote]', mask).forEach(function (inp) {
      inp.addEventListener('input', function () {
        draft[Number(inp.getAttribute('data-snote'))].note = inp.value;
      });
    });
    $$('[data-samt]', mask).forEach(function (inp) {
      inp.addEventListener('input', function () {
        draft[Number(inp.getAttribute('data-samt'))].amount = parseAmount(inp.value);
        syncCommitBtn();
      });
    });
    $$('[data-sdate]', mask).forEach(function (inp) {
      inp.addEventListener('change', function () {
        draft[Number(inp.getAttribute('data-sdate'))].date = inp.value || J.todayStr();
      });
    });
    $$('[data-sgrp]', mask).forEach(function (b) {
      b.addEventListener('click', function () {
        var i = Number(b.getAttribute('data-sgrp'));
        var gk = b.getAttribute('data-gk');
        draft[i].group = gk;
        $$('[data-sgrp="' + i + '"]', mask).forEach(function (x) {
          x.classList.toggle('on', x.getAttribute('data-gk') === gk);
        });
      });
    });

    $('#scanCommit', mask).addEventListener('click', function () {
      var chosen = draft.filter(function (d) { return d.checked && parseAmount(d.amount) > 0; });
      if (!chosen.length) { toast('请至少勾选 1 笔有效金额'); return; }
      var th = state.settings.bigThreshold || 500;
      var now = Date.now();
      chosen.forEach(function (it, idx) {
        var amt = parseAmount(it.amount);
        var dt = /^\d{4}-\d{2}-\d{2}$/.test(it.date) ? it.date : J.todayStr();
        var note = String(it.note || '').trim() || J.groupOf(it.group).name;
        if (it.kind === 'recharge' && it.cardId) {
          J.rechargeCard(state, it.cardId, amt, dt, note);
        } else if (it.kind === 'card-spend' && it.cardId) {
          J.spendCard(state, it.cardId, amt, dt, note, { group: it.group });
        } else {
          state.tx.push({
            id: J.uid() + idx,
            date: dt,
            amount: amt,
            group: it.group || 'life',
            note: note,
            big: amt >= th,
            at: now + idx
          });
        }
      });
      ui.listYM = J.ymOf(chosen[0].date || J.todayStr());
      save();
      closeMask();
      toast('识图入账成功 · 已记 ' + chosen.length + ' 笔');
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
    'jump-group': function (el) {
      var gk = el.getAttribute('data-group');
      if (gk) {
        ui.filter = gk;
        ui.listYM = J.ymOf(J.todayStr());
        go('#/list');
      }
    },
    'open-tx': function (el) { openTxSheet(el.getAttribute('data-id')); },
    'open-sub': function (el) { openSubSheet(el.getAttribute('data-id')); },
    'sub-tab': function (el) {
      var t = el.getAttribute('data-subtab');
      ui.subTab = (t === 'cards' || t === 'wishes') ? t : 'subs';
      render();
    },
    'new-card': openNewCardSheet,
    'open-card': function (el) { openCardSheet(el.getAttribute('data-id')); },
    'card-recharge': function (el) { openRechargeSheet(el.getAttribute('data-id')); },
    'card-reconcile': function (el) { openReconcileSheet(el.getAttribute('data-id')); },
    'new-wish': openNewWishSheet,
    'open-wish': function (el) { openWishSheet(el.getAttribute('data-id')); },
    'wish-save': function (el) { openWishSaveSheet(el.getAttribute('data-id')); },
    'wish-buy': function (el) { openWishBuySheet(el.getAttribute('data-id')); },
    'wish-deposit-surplus': function (el) {
      var curYM = J.ymOf(J.todayStr());
      var r = J.transferSurplusToWish(state, curYM, el.getAttribute('data-id'));
      if (r && r.ok) {
        save();
        toast('已将本月剩余 ¥' + J.moneyShort(r.amount) + ' 存入 ' + r.wish.name);
        render();
      } else {
        toast('本月暂无可转入结余');
      }
    },
    'new-sub': function () { ui.mode = 'sub'; go('#/add'); },
    'go-add': function () { go('#/add'); },
    'copy-summary': function () {},
    'open-sync': openSyncSheet,
    'open-ai': function () { openAiSheet(false); },
    'sync-now': function () { toast('正在同步…'); syncNow({ silent: false }); },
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
      tx(cur, 5, 215, 'shop', 'icbc', '超市囤货'),
      { id: 'demo-cs1', date: d(cur, Math.min(5, todayDay)), amount: 15, group: 'food', cardId: 'demo-c1', cardSpend: true, note: '校园食堂午饭', big: false, at: Date.now() + 10 }
    ];
    var subs = [
      { id: 'demo-s1', name: '网易云音乐', amount: 168, cycle: 'yearly', start: J.addMonthsClamped(today, -6).slice(0, 7) + '-15', endDate: null, pay: 'icbc', note: '年费', createdAt: Date.now() },
      { id: 'demo-s2', name: 'iCloud 200G', amount: 21, cycle: 'monthly', start: J.ymAdd(cur, -4) + '-01', endDate: null, pay: 'wechat', note: '', createdAt: Date.now() },
      { id: 'demo-s3', name: 'AI 会员', amount: 420, cycle: 'quarterly', start: J.ymAdd(cur, -5) + '-20', endDate: null, pay: 'alipay', note: '季付', createdAt: Date.now() },
      { id: 'demo-s4', name: '某视频会员', amount: 25, cycle: 'monthly', start: J.ymAdd(cur, -9) + '-01', endDate: J.ymAdd(cur, -2) + '-10', pay: 'wechat', note: '', createdAt: Date.now() }
    ];
    var cards = [
      { id: 'demo-c1', name: '校园卡', balance: 185, defaultGroup: 'food', recharges: [{ id: 'demo-r1', date: d(cur, 1), amount: 200, note: '充值', at: Date.now() }], spends: [{ id: 'demo-sp1', date: d(cur, 4), amount: 15, note: '食堂', at: Date.now() }], createdAt: Date.now() }
    ];
    var wishes = [
      { id: 'demo-w1', name: 'iPhone Air', target: 5999, saved: 1500, group: 'life', note: '256G 星光色', records: [{ id: 'demo-wr1', date: d(cur, 1), amount: 1500, note: '攒一笔', at: Date.now() }], boughtAt: null, boughtTxId: null, createdAt: Date.now() }
    ];
    return J.migrate({ version: 1, tx: list, subs: subs, cards: cards, wishes: wishes, summaries: {}, settings: { bigThreshold: 500 } });
  }

  /* ================= 启动 ================= */

  function init() {
    var q = new URLSearchParams(location.search);
    demoMode = q.get('demo') === '1';
    storageOK = testStorage();
    syncCfg = loadSyncCfg();
    aiCfg = loadAiCfg();
    state = demoMode ? demoState() : loadState();
    autoSnapshot();
    autoRolloverBudget();
    if (!demoMode && syncCfg.enabled && syncCfg.token && syncCfg.repo) {
      setTimeout(function () { syncNow({ silent: true }); }, 120);
    }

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
