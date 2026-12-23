// 3D shop environment (GS.Shop). Everything procedural: merged geometry + canvas textures.
(function () {
  'use strict';
  const GS = (window.GS = window.GS || {});
  const T = window.THREE;
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  const C = (h) => new T.Color(h);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const FONT = "'Noto Serif KR', 'Batang', serif";
  const LABEL_H = 0.42; // label strip under every cubby

  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  // ---------------------------------------------------------------- palettes
  const PAL = [
    { // 0 evening alley
      sky: '#4d8a94', ground: '#3a2016', key: '#ffd09a', keyI: 1.9, hemiI: 0.95,
      lamp: '#ffab55', lampI: 14, wall: '#ffffff', wood: '#a86f3e', wood2: '#7d4e2c', trim: '#c9955a',
      inner: '#4a2f22', counter: '#646c43', felt: '#242d1c', tray: '#a9723f', metal: '#b79560',
      plate: ['#f6e7c6', '#dcc294', '#3a1d14', '#7d4e2c'], glow: '#ffb45c',
    },
    { // 1 small room
      sky: '#f3d9c8', ground: '#4a2a22', key: '#ffe3bd', keyI: 1.7, hemiI: 0.95,
      lamp: '#ffc47a', lampI: 11, wall: '#b06c61', wood: '#b98150', wood2: '#8d5d38', trim: '#d6a671',
      inner: '#4b2a26', counter: '#9a6a45', felt: '#132823', tray: '#c48d58', metal: '#c7a368',
      plate: ['#fff4e4', '#efd9bd', '#3f1c18', '#8d5d38'], glow: '#ffc47a',
    },
    { // 2 gem house
      sky: '#e8b9b4', ground: '#220a10', key: '#ffdcae', keyI: 1.9, hemiI: 0.8,
      lamp: '#ffb866', lampI: 13, wall: '#5a2034', wood: '#4a2a1c', wood2: '#33190f', trim: '#c99a48',
      inner: '#2a1016', counter: '#452416', felt: '#0d2124', tray: '#4c2a1b', metal: '#d3a650',
      plate: ['#f3d68e', '#c69440', '#2e0b12', '#7a5420'], glow: '#ffc060',
    },
    { // 3 department store
      sky: '#eef2ec', ground: '#6a5040', key: '#ffe9c8', keyI: 1.5, hemiI: 0.85,
      lamp: '#ffdfae', lampI: 9, wall: '#b9aa9c', wood: '#ddd0bf', wood2: '#b9a893', trim: '#cfa85a',
      inner: '#0f4f4c', counter: '#a89d95', felt: '#1c1024', tray: '#c8a055', metal: '#d8b05e',
      plate: ['#f6f1e9', '#ddd5ca', '#123c3a', '#b98f3e'], glow: '#ffe2a8',
    },
    { // 4 crystal palace
      sky: '#8ea6ff', ground: '#1a0e3a', key: '#e9e2ff', keyI: 1.55, hemiI: 1.0,
      lamp: '#7fd8ff', lampI: 16, wall: '#1c2a86', wood: '#e7dcc4', wood2: '#bfb19a', trim: '#e0b654',
      inner: '#101642', counter: '#1a2260', felt: '#0b0c20', tray: '#eadfc6', metal: '#e6bd5a',
      plate: ['#1c2870', '#0d1445', '#ffeab0', '#e0b654'], glow: '#a8e4ff',
    },
  ];

  // ---------------------------------------------------------------- canvas textures
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const cvCache = {};
  function cached(name, w, h, fn) {
    if (!cvCache[name]) { const c = canvas(w, h); fn(c.getContext('2d'), w, h, rng(name.length * 7919 + name.charCodeAt(0) * 131)); cvCache[name] = c; }
    return cvCache[name];
  }
  function speckle(g, w, h, r, n, a, s) {
    for (let i = 0; i < n; i++) {
      g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${a * r()})` : `rgba(255,255,255,${a * r()})`;
      const z = 1 + r() * s; g.fillRect(r() * w, r() * h, z, z);
    }
  }
  // draw something wrapped around all 4 edges so the texture tiles
  function wrap(w, h, fn) { for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) fn(ox * w, oy * h); }
  function blotches(g, w, h, r, n, col, rad) {
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = r() * h, R = rad * (0.4 + r());
      wrap(w, h, (ox, oy) => {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, R);
        gr.addColorStop(0, col(r)); gr.addColorStop(1, 'rgba(128,128,128,0)');
        g.fillStyle = gr; g.fillRect(x + ox - R, y + oy - R, R * 2, R * 2);
      });
    }
  }
  const TEX = {
    wood: () => cached('wood', 256, 256, (g, w, h, r) => {
      g.fillStyle = '#e6ddd2'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const y = r() * h, a = 2 + r() * 5, f = 1 + Math.floor(r() * 2), p = r() * 7;
        g.strokeStyle = r() < 0.7 ? `rgba(95,55,28,${0.06 + r() * 0.22})` : `rgba(255,250,240,${0.1 + r() * 0.25})`;
        g.lineWidth = 0.6 + r() * 2.6;
        wrap(w, h, (ox, oy) => {
          g.beginPath();
          for (let x = 0; x <= w; x += 8) { const yy = y + Math.sin((x / w) * Math.PI * 2 * f + p) * a; x ? g.lineTo(x + ox, yy + oy) : g.moveTo(x + ox, yy + oy); }
          g.stroke();
        });
      }
      speckle(g, w, h, r, 1400, 0.12, 1.5);
    }),
    plaster: () => cached('plaster', 512, 512, (g, w, h, r) => {
      g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, w, h);
      blotches(g, w, h, r, 90, (r) => (r() < 0.5 ? 'rgba(90,70,60,0.10)' : 'rgba(255,255,255,0.20)'), 60);
      speckle(g, w, h, r, 5000, 0.10, 2);
    }),
    brick: () => cached('brick', 512, 512, (g, w, h, r) => {
      g.fillStyle = '#634d50'; g.fillRect(0, 0, w, h);
      const bh = h / 10, bw = w / 4;
      const cols = ['#82524a', '#7b4b46', '#89584c', '#744847', '#7f524a', '#784a47'];
      for (let j = 0; j < 10; j++) for (let i = -1; i < 5; i++) {
        const x = i * bw + (j % 2) * bw / 2 + 3, y = j * bh + 3, ci = cols[(((i + 4) % 4) * 3 + j * 5) % cols.length];
        g.fillStyle = ci; g.beginPath(); g.roundRect(x, y, bw - 6, bh - 6, 5); g.fill();
        g.fillStyle = 'rgba(255,205,160,0.17)'; g.fillRect(x + 3, y, bw - 12, 3);
        g.fillStyle = 'rgba(20,5,10,0.30)'; g.fillRect(x + 3, y + bh - 10, bw - 12, 4);
      }
      blotches(g, w, h, r, 40, (r) => (r() < 0.6 ? 'rgba(20,10,20,0.22)' : 'rgba(255,200,160,0.10)'), 50);
      speckle(g, w, h, r, 6000, 0.18, 2);
    }),
    marble: () => cached('marble', 512, 512, (g, w, h, r) => {
      g.fillStyle = '#ece9e6'; g.fillRect(0, 0, w, h);
      blotches(g, w, h, r, 40, (r) => (r() < 0.5 ? 'rgba(130,130,140,0.14)' : 'rgba(255,250,245,0.35)'), 90);
      for (let i = 0; i < 16; i++) {
        let x = r() * w, y = r() * h, a = 0.6 + r() * 0.5; const pts = [[x, y]];
        for (let k = 0; k < 22; k++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * 14; y += Math.sin(a) * 14; pts.push([x, y]); }
        g.strokeStyle = i % 4 ? `rgba(105,100,120,${0.12 + r() * 0.22})` : 'rgba(170,135,80,0.35)'; g.lineWidth = 0.6 + r() * 2;
        wrap(w, h, (ox, oy) => { g.beginPath(); pts.forEach((p, k) => (k ? g.lineTo(p[0] + ox, p[1] + oy) : g.moveTo(p[0] + ox, p[1] + oy))); g.stroke(); });
      }
    }),
    felt: () => cached('felt', 256, 256, (g, w, h, r) => {
      g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, w, h);
      speckle(g, w, h, r, 9000, 0.22, 1.2);
      blotches(g, w, h, r, 25, (r) => (r() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.12)'), 40);
    }),
    env: () => cached('env', 256, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#fff6e6'); gr.addColorStop(0.42, '#a89488'); gr.addColorStop(0.55, '#4a3430'); gr.addColorStop(1, '#1a1014');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const spot = (x, y, R, c) => { const s = g.createRadialGradient(x, y, 0, x, y, R); s.addColorStop(0, c); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(x - R, y - R, R * 2, R * 2); };
      spot(60, 30, 36, '#ffffff'); spot(180, 44, 22, '#ffe0b0'); spot(235, 60, 14, '#bfeaff');
    }),
  };

  // ---------------------------------------------------------------- geometry helpers
  // chamfered box whose normals blend across the bevel (reads as a rounded edge) : 44 triangles
  function bevelBox(w, h, d, b) {
    b = Math.min(b === undefined ? 0.04 : b, w * 0.45, h * 0.45, d * 0.45);
    const P = [], N = [];
    const H = [w / 2, h / 2, d / 2];
    const corner = (s, axis) => {
      const p = [0, 0, 0], n = [0, 0, 0];
      for (let k = 0; k < 3; k++) p[k] = s[k] * (k === axis ? H[k] : H[k] - b);
      n[axis] = s[axis];
      return { p, n };
    };
    const tri = (a, b2, c) => {
      const u = [0, 1, 2].map((k) => b2.p[k] - a.p[k]), v = [0, 1, 2].map((k) => c.p[k] - a.p[k]);
      const nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
      const o = nx * (a.p[0] + b2.p[0] + c.p[0]) + ny * (a.p[1] + b2.p[1] + c.p[1]) + nz * (a.p[2] + b2.p[2] + c.p[2]);
      for (const q of o >= 0 ? [a, b2, c] : [a, c, b2]) { P.push(...q.p); N.push(...q.n); }
    };
    const quad = (a, b2, c, d2) => { tri(a, b2, c); tri(a, c, d2); };
    for (let ax = 0; ax < 3; ax++) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3;
      for (const s of [-1, 1]) {
        const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const c = [0, 0, 0]; c[ax] = s; c[u] = i; c[v] = j; return corner(c, ax); });
        quad(q[0], q[1], q[2], q[3]);
      }
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const a = [0, 0, 0], c = [0, 0, 0]; a[u] = su; a[v] = sv; a[ax] = -1; c[u] = su; c[v] = sv; c[ax] = 1;
        quad(corner(a, u), corner(c, u), corner(c, v), corner(a, v));
      }
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(corner([x, y, z], 0), corner([x, y, z], 1), corner([x, y, z], 2));
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    return g;
  }
  function roundRect(w, h, r, path) {
    const s = path || new T.Shape();
    const x = -w / 2, y = -h / 2; r = Math.min(r, w / 2, h / 2);
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  const lathe = (pts, seg) => new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), seg || 16);
  const sphere = (r, a, b, ...rest) => new T.SphereGeometry(r, a || 12, b || 8, ...rest);
  const cyl = (rt, rb, h, seg, open) => new T.CylinderGeometry(rt, rb, h, seg || 12, 1, !!open);

  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _s = V3(1, 1, 1), _p = V3(0, 0, 0);
  function mat4(x, y, z, rx, ry, rz, sx, sy, sz) {
    _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e);
    return new T.Matrix4().compose(V3(x, y, z), _q, V3(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz));
  }

  // collects geometry into one buffer per (material, castShadow)
  class Builder {
    constructor() { this.b = {}; }
    // o: {m:Matrix4, c:color, ao:(x,y,z,nx,ny,nz)=>mult | [r,g,b], cast, uv:scale, glow, flat}
    add(key, geo, o) {
      o = o || {};
      let g = geo.index ? geo.toNonIndexed() : geo;
      if (o.m) { g = g === geo ? g.clone() : g; g.applyMatrix4(o.m); }
      if (o.flat) { g = g === geo ? g.clone() : g; g.computeVertexNormals(); }
      const id = key + (o.cast ? '|c' : '');
      const B = this.b[id] || (this.b[id] = { key, cast: !!o.cast, p: [], n: [], u: [], c: [], g: [] });
      const P = g.attributes.position.array, N = g.attributes.normal.array;
      const col = o.c && o.c.isColor ? o.c : C(o.c || '#ffffff');
      const s = o.uv || 0.4;
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i], y = P[i + 1], z = P[i + 2], nx = N[i], ny = N[i + 1], nz = N[i + 2];
        B.p.push(x, y, z); B.n.push(nx, ny, nz);
        const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
        if (ay > ax && ay > az) B.u.push(x * s, -z * s); else if (ax > az) B.u.push(z * s, y * s); else B.u.push(x * s, y * s);
        let k = 1, r = col.r, gg = col.g, bb = col.b;
        if (o.ao) { k = o.ao(x, y, z, nx, ny, nz); if (k.isColor) { r = k.r; gg = k.g; bb = k.b; k = 1; } }
        B.c.push(r * k, gg * k, bb * k);
        B.g.push(o.glow || 0);
      }
      if (g !== geo) g.dispose();
    }
    box(key, x, y, z, w, h, d, o) {
      o = Object.assign({}, o);
      const m = mat4(x, y, z, o.rx, o.ry, o.rz);
      o.m = m;
      const g = o.bevel === 0 ? new T.BoxGeometry(w, h, d) : bevelBox(w, h, d, o.bevel);
      this.add(key, g, o);
      g.dispose();
    }
    // subdivided quad in the plane, for baked gradients. axis: 'z' faces +z, 'y' faces +y
    plane(key, x, y, z, w, h, sx, sy, o) {
      const g = new T.PlaneGeometry(w, h, sx, sy);
      o = Object.assign({}, o);
      o.m = mat4(x, y, z, o.rx, o.ry, o.rz);
      this.add(key, g, o); g.dispose();
    }
    meshes(mats, group) {
      for (const id in this.b) {
        const B = this.b[id];
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(B.p, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(B.n, 3));
        g.setAttribute('uv', new T.Float32BufferAttribute(B.u, 2));
        g.setAttribute('color', new T.Float32BufferAttribute(B.c, 3));
        const m = new T.Mesh(g, mats[B.key]);
        m.castShadow = B.cast; m.receiveShadow = B.key !== 'glow' && B.key !== 'paint';
        m.matrixAutoUpdate = false; m.name = 'shop:' + id;
        group.add(m);
      }
    }
  }

  // textures are shared by every build (never disposed), so resizing / moving house uploads nothing twice
  let shared = null;
  function textures() {
    if (shared) return shared;
    const tex = (cv, rep) => { const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; };
    const env = tex(TEX.env()); env.mapping = T.EquirectangularReflectionMapping;
    shared = { env, wood: tex(TEX.wood(), true), felt: tex(TEX.felt(), true), plaster: tex(TEX.plaster(), true), brick: tex(TEX.brick(), true), marble: tex(TEX.marble(), true) };
    return shared;
  }
  function makeMaterials(P) {
    const { env, wood, felt, plaster, brick, marble } = textures();
    const std = (o) => new T.MeshStandardMaterial(Object.assign({ vertexColors: true, metalness: 0 }, o));
    // 반사광: 미리 흐려 둔 밉맵에서 바로 읽는다(three의 PMREM은 준비가 오래 걸린다)
    const shine = (o, k, lod) => { const m = std(o); m.onBeforeCompile = (s) => { s.uniforms.eqMap = { value: env };
      s.fragmentShader = 'uniform sampler2D eqMap;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 rr = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix); vec2 e = vec2(atan(rr.z, rr.x) * .15915494 + .5, asin(clamp(rr.y, -1., 1.)) * .31830989 + .5);
        outgoingLight += (textureLod(eqMap, e, ${lod}).rgb * material.specularColor + textureLod(eqMap, vec2(.5), 9.).rgb * material.diffuseColor) * ${k}; }\n#include <opaque_fragment>`); };
      m.customProgramCacheKey = () => 'shine' + k + lod; return m; };
    return {
      wood: std({ map: wood, roughness: 0.62 }),
      matte: std({ roughness: 0.85 }),
      felt: std({ map: felt, roughness: 1 }),
      plaster: std({ map: plaster, roughness: 0.95 }),
      brick: std({ map: brick, roughness: 0.92 }),
      marble: shine({ map: marble, roughness: 0.28 }, '0.35', '2.5'),
      brass: shine({ roughness: 0.32, metalness: 0.78 }, '1.15', '3.0'),
      rock: std({ roughness: 0.75, flatShading: true }),
      glow: new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color().setScalar(1.35) }), // lamps, bulbs, crystals: bloom picks these up
      paint: new T.MeshBasicMaterial({ vertexColors: true }), // unlit but not emissive
    };
  }

  // ---------------------------------------------------------------- soft point sprites (halos, stars, dust)
  function glowPoints(list, additive) {
    const n = list.length;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), ph = new Float32Array(n), tw = new Float32Array(n);
    list.forEach((d, i) => {
      pos.set([d.x, d.y, d.z], i * 3); const c = C(d.c); col.set([c.r * d.a, c.g * d.a, c.b * d.a], i * 3);
      size[i] = d.s; ph[i] = Math.random() * 6.28; tw[i] = d.tw || 0;
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('col', new T.BufferAttribute(col, 3));
    g.setAttribute('size', new T.BufferAttribute(size, 1));
    g.setAttribute('ph', new T.BufferAttribute(ph, 1));
    g.setAttribute('tw', new T.BufferAttribute(tw, 1));
    const m = new T.ShaderMaterial({
      uniforms: { time: { value: 0 }, scale: { value: 600 } },
      vertexShader: 'attribute vec3 col; attribute float size; attribute float ph; attribute float tw; uniform float time; uniform float scale; varying vec3 vC;' +
        'void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); float k = 1.0 - tw*(0.5+0.5*sin(time*0.8+ph*3.0));' +
        'vC = col*k; gl_PointSize = size*scale*projectionMatrix[1][1]*0.5/-mv.z; gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord-0.5)*2.0; float a = max(0.0,1.0-d); a = a*a; gl_FragColor = vec4(vC*a, 1.0);\n#include <colorspace_fragment>\n}',
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    });
    const p = new T.Points(g, m);
    p.frustumCulled = false;
    const sz = new T.Vector2();
    p.onBeforeRender = (r) => { r.getDrawingBufferSize(sz); m.uniforms.scale.value = sz.y; };
    return p;
  }

  // uv-shaped soft light: kind 0 = round pool, 1 = slanted shaft
  function lightField(quads) {
    const P = [], U = [], Cc = [], K = [];
    for (const q of quads) {
      const c = C(q.c).multiplyScalar(q.a);
      const corner = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
      for (const [u, v] of corner) {
        const p = q.p[v ? (u ? 2 : 3) : (u ? 1 : 0)];
        P.push(p[0], p[1], p[2]); U.push(u, v); Cc.push(c.r, c.g, c.b); K.push(q.k || 0);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    g.setAttribute('col', new T.Float32BufferAttribute(Cc, 3));
    g.setAttribute('kind', new T.Float32BufferAttribute(K, 1));
    const m = new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: 'attribute vec3 col; attribute float kind; varying vec3 vC; varying vec2 vU; varying float vK; void main(){ vC=col; vU=uv; vK=kind; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform float time; varying vec3 vC; varying vec2 vU; varying float vK;' +
        'void main(){ float a; if(vK<0.5){ float d=length(vU-0.5)*2.0; a=max(0.0,1.0-d*d); a*=a; }' +
        'else { float x=vU.x; float edge=smoothstep(0.0,0.5,x)*smoothstep(1.0,0.5,x);' +
        'float rays=0.7+0.3*sin(x*17.0+time*0.21)*sin(x*7.0-time*0.13);' +
        'a=edge*rays*smoothstep(0.0,0.55,vU.y)*(0.35+0.65*vU.y)*(0.88+0.12*sin(time*0.45)); }' +
        'gl_FragColor=vec4(vC*a,1.0);\n#include <colorspace_fragment>\n}',
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    });
    const mesh = new T.Mesh(g, m);
    mesh.frustumCulled = false; mesh.renderOrder = 2;
    return mesh;
  }
  function buildAtmosphere(c) {
    const { L, P, box, stage, group } = c;
    const warm = ['#ffc890', '#ffe0bc', '#ffcf9c', '#fff0d2', '#b9c8ff'][stage];
    const top = L.H + 0.8, z = box.z + 0.9, W = L.W;
    const floorPool = (x, zz, rx, rz, a, col) => ({ c: col, a, p: [[x - rx, c.counterY + 0.03, zz + rz], [x + rx, c.counterY + 0.03, zz + rz], [x + rx, c.counterY + 0.03, zz - rz], [x - rx, c.counterY + 0.03, zz - rz]] });
    const wallPool = (x, y, rx, ry, a, col) => ({ c: col, a, p: [[x - rx, y - ry, L.wallZ + 0.19], [x + rx, y - ry, L.wallZ + 0.19], [x + rx, y + ry, L.wallZ + 0.19], [x - rx, y + ry, L.wallZ + 0.19]] });
    const shaft = (x, wTop, wBot, a, zz) => ({ k: 1, c: warm, a, p: [[x + W * 0.75, 0.2, zz + 0.8], [x + W * 0.75 + wBot, 0.2, zz + 0.8], [x + wTop, top, zz], [x, top, zz]] });
    group.add((S.air = lightField([
      shaft(-W * 1.05, W * 0.32, W * 0.62, 0.058, z),
      shaft(-W * 0.62, W * 0.13, W * 0.28, 0.045, z + 0.2),
      wallPool(-W * 0.55, box.y1 - 0.2, W * 0.75, 3.2, 0.11, P.glow),
      wallPool(W * 0.75, box.y0 + 0.8, W * 0.55, 2.6, 0.06, P.glow),
      floorPool(-L.tray.hw - 0.3, L.tray.z - 1.4, 3.2, 2.6, 0.085, warm),
      floorPool(L.tray.hw + 0.6, L.tray.z + 0.6, 2.6, 2.4, 0.045, warm),
    ])));
  }

  // ---------------------------------------------------------------- state
  const S = {
    group: null, L: null, stage: 0, mats: null, cells: [], rim: null, flash: null, glows: null, dust: null, halo: null,
    crates: [], crateStage: -1, crate: { x: 0, y: 5, z: 1, tilt: 0, vis: false }, sign: null, fontHooked: false, time: 0, swing: [],
  };
  const Shop = (GS.Shop = {
    lightDir: V3(-0.5, 0.74, 0.45).normalize(),
    envColors: { sky: C('#888888'), ground: C('#333333'), key: C('#ffffff') },
  });

  function dispose() {
    const g = S.group;
    if (!g) return;
    if (moles.group && moles.group.parent === g) g.remove(moles.group);
    g.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { const m = o.material; if (m.map && m.userData.ownMap) m.map.dispose(); m.dispose(); }
      if (o.isLight && o.shadow) o.shadow.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    g.removeFromParent();
    S.group = null; S.cells = []; S.crates = []; S.sign = null; S.swing = [];
  }

  // ---------------------------------------------------------------- build
  Shop.build = function (scene, L, stage) {
    stage = clamp(stage | 0, 0, 4);
    dispose();
    const P = PAL[stage];
    const group = (S.group = new T.Group()); group.name = 'shop';
    S.L = L; S.stage = stage;
    const mats = (S.mats = makeMaterials(P));
    const B = new Builder();
    const r = rng(1234 + stage * 77);
    const halos = [];

    // cabinet bounds
    const cells = L.cells || [];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, fz = L.wallZ + 1.2;
    for (const c of cells) {
      x0 = Math.min(x0, c.x - c.w / 2); x1 = Math.max(x1, c.x + c.w / 2);
      y0 = Math.min(y0, c.y - c.h / 2); y1 = Math.max(y1, c.y + c.h / 2);
      fz = c.z;
    }
    if (!cells.length) { x0 = -3; x1 = 3; y0 = 1.5; y1 = 5; }
    // horizontal gap between neighbouring cubbies
    let gapX = 0.24;
    let best = Infinity;
    for (const a of cells) for (const b of cells) {
      if (a === b || Math.abs(a.y - b.y) > 0.1 || b.x <= a.x) continue;
      best = Math.min(best, b.x - b.w / 2 - (a.x + a.w / 2));
    }
    if (best < Infinity) gapX = clamp(best, 0.04, 0.6);
    const side = gapX / 2 + 0.004;
    const box = { x0: x0 - Math.max(side, 0.1), x1: x1 + Math.max(side, 0.1), y0: y0 - LABEL_H, y1: y1 + 0.14, z: fz, wall: L.wallZ };
    const ctx = { B, L, P, r, box, halos, group, stage, cells, gapX, side, mats, W: L.W, H: L.H, counterY: -0.14 };

    buildCubbies(ctx);
    buildTray(ctx);
    [stall, room, store, mall, palace][stage](ctx);
    buildCounterProps(ctx);
    B.meshes(mats, group);
    buildLabels(ctx);
    buildLights(ctx);
    buildAtmosphere(ctx);

    // halos & dust
    if (halos.length) { S.halo = glowPoints(halos); group.add(S.halo); } else S.halo = null;
    const dust = [];
    const dc = ['#ffd6a0', '#ffe6c4', '#ffd9a0', '#fff1d0', '#a8d8ff'][stage];
    for (let i = 0; i < 90; i++) {
      const big = i < 9; // a few soft out-of-focus motes
      dust.push({ x: (r() - 0.5) * L.W * 2.1, y: 0.6 + r() * (L.H - 0.6), z: fz + 0.2 + r() * 4, c: dc, a: big ? 0.07 + r() * 0.05 : 0.14 + r() * 0.26, s: big ? 0.3 + r() * 0.2 : 0.045 + r() * 0.07, tw: 0.75 });
    }
    S.dust = glowPoints(dust); group.add(S.dust);
    S.dust.userData.base = S.dust.geometry.attributes.position.array.slice();

    buildCrate(ctx);
    if (moles.ready) group.add(moles.group); else { initMoles(); group.add(moles.group); }
    scene.add(group);
    hookFonts();
    Shop.setCrate(S.crate.x, S.crate.y, S.crate.z, S.crate.tilt, S.crate.vis);
  };

  // ---------------------------------------------------------------- lights
  function buildLights(c) {
    const { P, group, L } = c;
    Shop.envColors.sky.set(P.sky); Shop.envColors.ground.set(P.ground); Shop.envColors.key.set(P.key);
    group.add(new T.HemisphereLight(P.sky, P.ground, P.hemiI));
    const d = new T.DirectionalLight(P.key, P.keyI);
    const target = V3(0, L.H * 0.35, 0);
    d.position.copy(target).addScaledVector(Shop.lightDir, 26);
    d.target.position.copy(target);
    d.castShadow = true;
    d.shadow.mapSize.set(1024, 1024);
    const ext = Math.max(L.W + 1.5, L.H * 0.75 + 2, 8);
    Object.assign(d.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 4, far: 52 });
    d.shadow.camera.updateProjectionMatrix();
    d.shadow.bias = -0.0006; d.shadow.normalBias = 0.035; d.shadow.radius = 3;
    d.shadow.autoUpdate = false; d.shadow.needsUpdate = true; // environment is static
    group.add(d, d.target);
    const lamps = c.lamps || [[-L.W * 0.8, L.H * 0.7, 0], [L.W * 0.8, L.H * 0.5, 0.5]];
    lamps.slice(0, 2).forEach((p, i) => {
      const l = new T.PointLight(p[3] || P.lamp, P.lampI * (i ? 0.7 : 1), 16, 1.8);
      l.position.set(p[0], p[1], p[2]); l.userData.base = l.intensity; l.userData.lamp = true;
      group.add(l);
    });
  }

  // ---------------------------------------------------------------- cubbies
  function interior(c, cl, col, depth) {
    const { B, L } = c;
    const w = cl.w, h = cl.h, zf = cl.z - 0.015, zb = L.wallZ + 0.17, d = zf - zb;
    const base = C(col);
    const front = zf;
    const key = 'felt';
    // darker toward the back and top, a soft pool of light on the floor
    const ao = (x, y, z) => {
      const dz = clamp((front - z) / d, 0, 1), ty = clamp((y - (cl.y - h / 2)) / h, 0, 1), tx = Math.abs(x - cl.x) / (w / 2);
      return lerp(1.15, 0.55, dz) * lerp(1.12, 0.62, ty * ty) * lerp(1.08, 0.72, tx * tx * tx);
    };
    const o = (extra) => Object.assign({ c: base, ao, uv: 0.8 }, extra);
    B.plane(key, cl.x, cl.y, zb, w, h, 6, 6, o());
    B.plane(key, cl.x, cl.y - h / 2 + 0.004, (zf + zb) / 2, w, d, 6, 4, o({ rx: -Math.PI / 2 }));
    B.plane(key, cl.x, cl.y + h / 2 - 0.004, (zf + zb) / 2, w, d, 4, 3, o({ rx: Math.PI / 2 }));
    B.plane(key, cl.x - w / 2 + 0.004, cl.y, (zf + zb) / 2, d, h, 4, 4, o({ ry: Math.PI / 2 }));
    B.plane(key, cl.x + w / 2 - 0.004, cl.y, (zf + zb) / 2, d, h, 4, 4, o({ ry: -Math.PI / 2 }));
  }

  // top corners rounded (or pointed) with a thin moulding
  function archCorners(c, cl, key, col, rad, pointed) {
    const { B } = c;
    for (const s of [-1, 1]) {
      const sh = new T.Shape();
      const x = cl.x + s * cl.w / 2, y = cl.y + cl.h / 2;
      const rx = Math.min(rad, cl.w * 0.42), ry = Math.min(rad, cl.h * 0.3);
      sh.moveTo(x, y); sh.lineTo(x, y - ry);
      if (pointed) sh.quadraticCurveTo(x - s * rx * 0.2, y - ry * 0.12, x - s * rx * 1.15, y);
      else sh.quadraticCurveTo(x, y, x - s * rx, y);
      sh.lineTo(x, y);
      const g = new T.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false, curveSegments: 6 });
      B.add(key, g, { m: mat4(0, 0, cl.z - 0.09), c: col }); g.dispose();
    }
  }

  function buildCubbies(c) {
    const { B, P, cells, side, L, stage, r, box, gapX } = c;
    const depth = box.z - L.wallZ;
    const zc = L.wallZ + depth / 2;
    for (const cl of cells) {
      interior(c, cl, P.inner, depth);
      const w = cl.w, h = cl.h, x = cl.x, y = cl.y;
      const top = y + h / 2, bot = y - h / 2;
      if (stage === 0) {
        // fruit crate: corner posts + slats, a little crooked
        const t = () => C(P.wood).multiplyScalar(0.82 + r() * 0.34);
        const col = t();
        const sw = Math.max(0.085, side);
        for (const s of [-1, 1]) {
          B.box('wood', x + s * (w / 2 + sw / 2), y, box.z - 0.04, sw, h + 0.06, 0.09, { c: col.clone().multiplyScalar(1.08), cast: true, bevel: 0.025, uv: 0.9 });
          for (let k = 0; k < 2; k++) B.box('wood', x + s * (w / 2 + 0.03), bot + h * (0.27 + k * 0.48), zc - 0.05, 0.06, h * 0.4, depth - 0.12, { c: t(), cast: true, bevel: 0.015 });
        }
        B.box('wood', x, top + 0.055, box.z - 0.03, w + sw * 2 + 0.02, 0.11, 0.1, { c: t(), cast: true, bevel: 0.025, rz: (r() - 0.5) * 0.012, uv: 0.9 });
        B.box('wood', x, top + 0.04, zc - 0.05, w + 0.1, 0.07, depth - 0.1, { c: t().multiplyScalar(0.8), cast: true });
        B.box('wood', x, bot - 0.2, box.z - 0.1, w + sw * 2 + 0.01, 0.38, 0.1, { c: t().multiplyScalar(0.82), cast: true, bevel: 0.03, rz: (r() - 0.5) * 0.01 });
        B.box('wood', x, bot - 0.035, zc, w + 0.08, 0.06, depth, { c: t(), cast: true });
        for (const s of [-1, 1]) B.add('brass', cyl(0.022, 0.022, 0.03, 6), { m: mat4(x + s * (w / 2 + sw / 2), top + 0.055, box.z + 0.03, Math.PI / 2), c: '#6d625c' });
      } else {
        const wc = C(P.wood).multiplyScalar(0.94 + r() * 0.1);
        const key = stage === 3 ? 'marble' : stage === 4 ? 'matte' : 'wood';
        // uprights
        for (const s of [-1, 1]) B.box(key, x + s * (w / 2 + side / 2), y + 0.02, zc - 0.03, side + 0.006, h + 0.12, depth - 0.06, { c: wc, cast: true, bevel: 0.02 });
        // shelf plank + label rail
        B.box(key, x, bot - 0.06, zc, w + side * 2, 0.11, depth, { c: wc.clone().multiplyScalar(1.1), cast: true, bevel: 0.03 });
        B.box(key, x, bot - 0.26, box.z - 0.14, w + side * 2, 0.3, 0.1, { c: C(P.wood2), bevel: 0.02 });
        B.box(key, x, top + 0.07, zc - 0.04, w + side * 2, 0.14, depth - 0.08, { c: wc.clone().multiplyScalar(0.9), cast: true, bevel: 0.025 });
        if (stage === 2) {
          // brass edging round the opening
          for (const s of [-1, 1]) B.box('brass', x + s * (w / 2 + 0.018), y, box.z - 0.015, 0.036, h, 0.04, { c: P.trim, bevel: 0.012 });
          B.box('brass', x, top + 0.018, box.z - 0.015, w + 0.07, 0.036, 0.04, { c: P.trim, bevel: 0.012 });
          for (const s of [-1, 1]) B.add('brass', new T.OctahedronGeometry(0.065), { m: mat4(x + s * (w / 2 + side / 2), top + 0.07, box.z + 0.0, 0, 0, 0, 1, 1, 0.6), c: '#f0c872', flat: true });
        }
        if (stage === 3) {
          archCorners(c, cl, 'marble', '#e9e2d8', 0.55, false);
          const arc = [];
          const rx = Math.min(0.55, w * 0.42), ry = Math.min(0.55, h * 0.3);
          const cu = new T.CurvePath();
          const v = (a, b) => V3(a, b, box.z - 0.01);
          cu.add(new T.LineCurve3(v(x - w / 2, bot), v(x - w / 2, top - ry)));
          cu.add(new T.QuadraticBezierCurve3(v(x - w / 2, top - ry), v(x - w / 2, top), v(x - w / 2 + rx, top)));
          cu.add(new T.LineCurve3(v(x - w / 2 + rx, top), v(x + w / 2 - rx, top)));
          cu.add(new T.QuadraticBezierCurve3(v(x + w / 2 - rx, top), v(x + w / 2, top), v(x + w / 2, top - ry)));
          cu.add(new T.LineCurve3(v(x + w / 2, top - ry), v(x + w / 2, bot)));
          const tube = new T.TubeGeometry(cu, 40, 0.028, 4, false);
          B.add('brass', tube, { c: P.trim }); tube.dispose();
        }
        if (stage === 4) {
          archCorners(c, cl, 'matte', '#efe5cf', 0.7, true);
          for (const s of [-1, 1]) B.box('brass', x + s * (w / 2 + 0.015), y - 0.04, box.z - 0.01, 0.035, h - 0.06, 0.035, { c: P.trim, bevel: 0.012 });
          B.box('brass', x, bot - 0.02, box.z + 0.005, w + side * 2, 0.03, 0.03, { c: P.trim, bevel: 0.01 });
          B.add('glow', new T.OctahedronGeometry(0.085), { m: mat4(x, top + 0.075, box.z + 0.01, 0, 0, 0, 0.8, 1.2, 0.5), c: C('#8fe6ff'), ao: faceShade('#6fd4ff'), flat: true });
        }
      }
    }
    if (!cells.length) return;
    const w = box.x1 - box.x0, mid = (box.x0 + box.x1) / 2;
    // close the holes of short last rows so the cabinet reads as one piece
    const rows = {};
    for (const cl of cells) (rows[cl.y.toFixed(2)] = rows[cl.y.toFixed(2)] || []).push(cl);
    for (const k in rows) {
      const row = rows[k]; const h = row[0].h, y = row[0].y;
      const rx0 = Math.min(...row.map((q) => q.x - q.w / 2)) - side, rx1 = Math.max(...row.map((q) => q.x + q.w / 2)) + side;
      for (const [a, b] of [[box.x0, rx0], [rx1, box.x1]]) {
        if (b - a < 0.18) continue;
        const key = stage === 3 ? 'marble' : stage === 4 ? 'matte' : 'wood';
        B.box(key, (a + b) / 2, y - 0.14, box.z - 0.14, b - a - 0.02, h + 0.56, 0.12, { c: C(P.wood2), cast: true });
        B.box(key, (a + b) / 2, y, box.z - 0.08, (b - a) * 0.72, h * 0.72, 0.06, { c: C(P.wood), bevel: 0.03 });
      }
    }
    // plinth with drawers down to the counter
    const py0 = c.counterY, py1 = box.y0;
    if (py1 - py0 > 0.1) {
      const hh = py1 - py0;
      const key = stage === 3 ? 'marble' : stage === 4 ? 'matte' : 'wood';
      if (stage === 0) {
        // stacked upturned crates
        const n = Math.max(2, Math.round(w / 2.2)), cw = w / n;
        for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) {
          B.box('wood', box.x0 + cw * (i + 0.5), py0 + hh * (0.26 + k * 0.5), box.z - 0.14, cw - 0.07, hh * 0.44, 0.14, { c: C(P.wood2).multiplyScalar(0.8 + r() * 0.45), cast: true, bevel: 0.03 });
        }
        B.box('wood', mid, py0 + hh / 2, L.wallZ + 0.3, w, hh, 0.5, { c: '#3a2418' });
      } else {
        B.box(key, mid, py0 + hh / 2, box.z - 0.2, w, hh, 0.24, { c: C(P.wood2), cast: true });
        const n = Math.max(2, Math.round(w / 2)), cw = w / n;
        for (let i = 0; i < n; i++) {
          if (hh > 0.3) {
            B.box(key, box.x0 + cw * (i + 0.5), py0 + hh / 2, box.z - 0.07, cw - 0.16, hh - 0.14, 0.06, { c: C(P.wood), bevel: 0.025 });
            B.add('brass', sphere(0.06, 8, 6), { m: mat4(box.x0 + cw * (i + 0.5), py0 + hh / 2, box.z), c: P.metal });
          }
        }
      }
    }
    // crown / side posts
    if (stage > 0) {
      const key = stage === 3 ? 'marble' : stage === 4 ? 'matte' : 'wood';
      for (const s of [-1, 1]) {
        const x = (s < 0 ? box.x0 : box.x1) + s * 0.1;
        const hh = box.y1 - c.counterY;
        B.box(key, x, c.counterY + hh / 2, box.z - 0.2, 0.26, hh, 0.34, { c: C(P.wood), cast: true, bevel: 0.05 });
        if (stage >= 2) {
          B.add('brass', sphere(0.17, 10, 8), { m: mat4(x, box.y1 + 0.34, box.z - 0.2), c: P.metal, cast: true });
          B.add('brass', cyl(0.07, 0.14, 0.14, 10), { m: mat4(x, box.y1 + 0.14, box.z - 0.2), c: P.metal });
        }
      }
      B.box(key, mid, box.y1 + 0.08, box.z - 0.22, w + 0.54, 0.2, 0.5, { c: C(P.wood).multiplyScalar(1.05), cast: true, bevel: 0.06 });
      if (stage >= 2) B.box('brass', mid, box.y1 - 0.0, box.z + 0.03, w + 0.4, 0.04, 0.04, { c: P.trim, bevel: 0.012 });
    }
    // soft contact shadow of the cabinet on the counter
    B.plane('matte', mid, c.counterY + 0.012, box.z + 0.28, w, 0.7, 1, 4, {
      rx: -Math.PI / 2, c: '#000000',
      ao: (x, y, z) => { const k = C(P.counter); return k.multiplyScalar(clamp(0.35 + (z - box.z) * 1.1, 0.35, 1)); },
    });
  }

  function faceShade(hex, lo) {
    const base = C(hex), l = V3(-0.55, 0.65, 0.5).normalize(), out = new T.Color();
    return (x, y, z, nx, ny, nz) => out.copy(base).multiplyScalar((lo || 0.45) + 0.75 * Math.max(0, nx * l.x + ny * l.y + nz * l.z));
  }

  // ---------------------------------------------------------------- tray
  function buildTray(c) {
    const { B, L, P, stage } = c;
    const t = L.tray;
    const { x, y, z, hw, hd } = t;
    const rim = t.rim || 0.45;
    // felt floor with baked corner occlusion
    const felt = C(P.felt), out = new T.Color();
    B.plane('felt', x, y - 0.002, z, hw * 2 + 0.1, hd * 2 + 0.1, 28, 20, {
      rx: -Math.PI / 2, uv: 0.55,
      ao: (px, py, pz) => {
        const ex = hw - Math.abs(px - x), ez = hd - Math.abs(pz - z);
        let k = 0.55 + 0.45 * Math.min(1, Math.max(0, ex) / 0.8);
        k *= 0.55 + 0.45 * Math.min(1, Math.max(0, ez) / 0.8);
        const lx = (px - x) / hw, lz = (pz - z) / hd;
        k *= 1.14 - 0.14 * (lx + lz + (lx * lx + lz * lz) * 0.6);
        return out.copy(felt).multiplyScalar(k);
      },
    });
    const rw = stage === 0 ? 0.3 : 0.38;
    const frame = (inner, width, y0, height, key, col, rad, bev) => {
      const s = roundRect((hw + inner + width - bev) * 2, (hd + inner + width - bev) * 2, rad + width);
      s.holes.push(roundRect((hw + inner + bev) * 2, (hd + inner + bev) * 2, rad, new T.Path()));
      const g = new T.ExtrudeGeometry(s, { depth: height - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 6 });
      B.add(key, g, { m: mat4(x, y0 + bev, z, -Math.PI / 2), c: col, cast: true, uv: 0.6 });
      g.dispose();
    };
    const base = c.counterY;
    const rimKey = stage === 3 ? 'brass' : stage === 4 ? 'matte' : 'wood';
    frame(0, rw, base, rim + (y - base), rimKey, stage === 3 ? '#c49a50' : P.tray, 0.18, 0.07);
    const top = y + rim;
    // velvet lip on the inside, metal trim
    if (stage >= 2) frame(rw * 0.3, rw * 0.22, top - 0.03, 0.07, stage === 3 ? 'marble' : 'brass', stage === 3 ? '#efeae4' : P.metal, 0.2, 0.022);
    else if (stage === 1) frame(rw * 0.36, rw * 0.16, top - 0.02, 0.045, 'wood', '#f0c48a', 0.2, 0.015);
    // corner brackets
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cx = x + sx * (hw + rw * 0.5 - 0.02), cz = z + sz * (hd + rw * 0.5 - 0.02);
      if (stage === 0) {
        B.add('brass', cyl(0.06, 0.06, 0.05, 8), { m: mat4(cx, top, cz), c: '#8a7a70' });
      } else {
        B.box('brass', cx - sx * 0.14, top + 0.012, cz, 0.62, 0.05, rw * 0.86, { c: P.metal, bevel: 0.02 });
        B.box('brass', cx, top + 0.014, cz - sz * 0.3, rw * 0.86, 0.05, 0.4, { c: P.metal, bevel: 0.02 });
        B.add(stage === 4 ? 'glow' : 'brass', new T.OctahedronGeometry(0.11), { m: mat4(cx, top + 0.07, cz, 0, Math.PI / 4, 0, 1, 0.6, 1), c: stage === 4 ? '#9fe8ff' : '#ffe2a0', flat: true, ao: stage === 4 ? faceShade('#7fd8ff') : undefined });
      }
    }
  }

  // ---------------------------------------------------------------- shared set pieces
  function counterTop(c, key, col, ao) {
    const { B, L } = c;
    const w = L.W * 2 + 14, z0 = L.wallZ, z1 = 14;
    const base = C(col), out = new T.Color();
    const t = L.tray;
    B.plane(key, 0, c.counterY, (z0 + z1) / 2, w, z1 - z0, 60, 40, {
      rx: -Math.PI / 2, uv: 0.22,
      ao: (x, y, z) => {
        // occlusion around tray and along the wall, vignette outward
        const dx = Math.max(0, Math.abs(x - t.x) - t.hw - 0.35), dz = Math.max(0, Math.abs(z - t.z) - t.hd - 0.35);
        const d = Math.hypot(dx - 0.05, dz);
        let k = 0.45 + 0.55 * Math.min(1, d / 0.9);
        k *= clamp(1.12 - Math.max(0, Math.abs(x) - L.W * 0.6) * 0.07, 0.55, 1.12);
        k *= 0.6 + 0.4 * clamp((z - z0) / 1.6, 0, 1);
        if (ao) out.copy(ao(x, z) || base); else out.copy(base);
        return out.multiplyScalar(k);
      },
    });
  }
  // wall plane with a soft shadow around the cabinet
  function wallPlane(c, key, col, uv, tint) {
    const { B, L, box } = c;
    const w = L.W * 2 + 18, y0 = -1, y1 = L.H + 9;
    const base = C(col), out = new T.Color(), haze = C(c.P.ground).lerp(C(c.P.sky), 0.28);
    B.plane(key, 0, (y0 + y1) / 2, L.wallZ, w, y1 - y0, 56, 34, {
      uv,
      ao: (x, y) => {
        const dx = Math.max(0, box.x0 - x, x - box.x1), dy = Math.max(0, y - box.y1 - 0.2);
        let k = 0.5 + 0.5 * Math.min(1, Math.hypot(Math.max(0, dx - (x > 0 ? 0.15 : 0)), dy) / 1.4);
        k *= clamp(1.08 - Math.max(0, y - L.H * 0.8) * 0.07, 0.45, 1.08);
        k *= clamp(1.05 - Math.max(0, Math.abs(x) - L.W * 0.8) * 0.06, 0.55, 1.05);
        out.copy(base); if (tint) tint(out, x, y);
        out.lerp(haze, 0.22 * clamp((y - box.y0) / 6, 0, 1));
        return out.multiplyScalar(k);
      },
    });
  }
  const margin = (c, s) => c.W - (s > 0 ? c.box.x1 : -c.box.x0); // free wall beside the cabinet

  // hanging wall lantern / lamp with halo
  function lantern(c, x, y, z, glass, frameCol) {
    const { B, halos } = c;
    B.add('brass', cyl(0.025, 0.025, 0.5, 6), { m: mat4(x, y + 0.45, z - 0.2, Math.PI / 2), c: frameCol });
    B.add('brass', lathe([[0.02, 0.36], [0.1, 0.34], [0.27, 0.22], [0.28, 0.19], [0.02, 0.19]], 8), { m: mat4(x, y, z), c: frameCol, cast: true, flat: true });
    B.add('glow', cyl(0.17, 0.13, 0.36, 8), { m: mat4(x, y, z), ao: faceShade(glass, 0.85), flat: true });
    B.add('brass', lathe([[0.02, -0.26], [0.13, -0.19], [0.16, -0.18], [0.02, -0.18]], 8), { m: mat4(x, y, z), c: frameCol, flat: true });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; B.add('brass', cyl(0.013, 0.013, 0.4, 4), { m: mat4(x + Math.cos(a) * 0.17, y, z + Math.sin(a) * 0.17), c: frameCol }); }
    halos.push({ x, y, z: z + 0.25, c: glass, a: 0.45, s: 2.2, tw: 0.08 });
  }
  function plant(c, x, y, z, s, potCol, leafCol, r) {
    const { B } = c;
    B.add('matte', lathe([[0.001, 0], [0.26, 0], [0.36, 0.46], [0.42, 0.48], [0.42, 0.56], [0.33, 0.56], [0.001, 0.5]], 14), { m: mat4(x, y, z, 0, 0, 0, s, s, s), c: potCol, cast: true });
    const leaf = sphere(1, 7, 5);
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4, e = 0.25 + r() * 1.15, l = (0.35 + r() * 0.45) * s;
      const dir = V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
      const m = new T.Matrix4().compose(V3(x, y + 0.55 * s, z).addScaledVector(dir, l * 0.9), new T.Quaternion().setFromUnitVectors(V3(1, 0, 0), dir), V3(l * 0.55, 0.035 * s, l * 0.27));
      B.add('matte', leaf, { m, c: C(leafCol).multiplyScalar(0.7 + r() * 0.65), cast: true });
    }
    leaf.dispose();
  }
  function catenary(c, a, b, sag, n, cord, bulbCols, z) {
    const { B, halos } = c;
    const pts = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(V3(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), z)); }
    const tube = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.018, 3, false);
    B.add('matte', tube, { c: cord }); tube.dispose();
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t) - sag * 4 * t * (1 - t) - 0.14;
      const col = bulbCols[i % bulbCols.length];
      B.add('glow', sphere(0.075, 8, 6), { m: mat4(x, y, z, 0, 0, 0, 1, 1.25, 1), c: col });
      B.add('matte', cyl(0.045, 0.045, 0.08, 6), { m: mat4(x, y + 0.12, z), c: cord });
      halos.push({ x, y, z: z + 0.12, c: col, a: 0.55, s: 0.85, tw: 0.15 });
    }
  }

  // ---------------------------------------------------------------- stage 0 : alley stall
  function stall(c) {
    const { B, L, P, box, r } = c;
    wallPlane(c, 'brick', P.wall, 0.27, (o, x, y) => {
      const k = clamp((y - box.y1 + 1) / 4, 0, 1); // cool dusk higher up
      o.r *= 1 - 0.45 * k; o.g *= 1 - 0.18 * k; o.b *= 1 + 0.05 * k;
    });
    // folding table: cloth over the counter
    counterTop(c, 'felt', P.counter, (x, z) => {
      const a = Math.floor(x / 0.62 + 100) % 2, b = Math.floor(z / 0.62 + 100) % 2;
      return a + b ? C(P.counter).lerp(C('#e6d3ac'), (a + b) * 0.13) : null;
    });
    // striped awning above the cubbies, scalloped valance
    const ay = box.y1 + 0.85;
    const aw = Math.max(box.x1 - box.x0 + 1.4, L.W * 2 + 1.2);
    const n = Math.max(7, Math.round(aw / 0.75)), sw = aw / n;
    for (let i = 0; i < n; i++) {
      const x = -aw / 2 + sw * (i + 0.5);
      const col = i % 2 ? '#f3dfb5' : '#90974d';
      B.box('matte', x, ay + 0.5, L.wallZ + 0.52, sw + 0.004, 0.08, 1.35, { c: col, rx: 0.62, cast: true, bevel: 0.01 });
      const s = new T.Shape();
      s.moveTo(-sw / 2, 0.22); s.lineTo(sw / 2, 0.22); s.lineTo(sw / 2, 0);
      s.absarc(0, 0, sw / 2, 0, Math.PI, true); s.lineTo(-sw / 2, 0.22);
      const g = new T.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false, curveSegments: 8 });
      B.add('matte', g, { m: mat4(x, ay + 0.04, L.wallZ + 1.06, 0, 0, 0, 1, 0.8, 1), c: col, cast: true }); g.dispose();
    }
    B.add('wood', cyl(0.06, 0.06, aw + 0.3, 8), { m: mat4(0, ay + 0.24, L.wallZ + 1.09, 0, 0, Math.PI / 2), c: '#5a3822' });
    // string bulbs
    const by = box.y1 + 0.82;
    const cols = ['#ffd27a', '#ffb35c', '#ffe3a8'];
    const half = Math.min(L.W, Math.max(box.x1, 3) + 1.6);
    catenary(c, [-half, by], [0, by - 0.04], 0.28, 5, '#1d1718', cols, box.z + 0.1);
    catenary(c, [0, by - 0.04], [half, by - 0.1], 0.28, 5, '#1d1718', cols, box.z + 0.1);
    // side lanterns & posts
    const ly = Math.min(box.y1 - 0.7, L.H * 0.66);
    for (const s of [-1, 1]) {
      if (margin(c, s) < 0.55) continue;
      const x = (s < 0 ? box.x0 : box.x1) + s * Math.min(margin(c, s) * 0.55, 1.3);
      lantern(c, x, ly, L.wallZ + 0.55, '#ffbc66', '#3a2a24');
      if (margin(c, s) > 2.2) {
        // chalk board on one side, stacked crates on the other
        const bx = (s < 0 ? box.x0 : box.x1) + s * (margin(c, s) * 0.55);
        if (s > 0) {
          for (let k = 0; k < 3; k++) {
            const y = c.counterY + 0.4 + k * 0.78, ox = k === 2 ? 0.25 : r() * 0.1;
            for (let j = 0; j < 3; j++) B.box('wood', bx + ox, y - 0.24 + j * 0.24, L.wallZ + 0.9, 1.35, 0.19, 0.12, { c: C(P.wood).multiplyScalar(0.65 + r() * 0.3), cast: true });
            for (const q of [-1, 1]) B.box('wood', bx + ox + q * 0.62, y, L.wallZ + 0.94, 0.13, 0.74, 0.12, { c: P.wood2, cast: true });
            B.box('wood', bx + ox, y, L.wallZ + 0.42, 1.3, 0.72, 0.8, { c: '#2c1c14' });
          }
        } else {
          for (let j = 0; j < 3; j++) B.box('wood', bx + 0.1, c.counterY + 0.1 + j * 0.22, L.wallZ + 0.9, 1.2, 0.18, 0.12, { c: C(P.wood).multiplyScalar(0.6 + r() * 0.3), cast: true });
          B.box('wood', bx, ly - 1.75, L.wallZ + 0.16, 1.5, 1.2, 0.1, { c: P.wood, cast: true });
          B.box('matte', bx, ly - 1.75, L.wallZ + 0.22, 1.28, 0.98, 0.04, { c: '#24403c' });
          for (let k = 0; k < 4; k++) B.box('matte', bx - 0.12 + (r() - 0.5) * 0.15, ly - 1.45 - k * 0.2, L.wallZ + 0.25, 0.5 + r() * 0.4, 0.035, 0.01, { c: '#8fa7a0', bevel: 0.005 });
        }
      }
    }
    c.lamps = [[-L.W * 0.55, box.y1 + 0.2, box.z + 1.6], [L.W * 0.7, L.H * 0.35, 2.2]];
  }

  // ---------------------------------------------------------------- stage 1 : small room
  function room(c) {
    const { B, L, P, box, r, halos } = c;
    wallPlane(c, 'plaster', P.wall, 0.18);
    // wainscot
    const wy = 1.3, n = Math.ceil((L.W * 2 + 10) / 0.7);
    for (let i = 0; i < n; i++) {
      const x = -(n * 0.7) / 2 + i * 0.7 + 0.35;
      if (x > box.x0 - 0.3 && x < box.x1 + 0.3) continue;
      B.box('wood', x, wy / 2 - 0.1, L.wallZ + 0.04, 0.66, wy + 0.2, 0.08, { c: C('#c8956a').multiplyScalar(0.85 + r() * 0.2) });
    }
    for (const s of [-1, 1]) if (margin(c, s) > 0.3) B.box('wood', s * (L.W + 4), wy + 0.06, L.wallZ + 0.09, (L.W + 4 - (s < 0 ? -box.x0 : box.x1) - 0.3) * 2, 0.14, 0.14, { c: P.wood2 });
    counterTop(c, 'wood', P.counter, (x, z) => (Math.floor(z / 0.95 + 20) % 2 ? C(P.counter).multiplyScalar(0.86) : null));
    // ceiling beam
    B.box('wood', 0, box.y1 + 1.75, L.wallZ + 0.2, L.W * 2 + 12, 0.34, 0.4, { c: '#7a4c30', cast: true, bevel: 0.06 });
    // pendant lamps
    const px = Math.min(Math.max(1.6, (box.x1 - box.x0) * 0.32), L.W - 0.6);
    const py = box.y1 + 0.72;
    for (const s of [-1, 1]) {
      const x = s * px;
      B.add('matte', cyl(0.014, 0.014, 1.0, 5), { m: mat4(x, py + 0.8, box.z - 0.1), c: '#2a1a18' });
      B.add('matte', lathe([[0.001, 0.34], [0.13, 0.32], [0.3, 0.2], [0.46, 0.0], [0.48, -0.03], [0.43, -0.02], [0.27, 0.16], [0.001, 0.25]], 18), { m: mat4(x, py, box.z - 0.1), c: '#2c8a80', cast: true });
      B.add('brass', sphere(0.08, 8, 6), { m: mat4(x, py + 0.35, box.z - 0.1), c: P.metal });
      B.add('glow', sphere(0.14, 10, 8), { m: mat4(x, py + 0.02, box.z - 0.1), c: '#f4cf98' });
      halos.push({ x, y: py - 0.08, z: box.z + 0.2, c: '#ffc47a', a: 0.55, s: 1.9, tw: 0.05 });
    }
    // window + plant beside the cabinet
    if (margin(c, -1) > 1.5) {
      const wx = box.x0 - margin(c, -1) * 0.52, y = Math.min(box.y1 - 1.0, L.H * 0.62), rr = Math.min(0.95, margin(c, -1) * 0.38);
      B.add('paint', new T.CircleGeometry(rr, 28), { m: mat4(wx, y, L.wallZ + 0.03), ao: (x, yy) => C('#24586e').lerp(C('#f2a27c'), clamp((y + rr * 0.2 - yy) / rr, 0, 1)) });
      B.add('glow', new T.CircleGeometry(rr * 0.13, 12), { m: mat4(wx + rr * 0.35, y + rr * 0.4, L.wallZ + 0.04), c: '#ffeec2' });
      B.add('wood', new T.TorusGeometry(rr + 0.05, 0.11, 8, 32), { m: mat4(wx, y, L.wallZ + 0.08), c: P.trim, cast: true });
      B.box('wood', wx, y, L.wallZ + 0.07, 0.08, rr * 2, 0.06, { c: P.trim });
      B.box('wood', wx, y, L.wallZ + 0.07, rr * 2, 0.08, 0.06, { c: P.trim });
      B.box('wood', wx, y - rr - 0.22, L.wallZ + 0.2, rr * 2.3, 0.1, 0.4, { c: P.wood2, cast: true });
      plant(c, wx - rr * 0.6, y - rr - 0.17, L.wallZ + 0.25, 0.5, '#e0a07a', '#3f8a5e', r);
    }
    if (margin(c, 1) > 1.2) {
      const x = box.x1 + Math.min(margin(c, 1) * 0.55, 2);
      plant(c, x, c.counterY, L.wallZ + 1.1, 1.25, '#c4674a', '#2f7a52', r);
      if (margin(c, 1) > 2) {
        // small shelf with jars
        const y = L.H * 0.55;
        B.box('wood', x, y, L.wallZ + 0.25, 1.5, 0.11, 0.5, { c: P.wood, cast: true });
        const jc = ['#e9c6b4', '#7fb6a8', '#d9a35e'];
        for (let i = 0; i < 3; i++) {
          B.add('marble', lathe([[0.001, 0], [0.19, 0], [0.2, 0.34], [0.12, 0.42], [0.12, 0.47], [0.001, 0.47]], 12), { m: mat4(x - 0.46 + i * 0.46, y + 0.06, L.wallZ + 0.3, 0, 0, 0, 1, 0.8 + r() * 0.5, 1), c: jc[i], cast: true });
        }
      }
    }
    c.lamps = [[-px, py - 0.3, box.z + 0.7], [px, py - 0.3, box.z + 0.7]];
  }

  // ---------------------------------------------------------------- stage 2 : gem house
  function signBoard(c, x, y, z, w, h, text, style) {
    const { group, B, halos } = c;
    const cw = 768, ch = Math.round(768 * h / w);
    const cv = canvas(cw, ch);
    const draw = () => {
      const g = cv.getContext('2d');
      const gr = g.createRadialGradient(cw / 2, ch / 2, 20, cw / 2, ch / 2, cw * 0.6);
      gr.addColorStop(0, style.bg0); gr.addColorStop(1, style.bg1);
      g.fillStyle = gr; g.fillRect(0, 0, cw, ch);
      g.strokeStyle = style.line; g.lineWidth = 7; g.beginPath(); g.roundRect(20, 20, cw - 40, ch - 40, 30); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      let fs = ch * 0.6;
      g.font = `700 ${fs}px ${FONT}`;
      const mw = g.measureText(text).width;
      if (mw > cw * 0.7) { fs *= (cw * 0.7) / mw; g.font = `700 ${fs}px ${FONT}`; }
      g.shadowColor = style.shadow; g.shadowBlur = 22;
      g.fillStyle = style.text; g.fillText(text, cw / 2, ch / 2 + fs * 0.05);
      g.shadowBlur = 0; g.fillText(text, cw / 2, ch / 2 + fs * 0.05);
      g.fillStyle = style.line;
      for (const s of [-1, 1]) {
        const dx = cw / 2 + s * cw * 0.41, d = ch * 0.13;
        g.beginPath(); g.moveTo(dx, ch / 2 - d); g.lineTo(dx + d * 0.7, ch / 2); g.lineTo(dx, ch / 2 + d); g.lineTo(dx - d * 0.7, ch / 2); g.fill();
      }
    };
    draw();
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, toneMapped: false, color: new T.Color().setScalar(0.88) }));
    m.position.set(x, y, z); m.rotation.x = -0.14;
    m.material.userData.ownMap = true;
    group.add(m);
    S.sign = { draw: () => { draw(); tex.needsUpdate = true; }, text };
    B.box('wood', x, y, z - 0.1, w + 0.24, h + 0.24, 0.12, { c: style.frame, rx: -0.14, cast: true, bevel: 0.05 });
    for (const s of [-1, 1]) {
      B.box('brass', x, y + s * (h / 2 + 0.05), z - 0.01 - s * 0.01, w + 0.16, 0.06, 0.07, { c: style.metal, rx: -0.14, bevel: 0.02 });
      B.box('brass', x + s * (w / 2 + 0.05), y, z - 0.01, 0.06, h + 0.1, 0.07, { c: style.metal, rx: -0.14, bevel: 0.02 });
      halos.push({ x: x + s * w * 0.3, y, z: z + 0.2, c: style.halo, a: 0.14, s: h * 2.6, tw: 0.1 });
    }
  }
  function store(c) {
    const { B, L, P, box, r } = c;
    wallPlane(c, 'plaster', P.wall, 0.25);
    // raised panels with brass beading
    const pw = 1.9;
    for (let i = -9; i <= 9; i++) {
      const x = i * (pw + 0.22);
      if (Math.abs(x) > L.W + 4) continue;
      for (const [y, h] of [[0.75, 1.5], [3.4, 3.2], [7.1, 3.6], [11, 3.4]]) {
        if (x - pw / 2 > box.x0 + 0.2 && x + pw / 2 < box.x1 - 0.2 && y < box.y1 - 1) continue;
        B.box('plaster', x, y, L.wallZ + 0.01, pw - 0.24, h - 0.24, 0.08, { c: '#632840', bevel: 0.04, uv: 0.25 });
        for (const s of [-1, 1]) {
          B.box('brass', x, y + s * h / 2, L.wallZ + 0.06, pw, 0.045, 0.05, { c: '#9a7438', bevel: 0 });
          B.box('brass', x + s * pw / 2, y, L.wallZ + 0.06, 0.045, h, 0.05, { c: '#9a7438', bevel: 0 });
        }
      }
    }
    counterTop(c, 'wood', P.counter);
    for (const z of [L.tray.z - L.tray.hd - 0.75, L.tray.z + L.tray.hd + 0.85]) B.box('brass', 0, c.counterY + 0.01, z, L.W * 2 + 10, 0.03, 0.07, { c: '#b58a3e' });
    // sign board
    const sw = Math.min(4.6, L.W * 1.2);
    signBoard(c, 0, box.y1 + 0.95, box.z - 0.15, sw, sw * 0.27, '원석 상회', { bg0: '#7a2440', bg1: '#330a1b', line: '#e2b55c', text: '#ffeab2', shadow: '#ffb94e', frame: '#2f170e', metal: '#d8ab54', halo: '#ffb85a' });
    // brass wall lamps
    const lamps = [];
    for (const s of [-1, 1]) {
      const m = margin(c, s);
      const x = m > 0.7 ? (s < 0 ? box.x0 : box.x1) + s * Math.min(m * 0.5, 1.2) : s * Math.min(L.W - 0.45, sw / 2 + 0.75);
      const y = m > 0.7 ? Math.min(box.y1 - 0.5, L.H * 0.68) : box.y1 + 0.85;
      lantern(c, x, y, L.wallZ + 0.55, '#ffc978', '#c2943f');
      B.add('brass', new T.CircleGeometry(0.22, 16), { m: mat4(x, y + 0.45, L.wallZ + 0.09), c: '#d8ab54' });
      lamps.push([x, y - 0.1, L.wallZ + 1.3]);
      if (m > 2.6) {
        // display case with a brass-framed mirror above
        const bx = (s < 0 ? box.x0 : box.x1) + s * (m * 0.55);
        B.box('wood', bx, 0.55, L.wallZ + 0.75, 1.7, 1.4, 0.8, { c: P.wood, cast: true, bevel: 0.07 });
        for (const k of [-1, 1]) B.box('wood', bx + k * 0.4, 0.55, L.wallZ + 1.16, 0.66, 1.05, 0.05, { c: '#5a3220' });
        B.box('brass', bx, 1.29, L.wallZ + 0.75, 1.82, 0.08, 0.9, { c: P.metal });
        plant(c, bx, 1.33, L.wallZ + 0.7, 0.8, '#c99a48', '#2f7a58', r);
      }
    }
    c.lamps = lamps;
  }

  // ---------------------------------------------------------------- stage 3 : department store
  function column(c, x, z, y0, h, rad) {
    const { B, P } = c;
    B.add('marble', cyl(rad * 0.86, rad, h, 14, true), { m: mat4(x, y0 + h / 2, z), c: '#d9d0c6', cast: true, uv: 0.5 });
    for (const [y, s] of [[y0 + 0.1, 1.45], [y0 + h - 0.08, 1.3]]) {
      B.box('marble', x, y, z, rad * 2 * s, 0.2, rad * 2 * s, { c: '#e6ded4', cast: true, bevel: 0.05 });
      B.add('brass', new T.TorusGeometry(rad * 1.02, 0.045, 6, 18), { m: mat4(x, y + (y > y0 + 1 ? -0.18 : 0.18), z, Math.PI / 2), c: P.trim });
    }
  }
  function chandelier(c, x, y, z, s) {
    const { B, P, halos } = c;
    B.add('brass', cyl(0.025, 0.025, 2.5, 6), { m: mat4(x, y + 1.6 * s, z), c: P.metal });
    B.add('brass', lathe([[0.001, -0.2], [0.09, -0.12], [0.06, 0], [0.16, 0.12], [0.05, 0.22], [0.07, 0.42], [0.001, 0.45]], 12), { m: mat4(x, y, z, 0, 0, 0, s, s, s), c: P.metal });
    const drop = new T.OctahedronGeometry(1);
    for (let ring = 0; ring < 2; ring++) {
      const R = (ring ? 0.55 : 1.15) * s, yy = y + (ring ? 0.3 : -0.02) * s, n = ring ? 6 : 10;
      B.add('brass', new T.TorusGeometry(R, 0.028 * s, 5, 28), { m: mat4(x, yy, z, Math.PI / 2), c: P.metal });
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.3, cx = x + Math.cos(a) * R, cz = z + Math.sin(a) * R * 0.55;
        B.add('brass', cyl(0.05 * s, 0.03 * s, 0.06, 6), { m: mat4(cx, yy + 0.06 * s, cz), c: P.metal });
        B.add('glow', sphere(0.05 * s, 6, 5), { m: mat4(cx, yy + 0.16 * s, cz, 0, 0, 0, 1, 1.7, 1), c: '#fff0c4' });
        halos.push({ x: cx, y: yy + 0.16 * s, z: cz + 0.1, c: '#ffdc96', a: 0.42, s: 0.5, tw: 0.2 });
        for (let k = 0; k < 2; k++) {
          const a2 = a + (Math.PI / n) * k;
          B.add('glow', drop, { m: mat4(x + Math.cos(a2) * R, yy - (0.14 + k * 0.13) * s, z + Math.sin(a2) * R * 0.55, 0, a2, 0, 0.038 * s, 0.085 * s, 0.038 * s), ao: faceShade('#cfeeee', 0.5), flat: true });
        }
      }
    }
    drop.dispose();
    halos.push({ x, y, z: z + 0.3, c: '#ffd590', a: 0.14, s: 4 * s, tw: 0.05 });
  }
  function mall(c) {
    const { B, L, P, box } = c;
    wallPlane(c, 'marble', P.wall, 0.16, (o, x, y) => { const k = clamp((y - box.y1) / 5, 0, 1); o.multiplyScalar(1 - 0.18 * k); });
    // arched niches along the wall
    const aw = 2.4;
    for (let i = -6; i <= 6; i++) {
      const x = i * aw * 1.08;
      if (Math.abs(x) > L.W + 3) continue;
      const spring = box.y1 + 0.3, R = aw * 0.37;
      const hidden = x - R > box.x0 && x + R < box.x1;
      const s = new T.Shape();
      const y0 = hidden ? spring - 0.6 : -0.2;
      s.moveTo(x - R, y0); s.lineTo(x + R, y0); s.lineTo(x + R, spring); s.absarc(x, spring, R, 0, Math.PI, false); s.lineTo(x - R, y0);
      B.add('plaster', new T.ShapeGeometry(s, 14), { m: mat4(0, 0, L.wallZ + 0.015), ao: (px, py) => C('#4d8f8a').lerp(C('#cbb99f'), clamp(1 - (py - y0) / (spring + R - y0) * 1.6, 0, 0.7)), uv: 0.3 });
      B.add('marble', new T.TorusGeometry(R + 0.08, 0.13, 6, 24, Math.PI), { m: mat4(x, spring, L.wallZ + 0.06), c: '#eee7de', cast: true });
      B.add('brass', new T.TorusGeometry(R - 0.07, 0.03, 4, 24, Math.PI), { m: mat4(x, spring, L.wallZ + 0.1), c: P.trim });
      B.box('marble', x, spring + R + 0.16, L.wallZ + 0.14, 0.24, 0.34, 0.2, { c: '#e2d9ce' });
      if (!hidden) for (const k of [-1, 1]) B.box('marble', x + k * (R + 0.08), (spring - 0.2) / 2, L.wallZ + 0.08, 0.22, spring + 0.2, 0.14, { c: '#e2d9ce', cast: true });
    }
    // marble counter with brass inlay
    const out = C(P.counter);
    counterTop(c, 'marble', P.counter, (x, z) => ((Math.floor(x / 2.4 + 50) + Math.floor(z / 2.4 + 50)) % 2 ? C(P.counter).multiplyScalar(0.84) : out));
    for (const z of [L.tray.z - L.tray.hd - 0.7, L.tray.z + L.tray.hd + 0.8]) B.box('brass', 0, c.counterY + 0.01, z, L.W * 2 + 10, 0.03, 0.08, { c: P.trim });
    // brass rails above each row of cubbies (in front of the header boards)
    const rows = {}; c.cells.forEach((q) => (rows[q.y.toFixed(2)] = q));
    for (const k in rows) {
      const y = rows[k].y - rows[k].h / 2 - 0.015;
      B.add('brass', cyl(0.028, 0.028, box.x1 - box.x0 + 0.3, 8), { m: mat4((box.x0 + box.x1) / 2, y, box.z + 0.055, 0, 0, Math.PI / 2), c: P.trim });
    }
    for (const s of [-1, 1]) {
      const m = margin(c, s);
      if (m > 1.1) column(c, (s < 0 ? box.x0 : box.x1) + s * Math.min(m * 0.45, 1.1), L.wallZ + 0.55, c.counterY, box.y1 + 0.5, 0.26);
      if (m > 2.6) {
        const x = (s < 0 ? box.x0 : box.x1) + s * (m * 0.68);
        B.add('brass', lathe([[0.001, 0], [0.45, 0], [0.4, 0.1], [0.14, 0.22], [0.1, 0.5], [0.34, 0.66], [0.52, 1.05], [0.56, 1.1], [0.48, 1.1], [0.001, 0.98]], 18), { m: mat4(x, c.counterY, L.wallZ + 1), c: P.metal, cast: true });
        plant(c, x, c.counterY + 0.55, L.wallZ + 1, 1.0, '#c89c4c', '#2c7456', c.r);
      }
    }
    chandelier(c, 0, box.y1 + 0.95, L.wallZ + 1.1, Math.min(1.15, L.W / 5));
    if (L.W > 5) for (const s of [-1, 1]) chandelier(c, s * L.W * 0.62, box.y1 + 1.1, L.wallZ + 0.9, 0.62);
    c.lamps = [[-L.W * 0.4, box.y1 + 0.5, box.z + 1.8], [L.W * 0.4, box.y1 + 0.5, box.z + 1.8]];
  }

  // ---------------------------------------------------------------- stage 4 : crystal palace
  function crystal(c, x, y, z, rad, h, col, rz, rx, ry) {
    const { B } = c;
    const g = lathe([[0.001, 0], [rad * 0.82, 0], [rad, h * 0.74], [0.001, h]], 6).toNonIndexed();
    g.computeVertexNormals();
    const m = mat4(x, y, z, rx || 0, ry || 0, rz || 0);
    const shade = faceShade(col, 0.28), base = V3(x, y, z), axis = V3(0, 1, 0).applyEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), out = new T.Color(), p = V3(0, 0, 0);
    B.add('glow', g, {
      m, ao: (px, py, pz, nx, ny, nz) => {
        const t = clamp(p.set(px, py, pz).sub(base).dot(axis) / h, 0, 1);
        return out.copy(shade(px, py, pz, nx, ny, nz)).multiplyScalar(0.2 + 0.72 * t * t);
      },
    });
    g.dispose();
  }
  function cluster(c, x, y, z, s, col, tw) {
    const r = c.r;
    crystal(c, x, y, z, 0.34 * s, 2.4 * s, col, (r() - 0.5) * 0.15, 0, r());
    crystal(c, x - 0.42 * s, y, z + 0.2, 0.24 * s, 1.5 * s, col, 0.38, 0.1, r());
    crystal(c, x + 0.45 * s, y, z + 0.1, 0.21 * s, 1.25 * s, col, -0.45, 0.05, r());
    crystal(c, x + 0.12 * s, y, z + 0.45 * s, 0.16 * s, 0.75 * s, col, -0.2, 0.4, r());
    crystal(c, x - 0.2 * s, y, z + 0.4 * s, 0.12 * s, 0.55 * s, col, 0.55, 0.3, r());
    c.halos.push({ x, y: y + 1.7 * s, z: z + 0.5, c: col, a: 0.3, s: 2.8 * s, tw: tw || 0.25 });
  }
  function palace(c) {
    const { B, L, P, box, r, halos } = c;
    wallPlane(c, 'matte', '#141c5e', 0.2, (o, x, y) => {
      const k = clamp((y - box.y1 + 0.5) / 5, 0, 1); o.lerp(C('#05061c'), k);
    });
    // faceted rock around the walls
    const rockAt = (x, y, s, col) => {
      const g = new T.IcosahedronGeometry(1, 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
        const k = 0.75 + 0.5 * Math.abs(Math.sin(vx * 12.9 + vy * 78.2 + vz * 37.7) * 43.7 % 1);
        p.setXYZ(i, vx * k, vy * k, vz * k);
      }
      B.add('rock', g, { m: mat4(x, y, L.wallZ - 0.25 * s, r() * 3, r() * 3, r() * 3, s, s, s * 0.6), c: col, flat: true });
      g.dispose();
    };
    const rc = ['#26307a', '#1e2664', '#303a80', '#2f2a6c'];
    for (let i = 0; i < 70; i++) {
      const x = (r() - 0.5) * (L.W * 2 + 8), y = r() * (box.y1 + 1.4);
      if (x > box.x0 - 0.5 && x < box.x1 + 0.5 && y < box.y1 + 0.3) continue;
      rockAt(x, y, 0.55 + r() * 0.8, rc[i % 4]);
    }
    for (let x = -L.W - 3; x <= L.W + 3; x += 1.25) {
      // stalactites along the cave mouth
      const y = box.y1 + 2.9 + r() * 0.5;
      rockAt(x, y + 0.5, 0.8, rc[(r() * 4) | 0]);
      if (r() < 0.55) crystal(c, x, y, L.wallZ + 0.3, 0.13 + r() * 0.1, 0.6 + r() * 0.8, r() < 0.5 ? '#5aa8e8' : '#9a78e8', Math.PI);
    }
    // stars
    for (let i = 0; i < 110; i++) halos.push({ x: (r() - 0.5) * (L.W * 2 + 6), y: box.y1 + 0.6 + r() * 4, z: L.wallZ + 0.5, c: r() < 0.3 ? '#ffe6a8' : '#cfe0ff', a: 0.9, s: 0.07 + r() * r() * 0.22, tw: 0.7 });
    // counter: lapis stone with gold veins
    counterTop(c, 'marble', P.counter, (x, z) => {
      const v = Math.sin(x * 1.3 + Math.sin(z * 1.7) * 1.6) * Math.sin(z * 0.9 - x * 0.45);
      return v > 0.86 ? C('#3c48a0') : null;
    });
    for (const z of [L.tray.z - L.tray.hd - 0.7, L.tray.z + L.tray.hd + 0.8]) B.box('brass', 0, c.counterY + 0.01, z, L.W * 2 + 10, 0.03, 0.08, { c: P.trim });
    // great crystal columns
    for (const s of [-1, 1]) {
      const m = margin(c, s);
      if (m > 0.55) {
        const sc = clamp(m / 2.2, 0.55, 1.25);
        cluster(c, (s < 0 ? box.x0 : box.x1) + s * Math.min(m * 0.55, 1.4), c.counterY, L.wallZ + 0.9, sc * 1.45, s < 0 ? '#58c8ee' : '#a57cf0');
      }
      if (m > 3) cluster(c, (s < 0 ? box.x0 : box.x1) + s * (m * 0.85), c.counterY, L.wallZ + 1.8, 0.9, s < 0 ? '#c887e8' : '#58d8d0');
      cluster(c, s * Math.min(L.W * 0.78, box.x1 + 0.6), box.y1 + 0.1, L.wallZ + 0.3, 0.55, s < 0 ? '#9a86f4' : '#62c4f0');
    }
    // crown: gold sunburst with a great crystal
    const mid = (box.x0 + box.x1) / 2, cy = box.y1 + 0.42, k = 0.72;
    B.add('brass', new T.TorusGeometry(0.75 * k, 0.06, 8, 32, Math.PI), { m: mat4(mid, cy - 0.2, box.z - 0.2), c: P.trim, cast: true });
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      B.add('brass', cyl(0.001, 0.06, (i % 2 ? 0.34 : 0.55) * k, 4), { m: mat4(mid + Math.cos(a) * 1.02 * k, cy - 0.2 + Math.sin(a) * 1.02 * k, box.z - 0.2, 0, 0, a - Math.PI / 2), c: P.trim, flat: true });
    }
    B.add('glow', new T.OctahedronGeometry(0.3), { m: mat4(mid, cy + 0.05, box.z - 0.15, 0, 0.5, 0, 0.8, 1.25, 0.8), ao: faceShade('#9fe4ff', 0.4), flat: true });
    halos.push({ x: mid, y: cy + 0.05, z: box.z + 0.3, c: '#9fe4ff', a: 0.5, s: 3, tw: 0.2 });
    c.lamps = [[box.x0 - 0.5, L.H * 0.45, box.z + 1.3, '#6fd0ff'], [box.x1 + 0.5, L.H * 0.45, box.z + 1.3, '#b98cff']];
  }

  // ---------------------------------------------------------------- props on the counter, only where there is room
  function buildCounterProps(c) {
    const { B, L, P, stage, r } = c;
    const t = L.tray;
    for (const s of [-1, 1]) {
      const free = L.W - (t.hw + 0.55);
      if (free < 0.7) continue;
      const x = s * (t.hw + 0.55 + Math.min(free * 0.6, 1.1));
      const y = c.counterY;
      if (s < 0) {
        // balance scale
        const z = t.z - 0.9, m = stage === 0 ? '#9c8660' : P.metal;
        B.add('wood', cyl(0.42, 0.48, 0.14, 16), { m: mat4(x, y + 0.07, z), c: stage >= 3 ? '#e8ded0' : P.wood2, cast: true });
        B.add('brass', lathe([[0.001, 0], [0.12, 0], [0.05, 0.12], [0.04, 0.9], [0.07, 0.96], [0.001, 1.02]], 10), { m: mat4(x, y + 0.14, z), c: m, cast: true });
        B.box('brass', x, y + 1.02, z, 1.1, 0.05, 0.05, { c: m, rz: 0.08, cast: true });
        for (const k of [-1, 1]) {
          const px = x + k * 0.52, top = y + 1.02 + k * 0.042;
          B.add('brass', lathe([[0.001, 0], [0.18, 0.02], [0.27, 0.1], [0.24, 0.1], [0.17, 0.05], [0.001, 0.03]], 14), { m: mat4(px, top - 0.56, z), c: m, cast: true });
          for (const q of [-1, 1]) B.add('brass', cyl(0.008, 0.008, 0.52, 3), { m: mat4(px + q * 0.11, top - 0.25, z, 0, 0, q * 0.43), c: m });
        }
      } else {
        const z = t.z - 1.1;
        // ledger book and coin stacks
        B.box('matte', x, y + 0.1, z, 0.95, 0.2, 1.2, { c: ['#23575c', '#6b2b3a', '#3b160f', '#0f5c58', '#2a2f7a'][stage], ry: -0.25, cast: true, bevel: 0.05 });
        B.box('matte', x + 0.02, y + 0.1, z + 0.02, 0.9, 0.13, 1.21, { c: '#f1e3c6', ry: -0.25, bevel: 0.01 });
        B.box('brass', x, y + 0.205, z, 0.55, 0.012, 0.16, { c: P.metal, ry: -0.25, bevel: 0.004 });
        for (let k = 0; k < 3; k++) {
          const cx = x - 0.3 + k * 0.33, cz = z + 0.95 + (k % 2) * 0.16, n = 2 + ((r() * 4) | 0);
          for (let i = 0; i < n; i++) B.add('brass', cyl(0.15, 0.15, 0.05, 12), { m: mat4(cx + (r() - 0.5) * 0.04, y + 0.028 + i * 0.056, cz), c: '#eec064', cast: true });
        }
      }
    }
  }

  // ---------------------------------------------------------------- label plates, hot rim, flash
  function gemOf(cl) {
    const g = cl && cl.gem;
    if (!g) return null;
    if (typeof g === 'string') return (GS.GEM && GS.GEM[g]) || null;
    return (GS.GEM && GS.GEM[g.id]) || (g.name ? g : null);
  }
  function drawPlate(q) {
    const P = PAL[S.stage], g = q.cv.getContext('2d'), w = q.cv.width, h = q.cv.height;
    const [c0, c1, ink, edge] = P.plate;
    const hot = q.hot;
    g.clearRect(0, 0, w, h);
    const rad = h * 0.24;
    g.fillStyle = hot ? '#fff3c4' : edge; g.beginPath(); g.roundRect(0, 0, w, h, rad); g.fill();
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, hot ? '#fffbea' : c0); gr.addColorStop(1, hot ? '#ffd66b' : c1);
    g.fillStyle = gr; g.beginPath(); g.roundRect(5, 4, w - 10, h - 10, rad - 4); g.fill();
    const tc = hot ? '#3a1020' : ink;
    const gem = q.gem;
    const name = gem ? gem.name : '';
    const count = q.cap > 0 ? `${q.count}/${q.cap}` : '';
    const narrow = w / h < 3.4; // phones: drop the bead, keep the name big
    let cs = h * (narrow ? 0.34 : 0.42), fs = h * 0.68;
    const dot = h * 0.17;
    const left = narrow ? 14 : 16 + dot * 2 + 8;
    g.font = `700 ${cs}px ${FONT}`;
    let cw = count ? g.measureText(count).width : 0;
    g.font = `700 ${fs}px ${FONT}`;
    const nw = g.measureText(name).width;
    let avail = w - left - cw - 24;
    if (narrow && name.includes(' ') && nw > (w - 24) * 1.2) {
      // two lines; the fill bar carries the count
      const words = name.split(' ');
      let cut = 1, best = Infinity;
      for (let i = 1; i < words.length; i++) {
        const m = Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length);
        if (m < best) { best = m; cut = i; }
      }
      g.fillStyle = tc; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `700 ${h * 0.37}px ${FONT}`;
      g.fillText(words.slice(0, cut).join(' '), w / 2, h * 0.23, w - 20);
      g.fillText(words.slice(cut).join(' '), w / 2, h * 0.56, w - 20);
    } else {
    // long names: first shrink the count, then condense, only then shrink the letters
    if (nw > avail && cw) { cs *= 0.8; cw *= 0.8; avail = w - left - cw - 22; }
    let squeeze = 1;
    if (nw > avail) { squeeze = Math.max(0.76, avail / nw); if (nw * squeeze > avail) { fs *= avail / (nw * squeeze); } }
    // colour bead of the crystal
    const gc = gem && gem.c;
    if (gc && !narrow) {
      const cy = h * 0.42;
      g.fillStyle = gc[2] || gc[0]; g.beginPath(); g.moveTo(16 + dot, cy - dot * 1.25); g.lineTo(16 + dot * 2, cy); g.lineTo(16 + dot, cy + dot * 1.25); g.lineTo(16, cy); g.fill();
      g.fillStyle = gc[1] || gc[0]; g.beginPath(); g.moveTo(16 + dot, cy - dot * 0.95); g.lineTo(16 + dot * 1.7, cy); g.lineTo(16 + dot, cy + dot * 0.4); g.lineTo(16 + dot * 0.35, cy); g.fill();
    }
    g.textBaseline = 'middle'; g.fillStyle = tc; g.textAlign = 'left';
    g.save(); g.translate(left, h * 0.44); g.scale(squeeze, 1); g.font = `700 ${fs}px ${FONT}`; g.fillText(name, 0, 0); g.restore();
    g.textAlign = 'right'; g.font = `700 ${cs}px ${FONT}`; g.fillText(count, w - 14, h * 0.46);
    }
    // fill bar
    const bx = 18, bw = w - 36, by = h * 0.77, bh = h * 0.11;
    g.fillStyle = 'rgba(30,8,14,0.34)'; g.beginPath(); g.roundRect(bx, by, bw, bh, bh / 2); g.fill();
    const f = q.cap > 0 ? clamp(q.count / q.cap, 0, 1) : 0;
    if (f > 0) {
      g.fillStyle = f >= 1 || hot ? '#ce771b' : '#72843b';
      g.beginPath(); g.roundRect(bx, by, Math.max(bh, bw * f), bh, bh / 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(bx + bh / 2, by + 1, Math.max(0, bw * f - bh), bh * 0.3);
    }
  }

  function buildLabels(c) {
    const { group, cells, box } = c;
    const n = cells.length;
    S.cells = [];
    if (!n) return;
    for (let i = 0; i < n; i++) {
      const cl = cells[i];
      const pw = Math.min(cl.w + c.gapX * 0.7, cl.w * 1.1), ph = LABEL_H + 0.03;
      const cw = clamp(Math.round(128 * pw / ph), 256, 640);
      const cv = canvas(cw, 128);
      const q = { cv, gem: gemOf(cl), count: 0, cap: 0, hot: false, flash: 0 };
      drawPlate(q);
      const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
      const m = new T.Mesh(new T.PlaneGeometry(pw, ph), new T.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.05, toneMapped: false, color: new T.Color().setScalar(0.82) }));
      m.position.set(cl.x, cl.y - cl.h / 2 - LABEL_H / 2 + 0.01, cl.z + 0.13);
      m.rotation.x = -0.34;
      m.material.userData.ownMap = true;
      group.add(m);
      q.tex = tex; q.mesh = m;
      S.cells.push(q);
    }
    // rim light (hot) and interior flash, one instanced draw each
    const inst = (geo, mat) => {
      const im = new T.InstancedMesh(geo, mat, n);
      const black = new T.Color(0, 0, 0);
      for (let i = 0; i < n; i++) im.setColorAt(i, black);
      im.frustumCulled = false; im.visible = false;
      group.add(im);
      return im;
    };
    const w = cells[0].w, h = cells[0].h;
    const s = roundRect(w + 0.14, h + 0.14, 0.1);
    s.holes.push(roundRect(w - 0.04, h - 0.04, 0.07, new T.Path()));
    const additive = () => new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    S.rim = inst(new T.ShapeGeometry(s, 4), additive());
    // flash: glow that is strongest at the floor and centre of the cubby
    const fg = new T.PlaneGeometry(w, h, 8, 8);
    const pos = fg.attributes.position, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) / w + 0.5, v = pos.getY(i) / h + 0.5;
      const k = Math.sin(Math.PI * clamp(u, 0, 1)) * lerp(1, 0.25, v);
      col.set([k, k, k], i * 3);
    }
    fg.setAttribute('color', new T.BufferAttribute(col, 3));
    const fm = additive(); fm.vertexColors = true;
    S.flash = inst(fg, fm);
    cells.forEach((cl, i) => {
      const sx = cl.w / w, sy = cl.h / h;
      S.rim.setMatrixAt(i, mat4(cl.x, cl.y, cl.z + 0.045, 0, 0, 0, sx, sy, 1));
      S.flash.setMatrixAt(i, mat4(cl.x, cl.y, c.L.wallZ + 0.2, 0, 0, 0, sx, sy, 1));
    });
  }

  const _col = new T.Color();
  Shop.setCell = function (i, count, cap, hot, flash) {
    const q = S.cells[i];
    if (!q) return;
    hot = !!hot; count = count | 0; cap = cap | 0; flash = clamp(flash || 0, 0, 1);
    const gem = gemOf(S.L.cells[i]); // a new species can move into a cubby at any time
    if (q.count !== count || q.cap !== cap || q.hot !== hot || q.gem !== gem) {
      const hotChanged = q.hot !== hot;
      q.gem = gem; q.count = count; q.cap = cap; q.hot = hot;
      drawPlate(q); q.tex.needsUpdate = true;
      if (hotChanged) {
        q.mesh.material.color.setScalar(hot ? 0.96 : 0.82);
        paintFx(i, S.time);
      }
    }
    if (Math.abs(q.flash - flash) > 0.004) { q.flash = flash; paintFx(i, S.time); }
  };
  function paintFx(i, t) {
    const q = S.cells[i], P = PAL[S.stage];
    const k = q.hot ? 0.5 + 0.18 * Math.sin(t * 2.2) : 0;
    S.rim.setColorAt(i, _col.set(P.glow).multiplyScalar(Math.max(k, q.flash * 0.65)));
    S.flash.setColorAt(i, _col.set(P.glow).multiplyScalar(q.flash * 0.75 + (q.hot ? 0.05 : 0)));
    S.rim.instanceColor.needsUpdate = true; S.flash.instanceColor.needsUpdate = true;
    const on = S.cells.some((c) => c.hot || c.flash > 0.004);
    S.rim.visible = S.flash.visible = on;
  }

  function redrawText() {
    for (const q of S.cells) { drawPlate(q); q.tex.needsUpdate = true; }
    if (S.sign) S.sign.draw();
  }
  function hookFonts() {
    if (S.fontHooked || !document.fonts) return;
    S.fontHooked = true;
    const text = (GS.GEMS || []).map((g) => g.name).join('') + '원석상회0123456789/';
    // explicit load: Korean subsets of web fonts are only fetched when asked for
    Promise.resolve(window.fontCss).then(() => document.fonts.load('700 64px "Noto Serif KR"', text)).catch(() => {}).then(() => document.fonts.ready).then(redrawText);
  }

  // ---------------------------------------------------------------- delivery crate
  function buildCrate(c) {
    const { stage, P, mats } = c;
    const B = new Builder();
    const W = 1.7, H = 1.15, D = 1.35;
    if (stage === 0) {
      // burlap sack
      const g = lathe([[0.001, -0.62], [0.55, -0.6], [0.82, -0.3], [0.8, 0.05], [0.62, 0.34], [0.55, 0.46], [0.66, 0.6], [0.72, 0.64], [0.6, 0.66], [0.5, 0.5], [0.001, 0.42]], 18);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
        const k = 1 + 0.05 * Math.sin(a * 5 + y * 4) + 0.03 * Math.sin(a * 11);
        p.setXYZ(i, x * k, y, z * k);
      }
      g.computeVertexNormals();
      B.add('felt', g, { ao: (x, y, z) => C(Math.hypot(x, z) < 0.55 && y > 0.4 && y < 0.56 ? '#2a1a10' : '#b08d5c').multiplyScalar(0.75 + clamp(y + 0.6, 0, 1.2) * 0.25), uv: 1.6 });
      g.dispose();
      B.add('matte', new T.TorusGeometry(0.585, 0.045, 6, 24), { m: mat4(0, 0.43, 0, Math.PI / 2), c: '#8f2842' });
      B.box('matte', 0, -0.12, 0.8, 0.5, 0.36, 0.05, { c: '#e8d6b4', rx: -0.08 });
      B.add('matte', new T.OctahedronGeometry(0.11), { m: mat4(0, -0.12, 0.84, 0, 0, 0, 1, 1.25, 0.3), c: '#0fa89d', flat: true });
    } else {
      const body = ['', '#b98a55', '#8a5a34', '#6b1f36', '#e9e0cc'][stage];
      const slat = ['', '#c99a64', '#a06d40', '#7c2a42', '#f4ecd8'][stage];
      const metal = ['', '#8a7a70', '#77757c', '#d8ab54', '#e8c060'][stage];
      const mk = stage === 4 ? 'matte' : 'wood';
      const bo = (x, y, z, w, h, d, col, key, bev) => B.box(key || mk, x, y, z, w, h, d, { c: col, bevel: bev || 0.04 });
      bo(0, -H / 2 + 0.06, 0, W, 0.12, D, body);
      for (const s of [-1, 1]) {
        bo(0, 0, s * (D / 2 - 0.06), W, H, 0.12, body);
        bo(s * (W / 2 - 0.06), 0, 0, 0.12, H, D - 0.2, body);
        for (const k of [-0.28, 0.24]) {
          bo(0, k, s * D / 2, W - 0.14, 0.36, 0.06, slat);
          bo(s * W / 2, k, 0, 0.06, 0.36, D - 0.14, slat);
        }
        // corner posts
        for (const t of [-1, 1]) bo(s * (W / 2 - 0.02), 0, t * (D / 2 - 0.02), 0.18, H + 0.08, 0.18, stage >= 2 ? metal : body, stage >= 2 ? 'brass' : mk);
        bo(0, H / 2, s * (D / 2 - 0.03), W + 0.04, 0.12, 0.18, stage >= 3 ? metal : slat, stage >= 3 ? 'brass' : mk);
        bo(s * (W / 2 - 0.03), H / 2, 0, 0.18, 0.12, D - 0.3, stage >= 3 ? metal : slat, stage >= 3 ? 'brass' : mk);
      }
      // dark inside, visible when tipped
      B.plane('matte', 0, -H / 2 + 0.13, 0, W - 0.24, D - 0.24, 1, 1, { rx: -Math.PI / 2, c: '#1c0e0c' });
      if (stage === 2) for (const s of [-1, 1]) {
        bo(s * 0.45, 0, D / 2 + 0.03, 0.1, H, 0.03, metal, 'brass', 0.01);
        bo(s * 0.45, 0, -D / 2 - 0.03, 0.1, H, 0.03, metal, 'brass', 0.01);
      }
      if (stage >= 3) {
        // open lid leaning back
        const lid = lathe([[0.001, -W / 2], [D / 2, -W / 2], [D / 2, W / 2], [0.001, W / 2]], 14);
        const half = new T.CylinderGeometry(D / 2, D / 2, W, 14, 1, false, 0, Math.PI);
        half.rotateZ(Math.PI / 2);
        const lm = mat4(0, H / 2 + 0.06, -D / 2 - 0.02, -1.72).multiply(mat4(0, 0, D / 2, 0, 0, 0, 1, 0.55, 1));
        B.add(mk, half, { m: lm, c: body });
        const under = new T.PlaneGeometry(W, D);
        B.add(mk, under, { m: lm.clone().multiply(mat4(0, 0, 0, Math.PI / 2)), c: '#0f6f69' });
        under.dispose();
        for (const k of [-1, 1]) {
          const bar = new T.BoxGeometry(W - 0.12, 0.03, 0.07), end = new T.BoxGeometry(0.07, 0.03, D - 0.12);
          B.add('brass', bar, { m: lm.clone().multiply(mat4(0, -0.02, k * (D / 2 - 0.08))), c: metal });
          B.add('brass', end, { m: lm.clone().multiply(mat4(k * (W / 2 - 0.08), -0.02, 0)), c: metal });
          bar.dispose(); end.dispose();
        }
        for (const s of [-1, 0, 1]) {
          const band = new T.TorusGeometry(D / 2 + 0.01, 0.04, 5, 16, Math.PI);
          band.rotateY(Math.PI / 2);
          B.add('brass', band, { m: lm.clone().multiply(mat4(s * (W / 2 - 0.1), 0, 0)), c: metal });
          band.dispose();
        }
        half.dispose(); lid.dispose();
        B.add(stage === 4 ? 'glow' : 'brass', new T.OctahedronGeometry(0.2), { m: mat4(0, 0, D / 2 + 0.08, 0, 0, 0, 1, 1.3, 0.45), c: '#0fa89d', flat: true, ao: stage === 4 ? faceShade('#8fe8ff') : undefined });
        if (stage === 4) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) B.add('glow', new T.OctahedronGeometry(0.11), { m: mat4(s * (0.45 + k * 0.05), k ? 0.24 : -0.28, D / 2 + 0.05, 0, 0, 0, 1, 1.2, 0.5), flat: true, ao: faceShade(k ? '#c49aff' : '#7fd8ff') });
      } else {
        bo(0, 0.02, D / 2 + 0.05, 0.42, 0.3, 0.03, '#f1e3c6', 'matte', 0.008);
        B.add('matte', new T.OctahedronGeometry(0.1), { m: mat4(0, 0.02, D / 2 + 0.08, 0, 0, 0, 1, 1.25, 0.3), c: '#0fa89d', flat: true });
      }
    }
    const g = new T.Group();
    B.meshes(mats, g);
    g.children.forEach((m) => { m.matrixAutoUpdate = true; m.receiveShadow = false; });
    g.visible = false; g.rotation.order = 'XYZ';
    c.group.add(g);
    S.crates = [g];
    if (stage >= 3) {
      const glow = glowPoints([{ x: 0, y: 0.55, z: 0, c: P.glow, a: 0.35, s: 2.4, tw: 0.3 }]);
      g.add(glow); S.crates.push(glow);
    }
  }
  const _axis = V3(0, 0, 0);
  Shop.setCrate = function (x, y, z, tilt, visible) {
    Object.assign(S.crate, { x, y, z, tilt, vis: visible });
    const g = S.crates[0];
    if (!g) return;
    g.visible = !!visible;
    if (!visible) return;
    g.position.set(x, y, z);
    const t = S.L.tray;
    let dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz);
    if (d < 0.6) { dx = 0; dz = 1; d = 1; }
    _axis.set(dz / d, 0, -dx / d);
    g.quaternion.setFromAxisAngle(_axis, clamp(tilt || 0, 0, 1) * 2.45);
  };

  // ---------------------------------------------------------------- moles
  const MAXM = 16;
  const moles = { ready: false, group: null };

  function moleMaterial(rimAmt) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute float aGlow; varying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
      // velvet sheen + gentle self light so the fur never goes muddy
      sh.fragmentShader = 'varying float vGlow;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
        'float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5);\n' +
        'outgoingLight += diffuseColor.rgb * (0.12 + vGlow * 1.3) + (diffuseColor.rgb + vec3(0.05,0.025,0.02)) * fr * ' + rimAmt.toFixed(2) + ';\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'mole' + rimAmt;
    return m;
  }
  function geoFrom(B) {
    const k = B.b.matte;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(k.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(k.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(k.c, 3));
    g.setAttribute('aGlow', new T.Float32BufferAttribute(k.g, 1));
    return g;
  }
  function initMoles() {
    const FUR = '#4d2f27', PINK = '#f59aa6', PINK2 = '#d9707f', TURQ = '#0fa89d';
    // low-poly spheres: moles are small on screen
    const ball = (r, a, b, ...rest) => new T.SphereGeometry(r, Math.max(5, Math.round(a * 0.68)), Math.max(3, Math.round(b * 0.68)), ...rest);
    const put = (B, geo, col, x, y, z, sx, sy, sz, rx, ry, rz, glow) => { B.add('matte', geo, { m: mat4(x, y, z, rx, ry, rz, sx, sy, sz), c: col, glow }); geo.dispose(); };
    // body: chubby pear, head and body in one
    const body = new Builder();
    const profile = [[0.001, 0.06], [0.24, 0.07], [0.39, 0.18], [0.43, 0.36], [0.39, 0.56], [0.34, 0.72], [0.31, 0.86], [0.26, 0.98], [0.16, 1.07], [0.001, 1.1]];
    put(body, lathe(profile, 14), FUR, 0, 0, 0, 1, 1, 0.92);
    // muzzle and nose
    put(body, ball(0.17, 12, 9), '#8a5c4c', 0, 0.71, 0.27, 1.05, 0.72, 0.95);
    put(body, ball(0.085, 10, 8), PINK, 0, 0.77, 0.43, 1.15, 0.92, 0.9);
    put(body, ball(0.022, 6, 5), '#fff0f2', -0.03, 0.8, 0.5, 1, 1, 0.5);
    for (const s of [-1, 1]) {
      put(body, ball(0.04, 8, 6), '#120a0c', s * 0.14, 0.86, 0.265, 1, 1.2, 0.7);
      put(body, ball(0.013, 5, 4), '#ffffff', s * 0.14 - 0.014, 0.878, 0.295, 1, 1, 1, 0, 0, 0, 0.6);
      put(body, ball(0.055, 8, 6), '#c96f70', s * 0.215, 0.755, 0.228, 1, 0.65, 0.3, 0, s * 0.75, 0);
      put(body, ball(0.06, 8, 6), FUR, s * 0.25, 0.98, 0, 1, 1, 0.6);
    }
    put(body, ball(0.02, 6, 4), '#fff4ec', 0, 0.65, 0.42, 1.3, 0.9, 0.4); // tooth
    put(body, ball(0.07, 8, 6), PINK2, 0, 0.16, -0.4, 0.8, 0.8, 1.3);
    // apron: front shell hugging the belly
    const ap = profile.filter((p) => p[1] >= 0.17 && p[1] <= 0.57).map((p) => [p[0] + 0.018, p[1]]);
    put(body, new T.LatheGeometry(ap.map((p) => new T.Vector2(p[0], p[1])), 8, -0.95, 1.9), TURQ, 0, 0, 0, 1, 1, 0.93);
    put(body, new T.BoxGeometry(0.22, 0.14, 0.03), '#f7dfe1', 0, 0.33, 0.41, 1, 1, 1, -0.08);
    put(body, new T.OctahedronGeometry(0.045), '#5a1430', 0, 0.34, 0.43, 1, 1.2, 0.4);
    put(body, new T.TorusGeometry(0.392, 0.022, 3, 18), '#0b7a72', 0, 0.565, 0, 1, 0.93, 1, Math.PI / 2);
    for (const s of [-1, 1]) put(body, new T.BoxGeometry(0.05, 0.14, 0.025), '#0b7a72', s * 0.2, 0.61, 0.285, 1, 1, 1, -0.2, s * 0.6, s * 0.1);

    const paw = new Builder();
    put(paw, ball(0.14, 12, 9), PINK, 0, 0, 0, 1.05, 0.95, 0.65);
    for (let i = -1; i <= 1; i++) {
      put(paw, ball(0.055, 7, 5), PINK, i * 0.085, 0.12 - Math.abs(i) * 0.015, 0.01, 0.85, 1.25, 0.8, 0, 0, -i * 0.35);
      put(paw, new T.ConeGeometry(0.022, 0.07, 4), '#fff2e6', i * 0.11, 0.205 - Math.abs(i) * 0.025, 0.015, 1, 1, 1, 0, 0, -i * 0.4);
    }
    put(paw, ball(0.06, 8, 6), PINK2, 0, -0.01, 0.075, 1.2, 1, 0.4);
    const foot = new Builder();
    put(foot, ball(0.13, 10, 7), PINK, 0, 0, 0.03, 0.95, 0.55, 1.25);
    for (let i = -1; i <= 1; i++) put(foot, ball(0.04, 6, 4), PINK2, i * 0.07, -0.012, 0.185, 1, 0.75, 1);

    // hats sit on the crown of the head (y = 1.05)
    const hats = [];
    const hat = (fn) => { const B = new Builder(); fn(B); hats.push(geoFrom(B)); };
    hat((B) => { // straw hat
      put(B, lathe([[0.001, 0.015], [0.44, -0.01], [0.45, 0.015], [0.24, 0.05], [0.21, 0.17], [0.13, 0.21], [0.001, 0.22]], 18), '#e8c271', 0, 1.02, 0, 1, 1, 1, -0.12);
      put(B, new T.TorusGeometry(0.228, 0.03, 5, 20), '#b0304a', 0, 1.085, -0.004, 1, 1, 1, Math.PI / 2 - 0.12);
    });
    hat((B) => { // beret
      put(B, ball(0.29, 16, 10), '#b81e44', 0.07, 1.085, -0.02, 1.05, 0.42, 1, 0, 0, -0.22);
      put(B, cyl(0.025, 0.02, 0.09, 6), '#7a0f28', 0.1, 1.21, -0.02, 1, 1, 1, 0, 0, -0.3);
    });
    hat((B) => { // miner helmet with lamp
      put(B, ball(0.29, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#f2b92c', 0, 0.99, 0, 1, 0.95, 1, -0.12);
      put(B, new T.TorusGeometry(0.29, 0.028, 5, 22), '#c98a14', 0, 0.99, 0, 1, 1, 1, Math.PI / 2 - 0.12);
      put(B, cyl(0.085, 0.085, 0.09, 12), '#59606a', 0, 1.14, 0.27, 1, 1, 1, Math.PI / 2 - 0.25);
      put(B, ball(0.062, 10, 6), '#fff6c0', 0, 1.155, 0.31, 1, 1, 0.5, -0.25, 0, 0, 1);
    });
    hat((B) => { // knit cap with pompom
      put(B, ball(0.285, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#2f62c8', 0, 0.98, 0, 1, 1.05, 1);
      put(B, new T.TorusGeometry(0.278, 0.05, 6, 22), '#f7dfe1', 0, 1.0, 0, 1, 1, 1, Math.PI / 2);
      put(B, new T.TorusGeometry(0.21, 0.022, 5, 20), '#f7dfe1', 0, 1.175, 0, 1, 1, 1, Math.PI / 2);
      put(B, new T.IcosahedronGeometry(0.1, 1), '#fff6f5', 0, 1.31, 0);
    });
    hat((B) => { // big ribbon bow
      for (const s of [-1, 1]) {
        put(B, ball(0.15, 12, 8), '#ff5f93', s * 0.165, 1.13, 0.05, 1.15, 0.78, 0.45, 0, 0, s * 0.4);
        put(B, ball(0.075, 8, 6), '#c2285c', s * 0.14, 1.12, 0.1, 1.1, 0.6, 0.4, 0, 0, s * 0.4);
      }
      put(B, ball(0.07, 10, 8), '#ff86ad', 0, 1.11, 0.09, 1, 1.1, 0.8);
      // matching neck ribbon
      put(B, new T.TorusGeometry(0.335, 0.03, 3, 18), '#ff5f93', 0, 0.64, 0, 1, 0.93, 1, Math.PI / 2);
    });
    hat((B) => { // top hat
      put(B, cyl(0.29, 0.29, 0.035, 20), '#2b1a3a', -0.04, 1.075, 0, 1, 1, 1, 0, 0, 0.14);
      put(B, cyl(0.2, 0.18, 0.3, 18), '#2b1a3a', -0.065, 1.23, 0, 1, 1, 1, 0, 0, 0.14);
      put(B, cyl(0.188, 0.185, 0.07, 18), '#0fa89d', -0.047, 1.12, 0, 1, 1, 1, 0, 0, 0.14);
    });
    hat((B) => { // head scarf
      put(B, ball(0.305, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), '#d9522f', 0, 0.83, -0.015, 1.03, 1, 1.02, -0.28);
      put(B, new T.ConeGeometry(0.13, 0.26, 4), '#d9522f', 0, 0.87, -0.34, 1, 1, 0.3, -0.5, 0, Math.PI);
      for (const s of [-1, 1]) put(B, new T.ConeGeometry(0.06, 0.18, 6), '#b83a1e', s * 0.07, 1.13, -0.26, 1, 1, 0.5, -0.5, 0, -s * 1.0);
      for (let i = 0; i < 7; i++) { const a = -1.5 + i * 0.5; put(B, ball(0.025, 6, 4), '#ffe3b0', Math.sin(a) * 0.25, 1.068, Math.cos(a) * 0.23 - 0.02, 1, 0.6, 1); }
    });
    hat((B) => { // little crown
      put(B, cyl(0.17, 0.17, 0.09, 20, true), '#ffcb45', 0.03, 1.115, 0, 1, 1, 1, 0, 0, -0.12);
      put(B, cyl(0.155, 0.155, 0.09, 20, true), '#a87412', 0.03, 1.115, 0, -1, 1, 1, 0, 0, 0.12);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        put(B, new T.ConeGeometry(0.055, 0.14, 5), '#ffcb45', 0.04 + Math.sin(a) * 0.16, 1.215 - Math.sin(a) * 0.019, Math.cos(a) * 0.16);
        put(B, ball(0.027, 6, 4), i % 2 ? '#e3174b' : '#2f8fe8', 0.03 + Math.sin(a) * 0.175, 1.115 - Math.sin(a) * 0.02, Math.cos(a) * 0.175, 1, 1, 1, 0, 0, 0, 0.5);
      }
    });

    const mat = moleMaterial(0.55), flat = moleMaterial(0.25);
    const g = new T.Group(); g.name = 'moles';
    const im = (geo, m, n) => { const x = new T.InstancedMesh(geo, m, n); x.instanceMatrix.setUsage(T.DynamicDrawUsage); x.count = 0; x.frustumCulled = false; x.visible = false; g.add(x); return x; };
    moles.body = im(geoFrom(body), mat, MAXM);
    moles.paw = im(geoFrom(paw), flat, MAXM * 2);
    moles.foot = im(geoFrom(foot), flat, MAXM * 2);
    moles.hats = hats.map((h) => im(h, flat, MAXM));
    const blob = new T.CircleGeometry(0.46, 18); blob.rotateX(-Math.PI / 2);
    moles.shadow = im(blob, new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26, depthWrite: false }), MAXM);
    moles.group = g; moles.ready = true;
  }
  const _base = new T.Matrix4(), _loc = new T.Matrix4(), _out = new T.Matrix4(), _bm = new T.Matrix4(), _one = V3(1, 1, 1);
  function local(out, base, x, y, z, rx, ry, rz) {
    _e.set(rx, ry, rz); _q.setFromEuler(_e);
    _loc.compose(_p.set(x, y, z), _q, _one);
    return out.multiplyMatrices(base, _loc);
  }
  Shop.moles = function (list) {
    if (!moles.ready) initMoles();
    const n = Math.min(MAXM, list ? list.length : 0);
    const hc = [0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const m = list[i];
      const w = m.walk || 0, s = Math.sin(w), moving = m.walk ? 1 : 0;
      _e.set(0, m.ry || 0, 0); _q.setFromEuler(_e);
      _base.compose(_p.set(m.x, m.y, m.z), _q, _one);
      moles.shadow.setMatrixAt(i, local(_out, _base, 0, 0.012, 0, 0, 0, 0));
      // waddle
      local(_bm, _base, s * 0.035, Math.abs(Math.cos(w)) * 0.06 * moving, 0, (m.carrying ? -0.08 : 0.05) * moving, 0, -s * 0.11);
      moles.body.setMatrixAt(i, _bm);
      for (let k = 0; k < 2; k++) {
        const d = k ? 1 : -1;
        moles.foot.setMatrixAt(i * 2 + k, local(_out, _base, d * 0.19, 0.07 + Math.max(0, d * s) * 0.09 * moving, 0.2 + d * Math.cos(w) * 0.11 * moving, -Math.max(0, d * s) * 0.3, d * 0.22, 0));
        if (m.carrying) local(_out, _bm, d * 0.43, 1.04 + Math.sin(w * 2) * 0.012, 0.2, -0.15, -d * 0.35, d * 0.28);
        else local(_out, _bm, d * 0.4, 0.46, 0.2 + d * s * 0.08, 0.5 - d * s * 0.3, d * 0.55, -d * 2.45);
        moles.paw.setMatrixAt(i * 2 + k, _out);
      }
      const h = ((m.hat | 0) % 8 + 8) % 8;
      moles.hats[h].setMatrixAt(hc[h]++, _bm);
    }
    const flush = (x, c) => { x.count = c; x.visible = c > 0; x.instanceMatrix.needsUpdate = true; };
    flush(moles.body, n); flush(moles.shadow, n); flush(moles.paw, n * 2); flush(moles.foot, n * 2);
    moles.hats.forEach((h, i) => flush(h, hc[i]));
  };

  // ---------------------------------------------------------------- idle animation
  Shop.update = function (t, dt) {
    if (!S.group) return;
    S.time = t;
    if (S.halo) S.halo.material.uniforms.time.value = t;
    if (S.air) S.air.material.uniforms.time.value = t;
    if (S.dust) {
      S.dust.material.uniforms.time.value = t;
      const a = S.dust.geometry.attributes.position, arr = a.array, base = S.dust.userData.base;
      const span = Math.max(2, S.L.H - 0.6);
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] = base[i] + Math.sin(t * 0.09 + i) * 0.45;
        arr[i + 1] = 0.6 + ((((base[i + 1] - 0.6 + t * (0.025 + (i % 7) * 0.006)) % span) + span) % span);
        arr[i + 2] = base[i + 2] + Math.cos(t * 0.07 + i * 1.7) * 0.3;
      }
      a.needsUpdate = true;
    }
    if (S.crates[1]) S.crates[1].material.uniforms.time.value = t;
    for (const o of S.group.children) if (o.userData.lamp) o.intensity = o.userData.base * (1 + 0.05 * Math.sin(t * 0.7 + o.position.x));
    for (let i = 0; i < S.cells.length; i++) if (S.cells[i].hot) paintFx(i, t);
  };

  // debugging aid
  Shop._group = () => S.group;
})();
