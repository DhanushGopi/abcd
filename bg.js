// Flame ring background and motion
(() => {
  const host = document.querySelector('.bg');
  host.innerHTML = '<div class="bg-stage"><div class="orbit"><img src="ring.webp" alt="" draggable="false"></div></div>';
  const root = document.documentElement;
  try { if (sessionStorage.getItem('vitality-ring')) root.classList.add('resumed'); } catch (e) {}
  const img = host.querySelector('img');
  const ready = () => root.classList.add('ready');
  Promise.race([Promise.all([img.decode().catch(() => {}), document.fonts.ready]), new Promise(r => setTimeout(r, 3500))]).then(ready);
})();

// Vitality — motion & interaction (no dependencies)
(() => {
  const root   = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobileMQ = matchMedia('(max-aspect-ratio:1/1), (max-width:820px), (max-height:500px) and (max-width:940px)');
  const fine   = matchMedia('(hover:hover) and (pointer:fine)').matches;      // a real mouse
  const orbit  = document.querySelector('.orbit');
  const glow   = document.querySelector('.glow');
  let s = 1, mobile = false;

  // ── Geometry ───────────────────────────────────────────────────────────────
  // Desktop / landscape: one ring, the 1920x1080 canvas covers the window.
  // Portrait phones   : the ring is split in two — one turns on the top edge, one on the bottom —
  //                     so flames only frame the top and bottom, leaving the centre for the copy.
  let portrait = false;
  const RING_OVER = 0;                                        // px the ring's outer edge overshoots top/bottom
  const orbitB = { style: {} };   // (single ring now)

  function layout() {
    mobile = mobileMQ.matches;
    portrait = mobile && innerHeight >= innerWidth;
    if (portrait) {
      // one ring, centred and scaled so its outer edge sits just past the top and bottom of the screen;
      // the sides run off-screen, so only the top and bottom arcs are visible
      const depth = Math.max(110, Math.min(230, innerHeight * .2));
      s = (innerHeight / 2 + innerHeight * .15 + RING_OVER) / 1126;
      root.style.setProperty('--depth', depth + 'px');
    } else {
      s = Math.max(innerWidth / 1920, innerHeight / 1080);
      ['--depth', '--d'].forEach(v => root.style.removeProperty(v));
    }
    root.style.setProperty('--s', s);
    document.querySelectorAll('.feature').forEach(f => mobile ? f.setAttribute('tabindex', '0') : f.removeAttribute('tabindex'));
  }
  layout();
  addEventListener('resize', layout);
  addEventListener('orientationchange', () => setTimeout(layout, 250));
  mobileMQ.addEventListener?.('change', layout);

  // ── Pointer (desktop): glow, magnetic buttons, parallax ────────────────────
  let mx = .5, my = .5, gx = innerWidth / 2, gy = innerHeight / 2, tx = gx, ty = gy;
  if (fine) {
    addEventListener('pointermove', e => {
      if (mobile) return;
      mx = e.clientX / innerWidth; my = e.clientY / innerHeight; tx = e.clientX; ty = e.clientY;
      glow.classList.add('on');
      let best = null, bd = 1e9;
      const btns = document.querySelectorAll('.btn');
      for (const b of btns) {
        const r = b.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        const d = Math.hypot(dx / (r.width / 2), dy / (r.height / 2));
        b.style.translate = '';
        if (d < bd) { bd = d; best = { b, dx, dy }; }
      }
      if (best && bd < 1.6) {
        const c = (v, m) => Math.max(-m, Math.min(m, v));
        best.b.style.translate = `${c(best.dx * .08, 8 * s).toFixed(1)}px ${c(best.dy * .2, 6 * s).toFixed(1)}px`;
      }
    }, { passive: true });
    document.addEventListener('pointerleave', () => { mx = my = .5; glow.classList.remove('on'); document.querySelectorAll('.btn').forEach(b => b.style.translate = ''); });
  }

  // ── Ring energy ────────────────────────────────────────────────────────────
  let hot = false, tapTimer, vel = 0;          // vel = extra spin in deg/s (from flicks and taps)
  if (fine) {
    document.addEventListener('pointerover', e => { hot = !mobile && !!e.target.closest('.btn-primary, .btn.solid'); });
  } else {
    addEventListener('pointerdown', () => { hot = true; clearTimeout(tapTimer); tapTimer = setTimeout(() => hot = false, 700); }, { passive: true });
  }

  // Mobile: tapping a feature gives the rings a little kick
  const pick = f => { if (mobile) vel += 220; };
  document.addEventListener('click', e => { const f = e.target.closest('.feature'); if (f) pick(f); });
  document.addEventListener('keydown', e => {
    const f = e.target.closest('.feature');
    if (f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(f); }
  });
  addEventListener('view:change', () => { hot = false; layout(); });
  // the ring carries on from page to page: pick up its angle where the last page left it
  let angle = -62, resumed = false;
  try { const sv = JSON.parse(sessionStorage.getItem('vitality-ring') || 'null'); if (sv && typeof sv.a === 'number') { angle = sv.a; resumed = true; } } catch (e) {}
  const save = () => { try { sessionStorage.setItem('vitality-ring', JSON.stringify({ a: angle })); } catch (e) {} };
  addEventListener('pagehide', save);
  addEventListener('pageshow', e => { if (e.persisted) document.body.classList.remove('leaving'); });

  const onReady = f => { const H = document.documentElement; (function w() { H.classList.contains('ready') ? f() : requestAnimationFrame(w); })(); };

  // scrolling gives the ring a little extra spin
  let lastY = scrollY;
  addEventListener('scroll', () => { const d = Math.abs(scrollY - lastY); lastY = scrollY; vel = Math.min(90, vel + d * .22); }, { passive: true });

  if (reduce) { orbit.style.transform = 'none'; return; }

  // ── Main loop ──────────────────────────────────────────────────────────────
  // Ring turns clockwise: spins in on load, settles to a slow drift (~80 s / turn),
  // speeds up on CTA hover / taps, and (desktop) drifts against the cursor for depth.
  const BASE = 4.5;
  let boost = 0, px = 0, py = 0, t0 = 0, last = 0;
  const loop = function (now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const t = (now - t0) / 1000;
    boost += ((hot ? 11 : 0) - boost) * Math.min(1, dt * 2.2);
    vel *= Math.exp(-dt * 2.1);                                           // tap kick fades out
    angle += (BASE + (resumed ? 0 : 40 * Math.exp(-t / 1.5)) + boost + vel) * dt;
    if (mobile) {                                                         // slow sway, centred on the logo
      px = Math.sin(t * .35) * 8; py = Math.cos(t * .27) * 5;
    } else if (fine) {
      px += ((.5 - mx) * 46 - px) * Math.min(1, dt * 3);
      py += ((.5 - my) * 30 - py) * Math.min(1, dt * 3);
    } else { px = Math.sin(t * .35) * 18; py = Math.cos(t * .27) * 14; }
const tr = a => `translate3d(${px.toFixed(2)}px,${py.toFixed(2)}px,0) rotate(${a.toFixed(3)}deg)`;
    // portrait: top ring turns counter-clockwise and the bottom ring clockwise, so on both edges the
    // visible flames travel left → right. Otherwise a single ring turns clockwise.
    // phase offsets swap which half of the art sits on which edge (top shows what the bottom used to)
    orbit.style.transform = tr(angle);   // bottom ring (clockwise)
    if (fine && !mobile) {
      gx += (tx - gx) * Math.min(1, dt * 5); gy += (ty - gy) * Math.min(1, dt * 5);
      glow.style.transform = `translate3d(${gx.toFixed(1)}px,${gy.toFixed(1)}px,0)`;
    }
    requestAnimationFrame(loop);
  };
  onReady(() => { t0 = performance.now(); last = t0; loop(t0); });
})();
