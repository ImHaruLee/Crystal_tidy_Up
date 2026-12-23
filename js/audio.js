/* js/audio.js: healing ASMR WebAudio synth for 원석가게. No audio files, no network.
   GS.Audio.unlock()            call inside a user gesture (safe to call repeatedly)
   GS.Audio.setOn(bool)         master mute; silent no-op while off (also silences ambience)
   GS.Audio.play(name, opt)     opt: { n, v, pan } (n = pitch step / gem count, v = rustle speed 0..1, pan -1..1)
                                names: pick place pour rustle clear sold full coin buy deny order
                                       orderDone crack geode gold expand shiny ach
   GS.Audio.setAmbience(stage, on)  stage 0..4 generated looping bed, 2 s crossfade
   GS.Audio.setAmbienceOn(bool)     ambience enable switch
   Everything is a no-op when AudioContext is missing or audio is not unlocked. */
(function () {
  'use strict';
  window.GS = window.GS || {};

  var AC = window.AudioContext || window.webkitAudioContext;
  var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  var MAX_VOICES = 24;          // simultaneous play() calls
  var MIN_GAP = 0.025;          // seconds between starts of the same sound name
  var LEVEL = {pour:20.77, place:5.66, pick:3.83, rustle:14.76, clear:4.07, full:3.23, sold:2.58, coin:4.57, buy:9.89, deny:2.33, order:2.86, orderDone:4.01, crack:8.32, geode:6.51, gold:3.92, expand:4.97, shiny:4.46, ach:3.52}; // 소리마다 크기 맞춤(배경 소리보다 원석 소리가 또렷하게)
  var AMB_LEVEL = 0.9;          // ambience bus target (bus gain already low)
  var SCALE = [0, 2, 4, 7, 9];  // major pentatonic, semitones

  var ctx = null, chain = null, on = true;
  var ends = [];                // absolute end times of live voices
  var lastAt = {};              // name -> last start time
  var amb = { stage: -1, wanted: false, enabled: true, cur: null };

  function noop() {}
  function safeDisc(n) { try { n.disconnect(); } catch (e) { /* already gone */ } }
  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }

  // ---------- graph ----------
  // warm, long, darkened impulse for the reverb send
  function impulse(c) {
    var len = Math.max(1, Math.floor(c.sampleRate * 2.4));
    var buf = c.createBuffer(2, len, c.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch), y = 0;
      for (var i = 0; i < len; i++) {
        y += 0.3 * ((Math.random() * 2 - 1) - y);   // one-pole lowpass = darker tail
        var k = 1 - i / len;
        d[i] = y * k * k * 4;
      }
    }
    return buf;
  }

  function makeNoise(c) {
    var len = Math.max(1, Math.floor(c.sampleRate));
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // sounds -> master 0.5 -> high-shelf cut above 9 kHz -> compressor -> trim -> destination
  // reverb send -> convolver -> wet -> shelf ; ambience bus -> shelf
  function Chain(c, dest) {
    this.c = c;
    var trim = c.createGain();
    trim.gain.value = 0.8;
    trim.connect(dest);

    var comp = c.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 6;
    comp.ratio.value = 6;
    comp.attack.value = 0.003;
    comp.release.value = 0.25;
    comp.connect(trim);

    var shelf = c.createBiquadFilter();
    shelf.type = 'highshelf';
    shelf.frequency.value = 9000;
    shelf.gain.value = -9;
    shelf.connect(comp);

    this.master = c.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(shelf);

    this.ambBus = c.createGain();
    this.ambBus.gain.value = 0.0562;
    this.ambBus.connect(shelf);

    var conv = c.createConvolver();
    conv.buffer = impulse(c);
    var wet = c.createGain();
    wet.gain.value = 0.9;
    this.send = c.createGain();
    this.send.gain.value = 0.4;
    this.send.connect(conv);
    conv.connect(wet);
    wet.connect(shelf);

    this.noise = makeNoise(c);
    this.beds = [];
  }

  // one sound event: its output bus, noise buffer and pan offset
  function Voice(c, ch, opt, name) {
    this.c = c;
    this.noise = ch.noise;
    this.canPan = !!c.createStereoPanner;
    this.pan = clamp(+((opt && opt.pan) || 0) || 0, -1, 1);
    this.out = c.createGain();
    this.out.gain.value = LEVEL[name] || 1;
    this.out.connect(ch.master);
    this.out.connect(ch.send);
    this.n = 0; // live sources; bus is disconnected when this drops to 0
  }

  // disconnect a source's nodes once the source has ended
  function hold(v, src, nodes) {
    v.n++;
    src.onended = function () {
      for (var i = 0; i < nodes.length; i++) safeDisc(nodes[i]);
      if (--v.n === 0) safeDisc(v.out);
    };
  }

  // panner for a sound; pushes it to own so the source that ends it disconnects it
  function dst(v, x, own) {
    if (!v.canPan) return v.out;
    var p = v.c.createStereoPanner();
    p.pan.value = clamp(x + v.pan, -1, 1);
    p.connect(v.out);
    own.push(p);
    return p;
  }

  // ---------- pitch ----------
  // nth pentatonic step from base, wrapping every `wrap` steps (wrap 10 = two octaves)
  function pent(n, base, wrap) {
    n = Math.floor(+n || 0);
    n = ((n % wrap) + wrap) % wrap;
    var st = SCALE[n % 5] + 12 * ((n / 5) | 0);
    return base * Math.pow(2, st / 12);
  }

  // ---------- primitives ----------
  // sine with soft attack and exponential decay (damped resonant mode)
  function tone(v, t, f, x, amp, dur, atk) {
    if (!(f > 20 && f < 12000) || !(amp > 0)) return;
    var c = v.c, o = c.createOscillator(), g = c.createGain(), own = [];
    var d = dst(v, x, own);
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(d);
    o.start(t);
    o.stop(t + dur + 0.03);
    hold(v, o, [o, g].concat(own));
  }

  // short filtered-noise grain: stone touch / paper / sand
  function grain(v, t, x, amp, f0, q, dur, d, extra) {
    if (!(amp > 0) || !(dur > 0)) return;
    var c = v.c, s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), own = [];
    if (!d) d = dst(v, x, own);
    s.buffer = v.noise;
    bp.type = 'bandpass';
    bp.frequency.value = f0;
    bp.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + Math.min(0.003, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bp);
    bp.connect(g);
    g.connect(d);
    s.start(t, Math.random() * 0.9, dur + 0.01);
    s.stop(t + dur + 0.01);
    hold(v, s, [s, bp, g].concat(own, extra || []));
  }

  // one stone touching: grain click + two damped modes in the 1.8-6 kHz band
  function stone(v, t, x, amp, f, dur) {
    grain(v, t, x, amp, 2600 + Math.random() * 2400, 3, 0.012);
    tone(v, t, f, x, amp * 0.6, dur, 0.003);
    tone(v, t, f * 2.76, x, amp * 0.15, dur * 0.4, 0.003);
  }

  // soft wooden body: low damped sine plus a dull grain
  function wood(v, t, x, amp, f, dur) {
    tone(v, t, f, x, amp, dur, 0.004);
    grain(v, t, x, amp * 0.8, 400, 1.5, 0.05);
  }

  // glass chime: fundamental, inharmonic partial, faint high partial
  function glass(v, t, f, x, amp, dur) {
    tone(v, t, f, x, amp, dur, 0.002);
    tone(v, t, f * 2.76, x, amp * 0.3, dur * 0.45, 0.002);
    tone(v, t, f * 5.4, x, amp * 0.06, dur * 0.25, 0.002);
  }

  // kalimba: plucked tone with a short overtone and a thumb tick
  function kalimba(v, t, f, x, amp) {
    tone(v, t, f, x, amp, 1.3, 0.002);
    tone(v, t, f * 4.0, x, amp * 0.12, 0.3, 0.002);
    grain(v, t, x, amp * 0.25, 3000, 4, 0.01);
  }

  // singing bowl: slightly beating pair plus a faint inharmonic partial
  function bowl(v, t, f, x, amp, dur) {
    tone(v, t, f, x, amp, dur, 0.35);
    tone(v, t, f * 1.003, x, amp * 0.8, dur, 0.35);
    tone(v, t, f * 2.71, x, amp * 0.15, dur * 0.6, 0.3);
  }

  // soft stone/wood thud with a falling body
  function thud(v, t, x, amp) {
    var c = v.c, o = c.createOscillator(), g = c.createGain(), own = [];
    var d = dst(v, x, own);
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.2);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g);
    g.connect(d);
    o.start(t);
    o.stop(t + 0.34);
    hold(v, o, [o, g].concat(own));
    grain(v, t, x, amp * 0.5, 700, 0.9, 0.06);
  }

  // slow breath: lowpassed noise swelling in and out
  function breath(v, t, dur) {
    var c = v.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), own = [];
    var d = dst(v, 0, own);
    s.buffer = v.noise;
    s.loop = true;
    f.type = 'lowpass';
    f.frequency.value = 1200;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(d);
    s.start(t, Math.random() * 0.8);
    s.stop(t + dur + 0.05);
    hold(v, s, [s, f, g].concat(own));
  }

  // ---------- sounds: each returns its absolute end time ----------
  var SOUNDS = {
    // soft palm 달그락: two or three stones touching, pentatonic hint
    pick: function (v, t, o) {
      var f = pent(o.n, 1800, 10), k = 2 + ((Math.random() * 2) | 0), i;
      for (i = 0; i < k; i++) {
        stone(v, t + i * (0.02 + Math.random() * 0.03) + Math.random() * 0.01,
          (Math.random() * 2 - 1) * 0.5, 0.12, f * (1 + (Math.random() * 0.02 - 0.01)), 0.09);
      }
      return t + 0.25;
    },

    // one clean glassy 톡 over a soft wooden body with a warm ring
    place: function (v, t, o) {
      var f = pent(o.n, 1200, 10);
      glass(v, t, f, 0, 0.07, 1.3);
      grain(v, t, 0, 0.05, 3200, 6, 0.008);
      wood(v, t, 0, 0.05, 190, 0.18);
      return t + 1.3;
    },

    // 차르르 cascade: hundreds of tiny panned grains, dense then thinning, on wood
    pour: function (v, t, o) {
      var nn = Math.max(10, Math.min(260, (o.n | 0) || 60));
      var L = 1.4 + 0.8 * ((nn - 10) / 250);
      var G = Math.round(30 + nn * 2.2), i, u, tt, lanes = [], li;
      for (li = 0; li < 7; li++) {
        var lp = v.canPan ? v.c.createStereoPanner() : null;
        if (lp) {
          lp.pan.value = clamp(-0.9 + li * 0.3 + v.pan, -1, 1);
          lp.connect(v.out);
          lanes.push(lp);
        } else {
          lanes.push(v.out);
        }
      }
      wood(v, t, 0, 0.05, 260, 0.08);
      for (i = 0; i < G; i++) {
        u = (i + Math.random()) / G;
        tt = L * 0.86 * Math.pow(u, 1.6);   // dense early, thinning late
        grain(v, t + tt, 0, (0.024 + Math.random() * 0.03) * (1 - 0.4 * u),
          2200 + Math.random() * 3800, 4, 0.004 + Math.random() * 0.008,
          lanes[(Math.random() * lanes.length) | 0]);
      }
      for (i = 0; i < 6; i++) {   // last few individual clicks
        grain(v, t + L * (0.84 + i * 0.027) + Math.random() * 0.01, 0,
          0.05 * (1 - i * 0.1), 2800 + Math.random() * 2000, 6, 0.012, lanes[i % lanes.length]);
      }
      // low soft rumble; it outlasts the grains, so it owns the panner cleanup
      var s = v.c.createBufferSource(), f = v.c.createBiquadFilter(), g = v.c.createGain();
      s.buffer = v.noise;
      s.loop = true;
      f.type = 'lowpass';
      f.frequency.value = 380;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.02, t + L * 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + L + 0.1);
      s.connect(f);
      f.connect(g);
      g.connect(v.out);
      s.start(t, Math.random() * 0.8);
      s.stop(t + L + 0.12);
      hold(v, s, [s, f, g].concat(lanes));
      return t + L + 0.12;
    },

    // very quiet stones rubbing while the hand sweeps the pile; o.v = speed 0..1
    rustle: function (v, t, o) {
      var s = clamp(+o.v || 0.5, 0, 1), count = 2 + Math.floor(s * 4), i;
      for (i = 0; i < count; i++) {
        grain(v, t + Math.random() * 0.1, (Math.random() * 2 - 1) * 0.8,
          (0.008 + 0.012 * s) * (0.6 + 0.4 * Math.random()),
          1500 + Math.random() * 2000, 2, 0.03 + Math.random() * 0.03);
      }
      return t + 0.14;
    },

    // table tidied: long exhale of a singing bowl plus falling glass chimes
    clear: function (v, t) {
      breath(v, t, 3.4);
      bowl(v, t, 220, 0, 0.06, 3.5);
      glass(v, t + 1.1, 2093, -0.3, 0.03, 1.8);
      glass(v, t + 1.7, 1760, 0.2, 0.03, 1.8);
      glass(v, t + 2.4, 1396.9, 0, 0.025, 1.8);
      return t + 3.5;
    },

    // whole shelf leaves: wrapping paper, low wooden box, two warm notes
    sold: function (v, t) {
      var i;
      for (i = 0; i < 16; i++) {
        grain(v, t + Math.random() * 0.5, (Math.random() * 2 - 1) * 0.6,
          0.012 + Math.random() * 0.01, 2000 + Math.random() * 2500, 1.5, 0.03 + Math.random() * 0.03);
      }
      wood(v, t + 0.5, 0, 0.06, 150, 0.25);
      kalimba(v, t + 0.7, 392, 0, 0.05);
      kalimba(v, t + 0.9, 523.25, 0, 0.05);
      return t + 2.2;
    },

    full: function (v, t) {
      var idx = [0, 2, 4, 7, 9, 12], i;
      for (i = 0; i < idx.length; i++) {
        kalimba(v, t + i * 0.14, pent(idx[i], 523.25, 10), (i % 2 ? 0.25 : -0.25), 0.05);
      }
      return t + 0.14 * (idx.length - 1) + 1.3;
    },

    coin: function (v, t) {
      glass(v, t, 1318.5, 0, 0.04, 0.6);
      glass(v, t + 0.18, 1760, 0, 0.035, 0.8);
      return t + 1.0;
    },

    buy: function (v, t) {
      wood(v, t, 0, 0.05, 220, 0.12);
      stone(v, t + 0.05, 0.1, 0.04, 1500, 0.1);
      return t + 0.3;
    },

    deny: function (v, t) {
      wood(v, t, 0, 0.08, 165, 0.1);
      wood(v, t + 0.14, 0, 0.07, 131, 0.12);
      return t + 0.3;
    },

    // door bell: two soft glass strikes
    order: function (v, t) {
      glass(v, t, 1318.5, -0.2, 0.05, 1.8);
      glass(v, t + 0.35, 987.77, 0.2, 0.045, 2.0);
      return t + 2.4;
    },

    orderDone: function (v, t) {
      kalimba(v, t, pent(7, 523.25, 10), 0, 0.05);
      kalimba(v, t + 0.3, pent(12, 523.25, 10), 0, 0.05);
      return t + 1.6;
    },

    crack: function (v, t) {
      thud(v, t, 0, 0.14);
      grain(v, t, 0, 0.05, 900, 1, 0.05);
      return t + 0.35;
    },

    // soft thud, then a descending glass shimmer
    geode: function (v, t) {
      thud(v, t, 0, 0.12);
      var i;
      for (i = 0; i < 6; i++) {
        glass(v, t + 0.15 + i * 0.1, pent(14 - i * 2, 1046.5, 10), (i % 2 ? 0.2 : -0.2),
          0.03 * (1 - i / 8), 1.2);
      }
      return t + 0.15 + 0.5 + 1.2;
    },

    // gentle slow glass phrase, low level
    gold: function (v, t) {
      var idx = [0, 2, 4, 7, 9], i;
      for (i = 0; i < idx.length; i++) {
        glass(v, t + i * 0.2, pent(idx[i], 1046.5, 10), (i % 2 ? 0.2 : -0.2), 0.04, 2.0);
      }
      return t + 0.2 * (idx.length - 1) + 2.0;
    },

    // warm singing-bowl swell with a slow rising kalimba arpeggio
    expand: function (v, t) {
      bowl(v, t, 261.63, 0, 0.05, 2.6);
      var idx = [0, 2, 4, 7, 9, 12], i;
      for (i = 0; i < idx.length; i++) {
        kalimba(v, t + 0.4 + i * 0.2, pent(idx[i], 523.25, 10), (i % 2 ? 0.3 : -0.3), 0.035);
      }
      return t + 2.6;
    },

    shiny: function (v, t) {
      var idx = [7, 9, 12, 14], i;
      for (i = 0; i < idx.length; i++) {
        glass(v, t + i * 0.09, pent(idx[i], 1046.5, 10), (i % 2 ? 0.3 : -0.3), 0.025, 1.4);
      }
      return t + 0.09 * (idx.length - 1) + 1.4;
    },

    ach: function (v, t) {
      var idx = [4, 7, 9], i;
      for (i = 0; i < idx.length; i++) {
        glass(v, t + i * 0.2, pent(idx[i], 1046.5, 10), 0, 0.035, 2.0);
      }
      return t + 2.5;
    }
  };

  // ---------- ambience beds (generated, seamless 10 s loops) ----------
  function clp(x, a) { // circular one-pole lowpass: two passes, keep the second (steady state)
    var N = x.length, y = new Float32Array(N), st = 0, pass, i;
    for (pass = 0; pass < 2; pass++) {
      for (i = 0; i < N; i++) {
        st += a * (x[i] - st);
        if (pass === 1) y[i] = st;
      }
    }
    return y;
  }

  function cricket(f0, ph0) {
    return function (tt) {
      var ph = (tt * 22 + ph0) % 1;
      var e = ph < 0.4 ? Math.sin(Math.PI * ph / 0.4) : 0;
      return Math.sin(2 * Math.PI * f0 * tt) * e * 0.03 * Math.sin(Math.PI * tt / 0.9);
    };
  }

  function drop(f, tau, amp) {
    return function (tt) { return Math.sin(2 * Math.PI * f * tt) * Math.exp(-tt / tau) * amp; };
  }

  function crackle(a) {
    return function (tt) { return (Math.random() * 2 - 1) * Math.exp(-tt / 0.003) * a; };
  }

  function genBed(s, sr) {
    var N = Math.round(sr * 10), out = new Float32Array(N), nz = new Float32Array(N), i, k;
    for (i = 0; i < N; i++) nz[i] = Math.random() * 2 - 1;

    // add an event that starts at `start` seconds and wraps around the loop
    function ev(start, durSec, fn) {
      var len = Math.round(durSec * sr), p = Math.floor(start * sr), j;
      for (j = 0; j < len; j++) out[(p + j) % N] += fn(j / sr);
    }

    var lp, hp;
    if (s === 0) { // evening breeze + distant crickets
      lp = clp(nz, 0.01);
      for (i = 0; i < N; i++) out[i] += lp[i] * 0.5 * (0.6 + 0.4 * Math.sin(2 * Math.PI * i / N));
      for (k = 0; k < 14; k++) ev(Math.random() * 10, 0.9, cricket(4200 + Math.random() * 700, Math.random()));
    } else if (s === 1) { // soft rain on a window
      lp = clp(nz, 0.2);
      for (i = 0; i < N; i++) out[i] += lp[i] * 0.12 + (nz[i] - lp[i]) * 0.03;
      for (k = 0; k < 260; k++) {
        ev(Math.random() * 10, 0.05, drop(1500 + Math.random() * 2500, 0.012, 0.02 * Math.random()));
      }
    } else if (s === 2) { // fireplace crackle + clock tick
      lp = clp(nz, 0.01);
      for (i = 0; i < N; i++) out[i] += lp[i] * 0.25;
      for (k = 0; k < 90; k++) ev(Math.random() * 10, 0.02, crackle(0.05 + Math.random() * 0.12));
      for (k = 0; k < 10; k++) ev(k, 0.012, drop(2100, 0.004, 0.05));
    } else if (s === 3) { // airy hall with a faint slow pad (frequencies integer over 10 s)
      var fq = [220, 277.2, 329.6, 440], j, f, ph, ph2;
      for (j = 0; j < fq.length; j++) {
        f = Math.round(fq[j] * 10) / 10;
        ph = Math.random() * 2 * Math.PI;
        ph2 = Math.random() * 2 * Math.PI;
        for (i = 0; i < N; i++) {
          out[i] += Math.sin(2 * Math.PI * f * i / sr + ph) * 0.02 *
            (0.6 + 0.4 * Math.sin(2 * Math.PI * i / N + ph2));
        }
      }
      lp = clp(nz, 0.004);
      for (i = 0; i < N; i++) out[i] += lp[i] * 0.4;
    } else { // cave water drops with a long wash
      lp = clp(nz, 0.003);
      for (i = 0; i < N; i++) out[i] += lp[i] * 0.08 * (0.5 + 0.5 * Math.sin(2 * Math.PI * i / N));
      for (k = 0; k < 45; k++) ev(Math.random() * 10, 0.6, drop(900 + Math.random() * 700, 0.09, 1));
    }

    var peak = 0;
    for (i = 0; i < N; i++) peak = Math.max(peak, Math.abs(out[i]));
    if (peak > 0) for (i = 0; i < N; i++) out[i] *= 0.4 / peak;
    return out;
  }

  function bedBuffer(ch, s) {
    if (!ch.beds[s]) {
      var c = ch.c, data = genBed(s, c.sampleRate);
      var buf = c.createBuffer(1, data.length, c.sampleRate);
      buf.getChannelData(0).set(data);
      ch.beds[s] = buf;
    }
    return ch.beds[s];
  }

  // ---------- live playback ----------
  function ensure() {
    if (ctx) return true;
    if (!AC) return false;
    ctx = new AC();
    chain = new Chain(ctx, ctx.destination);
    return true;
  }

  function resumeQuiet(c) {
    try {
      var p = c.resume();
      if (p && p.then) p.then(noop, noop);
    } catch (e) { /* ignore */ }
  }

  function fadeOut(cur, now) {
    var g = cur.g;
    try {
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0, now + 2);
      cur.src.stop(now + 2.1);
    } catch (e) { /* ignore */ }
    cur.src.onended = function () { safeDisc(cur.src); safeDisc(g); };
  }

  // bring the ambience bed in line with on / enabled / wanted / stage (2 s crossfade)
  function ambRefresh() {
    if (!ctx || !chain) return;
    try {
      var want = (on && amb.enabled && amb.wanted && amb.stage >= 0 && amb.stage <= 4) ? amb.stage : -1;
      var cur = amb.cur;
      if (cur && cur.stage === want) return;
      var now = ctx.currentTime;
      if (cur) fadeOut(cur, now);
      amb.cur = null;
      if (want < 0) return;
      var g = ctx.createGain(), src = ctx.createBufferSource();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(AMB_LEVEL, now + 2);
      src.buffer = bedBuffer(chain, want);
      src.loop = true;
      src.connect(g);
      g.connect(chain.ambBus);
      src.start(now);
      amb.cur = { stage: want, src: src, g: g };
    } catch (e) { /* ignore */ }
  }

  function play(name, opt) {
    try {
      if (!on || !ensure()) return;
      var fn = SOUNDS[name];
      if (!fn) return;
      if (ctx.state !== 'running') { resumeQuiet(ctx); return; }

      var now = ctx.currentTime;
      if (lastAt[name] !== undefined && now - lastAt[name] < MIN_GAP) return;
      ends = ends.filter(function (e) { return e > now; });
      if (ends.length >= MAX_VOICES) return;
      lastAt[name] = now;

      var v = new Voice(ctx, chain, opt, name);
      var end = fn(v, now + 0.01, opt || {});
      if (v.n === 0) safeDisc(v.out);
      ends.push(end + 0.05);
    } catch (e) { /* audio must never break the game */ }
  }

  window.GS.Audio = {
    unlock: function () {
      try {
        if (!ensure()) return;
        if (ctx.state !== 'running') resumeQuiet(ctx);
        ambRefresh();
      } catch (e) { /* ignore */ }
    },

    setOn: function (b) {
      on = !!b;
      ambRefresh();
    },

    play: play,

    setAmbience: function (stage, b) {
      try {
        amb.stage = (stage | 0);
        amb.wanted = !!b;
        ambRefresh();
      } catch (e) { /* ignore */ }
    },

    setAmbienceOn: function (b) {
      amb.enabled = !!b;
      ambRefresh();
    },

    // offline render for tests. name = sound name | 'amb' (opt.stage) | array of [name, opt, startSec]
    // resolves with an AudioBuffer, or null when unsupported
    _render: function (name, opt, seconds) {
      try {
        if (!OAC) return Promise.resolve(null);
        var c = new OAC(2, Math.ceil(44100 * (seconds || 3)), 44100);
        var ch = new Chain(c, c.destination);
        if (name === 'amb') {
          var g = c.createGain(), src = c.createBufferSource();
          g.gain.value = AMB_LEVEL;
          src.buffer = bedBuffer(ch, (opt && opt.stage) | 0);
          src.loop = true;
          src.connect(g);
          g.connect(ch.ambBus);
          src.start(0);
        } else if (Array.isArray(name)) {
          name.forEach(function (item) {
            var v = new Voice(c, ch, item[1], item[0]);
            SOUNDS[item[0]](v, (item[2] || 0) + 0.01, item[1] || {});
          });
        } else {
          if (!SOUNDS[name]) return Promise.resolve(null);
          var v2 = new Voice(c, ch, opt, name);
          SOUNDS[name](v2, 0.01, opt || {});
        }
        return c.startRendering();
      } catch (e) {
        return Promise.resolve(null);
      }
    }
  };
})();
