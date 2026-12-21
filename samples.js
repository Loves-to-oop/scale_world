// ---------- recorded sounds: real recordings of the birds and animals, embedded in the page (credits: SND_CREDITS, and on the title card) ----------
// Each kind has one or more clips, cut and levelled from Public Domain, CC0, CC BY and CC BY-SA recordings (sounds/make_clips.py).
const SAMPLES = (() => { const bufs = {}; let loading = null;
  function load(ctx) { if (loading) return loading; loading = Promise.all(Object.entries(SND_SRC).map(([k, list]) => Promise.all(list.map(u => fetch(u).then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).catch(() => null))).then(bs => { bufs[k] = bs.filter(Boolean); }))); return loading; }
  const has = k => bufs[k]?.length > 0;
  // one call: a clip at random, a touch faster or slower each time so that no two sound quite alike
  function play(ctx, k, out, t, vol = 1) { const L = bufs[k]; if (!L?.length) return null; const s = ctx.createBufferSource(); s.buffer = L[(Math.random() * L.length) | 0]; s.playbackRate.value = 0.95 + Math.random() * 0.1;
    const g = ctx.createGain(); g.gain.value = vol; s.connect(g); g.connect(out); s.start(t); return s; }
  // a bed that plays on and on (crickets, frogs, water, the wind in the palms)
  function loop(ctx, k, out) { const L = bufs[k]; if (!L?.length) return null; const s = ctx.createBufferSource(); s.buffer = L[0]; s.loop = true; s.connect(out); s.start(0, Math.random() * s.buffer.duration); return s; }
  return { load, has, play, loop }; })();
