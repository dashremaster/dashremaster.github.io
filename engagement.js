(() => {
  const byId = id => document.getElementById(id);
  const panel = byId('sharePanel'), url = panel.querySelector('input').value;
  const cn = () => document.documentElement.lang.startsWith('zh');
  const movie = byId('movie');
  const track = (name, data) => window.umami?.track(name, data);
  const open = byId('shareOpen');
  const label = () => open.setAttribute('aria-label', cn() ? '分享 DashRemaster' : 'Share DashRemaster');
  new MutationObserver(label).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  label();
  const wechat = byId('wechatShare'), code = byId('wechatCode');
  wechat.onclick = () => {
    code.hidden = !code.hidden;
    wechat.setAttribute('aria-expanded', String(!code.hidden));
    if (!code.hidden) {
      code.scrollIntoView({block:'nearest'});
      track('wechat_qr_open');
    }
  };
  open.onclick = () => {
    code.hidden = true;
    wechat.setAttribute('aria-expanded','false');
    panel.querySelector('input').hidden = true;
    byId('copyHome').firstElementChild.textContent = cn() ? '复制链接' : 'Copy link';
    panel.showModal();
  };
  function manualCopy() {
    const field = panel.querySelector('input');
    field.hidden = false;
    field.select();
  }
  byId('copyHome').onclick = async () => {
    try {
      await navigator.clipboard.writeText(url);
      byId('copyHome').firstElementChild.textContent = cn() ? '已复制' : 'Copied';
      track('share_copy');
    } catch { manualCopy(); }
  };
  if (/MicroMessenger/i.test(navigator.userAgent)) {
    byId('wechatHint').hidden = false;
    wechat.hidden = true;
  } else if (navigator.share) {
    byId('nativeShare').hidden = false;
    byId('nativeShare').onclick = async () => {
      try {
        await navigator.share({title:'DashRemaster', url});
        panel.close();
        track('share_native');
      } catch (err) { if (err.name !== 'AbortError') manualCopy(); }
    };
  }
  // Limit analytics to this homepage and referring domain, without query strings.
  window.cleanStats = (type, payload) => {
    if (type !== 'event' || navigator.globalPrivacyControl) return null;
    payload.url = '/';
    try { payload.referrer = new URL(payload.referrer).origin; }
    catch { payload.referrer = ''; }
    return payload;
  };
  const linkClick = e => {
    if (e.type === 'auxclick' && e.button !== 1) return;
    const a = e.target.closest('a[href],button');
    if (!a || a.matches(':disabled,[aria-disabled="true"],[href="#"]')) return;
    if (a.closest('.downloads, #results') && (a.href || a.dataset.download)) {
      const i = [...document.querySelectorAll('.downloads > *')].findIndex(b => b.contains(a));
      track('dataset_download', {pack:['scenes','annotations','native'][i] || 'native'});
    } else if (a.hasAttribute('download')) {
      track('media_download', {file:a.pathname.split('/').pop()});
    } else if (a.href && panel.contains(a)) {
      track('share_click', {network:a.hostname.includes('linkedin') ? 'LinkedIn' : 'X'});
    }
  };
  for (const event of ['click','auxclick']) document.addEventListener(event, linkClick, true);

  // Count each visible second once, including muted autoplay, across pauses and loops.
  const seen = new Set();
  let visible = false, last = null, started = false, finished = false;
  const reset = () => { last = null; };
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.5;
    reset();
  }, {threshold:[0,0.5]}).observe(movie);
  for (const event of ['seeking','pause','waiting']) movie.addEventListener(event, reset);
  document.addEventListener('visibilitychange', reset);
  movie.addEventListener('timeupdate', () => {
    if (finished || movie.paused || movie.seeking || document.hidden || !visible ||
        document.querySelector('dialog[open]') || !Number.isFinite(movie.duration)) return reset();
    const now = movie.currentTime, prev = last;
    last = now;
    if (prev === null || now <= prev || now - prev > 1.5) return;
    for (let i = Math.floor(prev*10); i < Math.floor(now*10); i++) seen.add(i);
    if (!started && seen.size >= 30) {
      started = true;
      track('film_play', {muted:movie.muted});
    }
    if (started && seen.size >= movie.duration*9.5 && now >= movie.duration*0.99) {
      finished = true;
      track('film_complete');
    }
  });
})();
