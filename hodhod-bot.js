    /*! Hodhod Smart Bot v2.1 - hodhod.academy */
(function () {
  'use strict';

  // ---------- منع التحميل المزدوج ----------
  if (window.__HODHOD_BOT_LOADED__) {
    console.warn('[HodhodBot] already loaded - skipping duplicate include');
    return;
  }
  window.__HODHOD_BOT_LOADED__ = true;

  var VERSION = '2.1';
  var LOG = '[HodhodBot]';

  // ---------- الإعدادات (تُقرأ من bot-config.js إن وُجد) ----------
  var userCfg =
    window.HODHOD_BOT_CONFIG ||
    window.HodhodBotConfig ||
    window.BOT_CONFIG ||
    window.botConfig ||
    {};

  var CDN_BASE = 'https://cdn.jsdelivr.net/gh/mawahube-hash/hodhod-smart-bot@main/';
  var RAW_BASE = 'https://raw.githubusercontent.com/mawahube-hash/hodhod-smart-bot/main/';
  var AVATAR_FILE = 'bot-avatar.png';

  var CFG = {
    workerUrl: '',                       // رابط Cloudflare Worker الخاص بهدهد (ضروري)
    avatarUrl: CDN_BASE + AVATAR_FILE,
    botName: 'مساعد هدهد',
    subtitle: 'أكاديمية هدهد',
    welcome: 'مرحباً بك في أكاديمية هدهد 👋 كيف أقدر أساعدك؟',
    teaser: 'كيف أقدر أساعدك؟',
    placeholder: 'اكتب سؤالك هنا...',
    sendLabel: 'إرسال',
    phone: '0022226707025',              // رقم هدهد (واتساب) - يظهر في رسالة الخطأ وفي ذيل النافذة
    showWhatsapp: true,                  // إظهار رابط واتساب في ذيل نافذة المحادثة (ليس زراً عائماً)
    whatsappLabel: 'تواصل معنا عبر واتساب',
    whatsappText: 'مرحباً، أتواصل معكم من موقع أكاديمية هدهد',
    accent: '#b9a97f',                   // لون التمييز (فقاعة المستخدم وحدود الرأس)
    dark: '#2a2a2a',                     // لون رأس النافذة وزر الإرسال
    right: 16,                           // px من اليمين
    bottom: 24,                          // px من الأسفل
    avatarWidth: 120,                    // عرض الشخصية على الكمبيوتر
    avatarWidthMobile: 84,
    timeoutMs: 30000,
    hideRoundFloaters: false,            // true = إخفاء أي زر دائري عائم صغير بالأسفل (قد يُخفي زر "للأعلى")
    hideGenericChat: false,              // true = إخفاء عناصر عامة مثل .chat-widget و .floating-button
    debug: /[?&]hbdebug=1/.test(location.search)
  };
  for (var k in userCfg) { if (Object.prototype.hasOwnProperty.call(userCfg, k)) CFG[k] = userCfg[k]; }
  // توافق مع مفاتيح bot-config.js
  if (!CFG.workerUrl && CFG.qwenEndpoint) CFG.workerUrl = CFG.qwenEndpoint;
  if (!CFG.workerUrl && CFG.worker_url) CFG.workerUrl = CFG.worker_url;
  if (userCfg.welcomeMessage && !userCfg.welcome) CFG.welcome = userCfg.welcomeMessage;
  if (userCfg.brandName && !userCfg.botName) CFG.botName = 'مساعد ' + userCfg.brandName;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // يحوّل 0022226707025 أو +22226707025 إلى 22226707025 لرابط wa.me
  function waLink() {
    var d = String(CFG.whatsapp && CFG.whatsapp !== true ? CFG.whatsapp : CFG.phone || '').replace(/\D/g, '').replace(/^00/, '');
    if (!d) return '';
    return 'https://wa.me/' + d + (CFG.whatsappText ? '?text=' + encodeURIComponent(CFG.whatsappText) : '');
  }

  console.log(LOG, 'v' + VERSION, 'loaded');
  if (!CFG.workerUrl) console.error(LOG, 'workerUrl is empty - set it in bot-config.js');
  // حماية من نسخ إعدادات بوت آخر بالخطأ
  if (userCfg.botSource && String(userCfg.botSource).toLowerCase() !== 'hodhod') {
    console.warn(LOG, 'bot-config.js looks like it belongs to another bot (botSource=' + userCfg.botSource + ')');
  }

  // ---------- 1) إخفاء الواتساب العائم والأدوات المنافسة ----------
  var HIDE_SELECTORS = [
    '#hodhod-smart-bot-root', '.kodee-fab', '#kodee-fab',
    '.joinchat', '#joinchat', '.joinchat__button',
    '.chaty', '.chaty-widget', '#chaty-widget-0', '.chaty-main-widget',
    '.wa__btn_popup', '.wa__popup_chat_box', '#wa-widget', '.whatsapp-widget',
    '#qlwapp', '.qlwapp', '.qlwapp-container',
    '.ht-ctc', '#ht-ctc-chat', '.ht_ctc_chat_style',
    '.floating-whatsapp', '.whatsapp-float', '.whatsapp-button', '.whatsapp_float',
    '.wp-whatsapp-chat', '#click-to-chat', '.click-to-chat', '.nta-wa-button',
    '#tidio-chat', '#tidio-chat-iframe', '#tawkchat-container', '.tawk-min-container',
    '#crisp-chatbox', '#hubspot-messages-iframe-container', '.fb_dialog', '.fb-customerchat',
    'iframe[src*="tidio"]', 'iframe[src*="tawk.to"]'
  ];
  if (CFG.hideGenericChat) {
    HIDE_SELECTORS = HIDE_SELECTORS.concat([
      '#chat-widget-container', '.chat-widget', '.chat-bubble', '.chat-button', '.chat-launcher',
      '.floating-chat', '.floating-button', '.floating-btn', '.sticky-chat', 'iframe[title*="chat" i]'
    ]);
  }
  if (Array.isArray(CFG.extraHideSelectors)) HIDE_SELECTORS = HIDE_SELECTORS.concat(CFG.extraHideSelectors);

  var hideStyle = document.createElement('style');
  hideStyle.id = 'hodhod-bot-hide';
  hideStyle.textContent = HIDE_SELECTORS.join(',\n') + '{display:none!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important}';
  (document.head || document.documentElement).appendChild(hideStyle);

  var host; // عنصر البوت (يُستثنى من الإخفاء)

  // كاشف: أي رابط/زر واتساب ثابت (fixed) بالأسفل يُخفى، وأي دائرة صغيرة إن فُعّل hideRoundFloaters
  function sweepFloaters() {
    var all = document.body ? document.body.getElementsByTagName('*') : [];
    var vh = window.innerHeight;
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (host && (el === host || host.contains(el))) continue;
      if (el.getAttribute && el.getAttribute('data-hbx-hidden')) continue;
      var cs;
      try { cs = window.getComputedStyle(el); } catch (e) { continue; }
      if (cs.position !== 'fixed' || cs.display === 'none') continue;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      var inBottom = r.top > vh * 0.55;
      if (!inBottom) continue;
      var smallish = r.width <= 130 && r.height <= 130 && r.width >= 28 && r.height >= 28;
      var br = parseFloat(cs.borderTopLeftRadius) || 0;
      var round = br >= Math.min(r.width, r.height) * 0.35 || /50%/.test(cs.borderTopLeftRadius);
      var isWa = el.tagName === 'A' && /wa\.me|whatsapp/i.test(el.getAttribute('href') || '');
      var hasWa = !!(el.querySelector && el.querySelector('a[href*="wa.me"],a[href*="whatsapp"]')) && r.width <= 130;
      if (isWa || hasWa || (CFG.hideRoundFloaters && smallish && round)) {
        el.style.setProperty('display', 'none', 'important');
        el.setAttribute('data-hbx-hidden', '1');
        console.log(LOG, 'hid floating element:', el.tagName + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''));
      }
    }
  }

  var sweepTimer = null;
  function scheduleSweep() {
    if (sweepTimer) return;
    sweepTimer = setTimeout(function () { sweepTimer = null; sweepFloaters(); }, 250);
  }

  // ---------- 2) واجهة البوت داخل Shadow DOM (معزولة عن CSS القالب) ----------
  var CSS = [
    ':host{all:initial}',
    '*{box-sizing:border-box;font-family:"Segoe UI",Tahoma,"Noto Naskh Arabic",Arial,sans-serif}',
    '.root{--ac:' + CFG.accent + ';--dk:' + CFG.dark + ';position:fixed;right:' + CFG.right + 'px;bottom:calc(' + CFG.bottom + 'px + env(safe-area-inset-bottom,0px));left:auto;z-index:2147483000;direction:rtl;display:flex;flex-direction:column;align-items:flex-end;gap:10px}',
    // الشخصية: بدون دائرة أو إطار أو خلفية
    '.launcher{all:unset;display:block;cursor:pointer;background:none!important;border:0!important;box-shadow:none!important;padding:0;margin:0;line-height:0;position:relative;-webkit-tap-highlight-color:transparent}',
    '.launcher img{display:block;width:' + CFG.avatarWidth + 'px;height:auto;background:none;border:0;border-radius:0;filter:drop-shadow(0 6px 10px rgba(0,0,0,.35));transition:transform .2s ease;transform-origin:bottom center;user-select:none;-webkit-user-drag:none}',
    '.launcher:hover img{transform:scale(1.05)}',
    '.launcher:focus-visible{outline:3px solid var(--ac);outline-offset:4px;border-radius:8px}',
    '.fallback{all:unset;cursor:pointer;background:var(--ac);color:#1b1b1b;font-weight:700;font-size:14px;padding:10px 16px;border-radius:6px;box-shadow:0 4px 12px rgba(0,0,0,.3)}',
    '.teaser{background:#fff;color:#1b1b1b;font-size:14px;padding:9px 14px;border-radius:10px 10px 2px 10px;box-shadow:0 4px 16px rgba(0,0,0,.22);max-width:220px;cursor:pointer;animation:pop .35s ease}',
    '.panel{width:min(370px,calc(100vw - 24px));height:min(520px,calc(100vh - 160px));background:#fff;border-radius:12px;box-shadow:0 14px 40px rgba(0,0,0,.35);display:none;flex-direction:column;overflow:hidden;animation:pop .25s ease}',
    '.panel.open{display:flex}',
    '.head{background:var(--dk);color:#fff;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid var(--ac)}',
    '.head b{font-size:15px}',
    '.head small{display:block;color:#d8d8d8;font-size:12px;margin-top:2px}',
    '.x{all:unset;cursor:pointer;color:#fff;font-size:22px;line-height:1;padding:2px 8px}',
    '.msgs{flex:1;overflow-y:auto;padding:14px;background:#f6f4ee;display:flex;flex-direction:column;gap:8px}',
    '.m{max-width:85%;padding:9px 12px;border-radius:10px;font-size:14px;line-height:1.7;white-space:pre-wrap;word-wrap:break-word}',
    '.bot{background:#fff;color:#1b1b1b;align-self:flex-start;border:1px solid #e6e1d2}',
    '.usr{background:var(--ac);color:#1b1b1b;align-self:flex-end}',
    '.err{background:#fdecea;color:#8a1f11;align-self:flex-start;border:1px solid #f3c2bc}',
    '.typing{opacity:.7}',
    '.form{display:flex;gap:8px;padding:10px;background:#fff;border-top:1px solid #e6e1d2}',
    '.inp{flex:1;border:1px solid #d6d0bd;border-radius:8px;padding:10px 12px;font-size:14px;direction:rtl;outline:none;background:#fff;color:#1b1b1b}',
    '.inp:focus{border-color:var(--ac)}',
    '.send{all:unset;cursor:pointer;background:var(--dk);color:#fff;padding:0 16px;border-radius:8px;font-size:14px;display:flex;align-items:center}',
    '.send[disabled]{opacity:.5;cursor:default}',
    '.wafoot{padding:6px 10px 9px;background:#fff;text-align:center}',
    '.wafoot a{color:#1b1b1b;font-size:12px;text-decoration:none;opacity:.8}',
    '.wafoot a:hover{opacity:1;text-decoration:underline}',
    '@keyframes pop{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
    '@media(max-width:600px){.launcher img{width:' + CFG.avatarWidthMobile + 'px}}',
    '@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}'
  ].join('\n');

  var history = [];
  var busy = false;

  function build() {
    host = document.createElement('div');
    host.id = 'hodhod-smart-bot';
    host.setAttribute('data-no-optimize', '1');
    host.style.cssText = 'all:initial;position:fixed;right:0;bottom:0;z-index:2147483000;';
    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    var name = esc(CFG.botName);

    root.innerHTML =
      '<style>' + CSS + '</style>' +
      '<div class="root">' +
        '<div class="panel" role="dialog" aria-label="' + name + '">' +
          '<div class="head"><div><b>' + name + '</b><small>' + esc(CFG.subtitle) + '</small></div>' +
          '<button class="x" aria-label="إغلاق" type="button">&times;</button></div>' +
          '<div class="msgs" aria-live="polite"></div>' +
          '<div class="form"><input class="inp" type="text" placeholder="' + esc(CFG.placeholder) + '" autocomplete="off">' +
          '<button class="send" type="button">' + esc(CFG.sendLabel) + '</button></div>' +
          (CFG.showWhatsapp && waLink() ? '<div class="wafoot"><a href="' + esc(waLink()) + '" target="_blank" rel="noopener noreferrer">' + esc(CFG.whatsappLabel) + '</a></div>' : '') +
        '</div>' +
        '<div class="teaser" style="display:none"></div>' +
        '<button class="launcher" type="button" aria-label="فتح المحادثة مع ' + name + '"></button>' +
      '</div>';

    var $ = function (s) { return root.querySelector(s); };
    var panel = $('.panel'), msgs = $('.msgs'), inp = $('.inp'), send = $('.send');
    var launcher = $('.launcher'), teaser = $('.teaser');

    // الصورة: الرابط المحدد ثم jsDelivr ثم GitHub Raw (بدون تكرار)
    var img = new Image();
    img.alt = CFG.botName;
    img.draggable = false;
    img.decoding = 'async';
    img.onload = function () { console.log(LOG, 'avatar OK', img.naturalWidth + 'x' + img.naturalHeight, img.src); };
    var avatarTries = [];
    [CFG.avatarUrl, CDN_BASE + AVATAR_FILE, RAW_BASE + AVATAR_FILE].forEach(function (u) {
      if (u && avatarTries.indexOf(u) === -1) avatarTries.push(u);
    });
    var tryIdx = 0;
    img.onerror = function () {
      console.error(LOG, 'avatar FAILED to load:', avatarTries[tryIdx]);
      tryIdx++;
      if (tryIdx < avatarTries.length) { img.src = avatarTries[tryIdx]; return; }
      console.error(LOG, 'all avatar URLs failed - check that bot-avatar.png exists on branch main of hodhod-smart-bot');
      launcher.innerHTML = '';
      var fb = document.createElement('span');
      fb.className = 'fallback';
      fb.textContent = 'اسأل هدهد';
      launcher.appendChild(fb);
    };
    img.src = avatarTries[0];
    launcher.appendChild(img);

    function add(text, cls) {
      var d = document.createElement('div');
      d.className = 'm ' + cls;
      d.textContent = text;
      msgs.appendChild(d);
      msgs.scrollTop = msgs.scrollHeight;
      return d;
    }

    function open() {
      panel.classList.add('open');
      teaser.style.display = 'none';
      if (!msgs.children.length) add(CFG.welcome, 'bot');
      setTimeout(function () { inp.focus(); }, 50);
    }
    function close() { panel.classList.remove('open'); }

    launcher.addEventListener('click', function () { panel.classList.contains('open') ? close() : open(); });
    $('.x').addEventListener('click', close);
    teaser.addEventListener('click', open);
    root.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

    setTimeout(function () {
      if (!panel.classList.contains('open') && CFG.teaser) {
        teaser.textContent = CFG.teaser;
        teaser.style.display = 'block';
        setTimeout(function () { teaser.style.display = 'none'; }, 9000);
      }
    }, 3500);

    function extractReply(d) {
      if (!d) return '';
      if (typeof d === 'string') return d;
      return d.reply || d.answer || d.response || d.text || d.message ||
        (d.choices && d.choices[0] && (d.choices[0].message ? d.choices[0].message.content : d.choices[0].text)) ||
        (d.output && (d.output.text || (d.output.choices && d.output.choices[0] && d.output.choices[0].message && d.output.choices[0].message.content))) || '';
    }

    function ask() {
      var text = inp.value.trim();
      if (!text || busy) return;
      if (!CFG.workerUrl) { add('لم يتم ضبط رابط الخادم (workerUrl).', 'err'); return; }
      inp.value = '';
      add(text, 'usr');
      history.push({ role: 'user', content: text });
      busy = true; send.disabled = true;
      var wait = add('...', 'bot typing');

      var ctrl = window.AbortController ? new AbortController() : null;
      var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, CFG.timeoutMs);

      fetch(CFG.workerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: 'hodhod', message: text, messages: history.slice(-12), page: location.href }),
        signal: ctrl ? ctrl.signal : undefined
      })
        .then(function (r) {
          return r.text().then(function (body) {
            var data; try { data = JSON.parse(body); } catch (e) { data = body; }
            if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (typeof data === 'string' ? data : JSON.stringify(data)).slice(0, 300));
            return data;
          });
        })
        .then(function (data) {
          var reply = String(extractReply(data) || '').trim();
          if (!reply) throw new Error('empty reply: ' + JSON.stringify(data).slice(0, 300));
          wait.remove();
          add(reply, 'bot');
          history.push({ role: 'assistant', content: reply });
        })
        .catch(function (e) {
          console.error(LOG, 'worker request failed:', e);
          wait.remove();
          add('تعذّر الاتصال بالمساعد حالياً.' + (CFG.phone ? ' تواصل معنا مباشرة على ' + CFG.phone + '.' : ' حاول مرة أخرى بعد قليل.'), 'err');
        })
        .then(function () { clearTimeout(t); busy = false; send.disabled = false; inp.focus(); });
    }

    send.addEventListener('click', ask);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); ask(); } });

    document.body.appendChild(host);

    // واجهة للاختبار من Console
    window.HodhodBot = {
      version: VERSION,
      config: CFG,
      open: open,
      close: close,
      sweep: sweepFloaters,
      ping: function (msg) {
        return fetch(CFG.workerUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source: 'hodhod', message: msg || 'مرحبا', messages: [{ role: 'user', content: msg || 'مرحبا' }] })
        }).then(function (r) { return r.text().then(function (b) { console.log(LOG, 'ping status', r.status, b); return b; }); })
          .catch(function (e) { console.error(LOG, 'ping failed', e); });
      }
    };
  }

  function start() {
    if (document.getElementById('hodhod-smart-bot')) return;
    build();
    sweepFloaters();
    // مراقبة أي عنصر عائم يُضاف لاحقاً (تتأخر بعض الإضافات في التحميل)
    try { new MutationObserver(scheduleSweep).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    var n = 0, iv = setInterval(function () { sweepFloaters(); if (++n > 20) clearInterval(iv); }, 1000);
    window.addEventListener('resize', scheduleSweep);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

    
