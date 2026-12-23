// Procedural RAW mineral specimen generator. Freestanding C++17 -> wasm32. No libc / libm / STL.
// ABI: dev/CRYSTALS.md (29 habits, 7 floats per vertex: position, normal, m=matrix).
// Only gem_build and gem_traits are external.
//
// Rule that keeps detail 0 and 1 the same stone: every random number that affects
// shape is drawn in the same order whatever the detail; detail only changes
// tessellation, edge bevels and normal-only surface texture.

#pragma clang attribute push(__attribute__((no_builtin)), apply_to = function)

namespace {

// ---------------------------------------------------------------- math
constexpr float PI = 3.14159265358979f;
constexpr float TAU = 6.28318530717959f;

static inline float sq(float x) { return __builtin_sqrtf(x > 0.f ? x : 0.f); }
static inline float flr(float x) { return __builtin_floorf(x); }
static inline float fab(float x) { return x < 0.f ? -x : x; }
static inline float mn(float a, float b) { return a < b ? a : b; }
static inline float mx(float a, float b) { return a > b ? a : b; }
static inline float clamp01(float x) { return mn(1.f, mx(0.f, x)); }
static float sn(float x) {
  x -= TAU * flr(x / TAU + 0.5f);
  if (x > PI * 0.5f) x = PI - x;
  else if (x < -PI * 0.5f) x = -PI - x;
  float x2 = x * x;
  return x * (1.f + x2 * (-1.f / 6.f + x2 * (1.f / 120.f + x2 * (-1.f / 5040.f + x2 * (1.f / 362880.f)))));
}
static float cs(float x) { return sn(x + PI * 0.5f); }

struct V { float x, y, z; };
static inline V v3(float x, float y, float z) { return V{x, y, z}; }
static inline V operator+(V a, V b) { return V{a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return V{a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator*(V a, float s) { return V{a.x * s, a.y * s, a.z * s}; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return V{a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float len(V a) { return sq(dot(a, a)); }
static inline V norm(V a) { float l = len(a); return l > 1e-20f ? a * (1.f / l) : V{0.f, 1.f, 0.f}; }

// ---------------------------------------------------------------- random
static unsigned mix(unsigned x) {
  x ^= x >> 16; x *= 0x7feb352du;
  x ^= x >> 15; x *= 0x846ca68bu;
  x ^= x >> 16; return x;
}
struct Rng {
  unsigned s;
  unsigned u() { s += 0x9e3779b9u; return mix(s); }
  float f() { return (float)(u() >> 8) * (1.f / 16777216.f); }  // [0,1)
  float range(float a, float b) { return a + (b - a) * f(); }
  float sym(float a) { return (f() * 2.f - 1.f) * a; }
  bool chance(float p) { return f() < p; }
  V dir() {
    float y = sym(1.f), a = f() * TAU, r = sq(1.f - y * y);
    return v3(r * cs(a), y, r * sn(a));
  }
};

static float lattice(int x, int y, int z, unsigned s) {
  unsigned h = mix(s ^ (unsigned)x * 0x8da6b343u ^ (unsigned)y * 0xd8163841u ^ (unsigned)z * 0xcb1ab31fu);
  return (float)(h >> 8) * (2.f / 16777216.f) - 1.f;
}
static float noise(V p, unsigned s) {
  float fx = flr(p.x), fy = flr(p.y), fz = flr(p.z);
  int x = (int)fx, y = (int)fy, z = (int)fz;
  float a = p.x - fx, b = p.y - fy, c = p.z - fz;
  a = a * a * (3.f - 2.f * a); b = b * b * (3.f - 2.f * b); c = c * c * (3.f - 2.f * c);
  float r[2];
  for (int k = 0; k < 2; k++) {
    float x0 = lattice(x, y, z + k, s), x1 = lattice(x + 1, y, z + k, s);
    float x2 = lattice(x, y + 1, z + k, s), x3 = lattice(x + 1, y + 1, z + k, s);
    float e = x0 + (x1 - x0) * a, g = x2 + (x3 - x2) * a;
    r[k] = e + (g - e) * b;
  }
  return r[0] + (r[1] - r[0]) * c;
}

// ---------------------------------------------------------------- convex polyhedra
constexpr int MAXPL = 220;
constexpr int MAXPV = 72;
struct Plane { V n; float d; };
struct Hull {
  int np;
  Plane pl[MAXPL];
  int nv[MAXPL];
  V v[MAXPL][MAXPV];
  void clear() { np = 0; }
  void add(V n, float d) { if (np < MAXPL) { pl[np].n = norm(n); pl[np].d = d; np++; } }
};
static Hull gHull;

static void buildHull(Hull& h) {
  static V a[MAXPV], b[MAXPV];
  for (int i = 0; i < h.np; i++) {
    V n = h.pl[i].n;
    V t = norm(cross(n, fab(n.y) < 0.9f ? v3(0, 1, 0) : v3(1, 0, 0)));
    V s = cross(n, t);
    V o = n * h.pl[i].d;
    a[0] = o + t * -8.f + s * -8.f; a[1] = o + t * 8.f + s * -8.f;
    a[2] = o + t * 8.f + s * 8.f;   a[3] = o + t * -8.f + s * 8.f;
    int na = 4;
    for (int j = 0; j < h.np && na >= 3; j++) {
      if (j == i) continue;
      V m = h.pl[j].n;
      float d = h.pl[j].d;
      // identical planes: keep only the first
      if (dot(m, n) > 0.99999f && fab(d - h.pl[i].d) < 1e-4f) { if (j < i) na = 0; continue; }
      int nb = 0;
      bool cut = false;
      for (int k = 0; k < na; k++) {
        V p = a[k], q = a[(k + 1) % na];
        float dp = dot(m, p) - d, dq = dot(m, q) - d;
        if (dp <= 1e-6f) { if (nb < MAXPV) b[nb++] = p; }
        else cut = true;
        if ((dp < -1e-6f && dq > 1e-6f) || (dp > 1e-6f && dq < -1e-6f)) {
          if (nb < MAXPV) b[nb++] = p + (q - p) * (dp / (dp - dq));
        }
      }
      if (cut) { for (int k = 0; k < nb; k++) a[k] = b[k]; na = nb; }
    }
    // weld near-duplicate corners
    int m = 0;
    for (int k = 0; k < na; k++) {
      if (m && len(a[k] - h.v[i][m - 1]) < 2e-4f) continue;
      h.v[i][m++] = a[k];
    }
    while (m > 1 && len(h.v[i][m - 1] - h.v[i][0]) < 2e-4f) m--;
    h.nv[i] = m >= 3 ? m : 0;
  }
}
static int hullTris(const Hull& h) {
  int t = 0;
  for (int i = 0; i < h.np; i++) if (h.nv[i] >= 3) t += h.nv[i] - 2;
  return t;
}
static float support(const Hull& h, V n) {
  float s = -1e9f;
  for (int i = 0; i < h.np; i++)
    for (int k = 0; k < h.nv[i]; k++) s = mx(s, dot(n, h.v[i][k]));
  return s;
}
// shave random corners (natural chips)
static void chips(Hull& h, Rng& r, int count, float lo, float hi) {
  buildHull(h);
  V n[4]; float d[4];
  if (count > 4) count = 4;
  for (int i = 0; i < count; i++) { n[i] = r.dir(); d[i] = r.range(lo, hi); }
  for (int i = 0; i < count; i++) h.add(n[i], support(h, n[i]) * d[i]);
}
// bevel edges. maxEdges<0: all
static void bevel(Hull& h, float w, float minLen, int maxEdges) {
  static Plane add[MAXPL];
  static float score[MAXPL];
  int na = 0;
  int base = h.np;
  for (int i = 0; i < base; i++) {
    int m = h.nv[i];
    for (int k = 0; k < m; k++) {
      V p = h.v[i][k], q = h.v[i][(k + 1) % m];
      float L = len(q - p);
      if (L < minLen) continue;
      for (int j = i + 1; j < base; j++) {
        if (h.nv[j] < 3) continue;
        const Plane& o = h.pl[j];
        if (fab(dot(o.n, p) - o.d) > 3e-4f || fab(dot(o.n, q) - o.d) > 3e-4f) continue;
        if (dot(o.n, h.pl[i].n) > 0.97f) break;
        V nb = norm(o.n + h.pl[i].n);
        float c = dot(nb, h.pl[i].n);
        if (na < MAXPL) {
          add[na].n = nb;
          add[na].d = dot(nb, (p + q) * 0.5f) - w * sq(1.f - c * c);
          score[na] = L;
          na++;
        }
        break;
      }
    }
  }
  int take = maxEdges < 0 || maxEdges > na ? na : maxEdges;
  for (int t = 0; t < take; t++) {
    int best = 0;
    for (int i = 1; i < na; i++) if (score[i] > score[best]) best = i;
    score[best] = -1.f;
    h.add(add[best].n, add[best].d);
  }
}

// ---------------------------------------------------------------- shared helpers
static V around(float az, float elev) { return v3(cs(elev) * cs(az), sn(elev), cs(elev) * sn(az)); }

struct Xf { V x, y, z, t; float s; };
static V side(V y) { return norm(cross(y, fab(y.z) < 0.8f ? v3(0, 0, 1) : v3(1, 0, 0))); }
// local y axis leaning by `lean` toward azimuth `az`, spun by `spin`
static Xf place(float lean, float az, float spin, float s, V t) {
  V y = v3(sn(lean) * cs(az), cs(lean), sn(lean) * sn(az));
  V x0 = side(y);
  V z0 = cross(x0, y);
  V x = x0 * cs(spin) + z0 * sn(spin);
  V z = cross(x, y);
  return Xf{x, y, z, t, s};
}
static V rot(const Xf& f, V p) { return f.x * p.x + f.y * p.y + f.z * p.z; }
static V xf(const Xf& f, V p) { return rot(f, p * f.s) + f.t; }

// ---------------------------------------------------------------- output
static float* gOut;
static int gCount, gMax, gDetail;
static V gCentre;
static float gScale;
static unsigned gTexSeed;

static void put(V p, V n, float m) {
  float* o = gOut + gCount * 7;
  V q = (p - gCentre) * gScale;
  o[0] = q.x; o[1] = q.y; o[2] = q.z; o[3] = n.x; o[4] = n.y; o[5] = n.z; o[6] = m;
  gCount++;
}
// CCW triangle; per-vertex normals are pulled toward the face normal if they disagree.
static void tri(V a, V b, V c, V na, V nb, V nc, float m = 0.f) {
  if (gCount + 3 > gMax) return;
  V fn = cross(b - a, c - a);
  float l = len(fn);
  if (l < 2e-7f) return;
  fn = fn * (1.f / l);
  V n[3] = {na, nb, nc};
  for (int i = 0; i < 3; i++) {
    float d = dot(n[i], fn);
    if (d < 0.25f) n[i] = norm(n[i] + fn * (0.3f - d));
    if (dot(n[i], fn) <= 0.05f) n[i] = fn;
  }
  put(a, n[0], m); put(b, n[1], m); put(c, n[2], m);
}

// bounding box / radius of the reference (detail independent) geometry
constexpr int MAXREF = 2400;
static V gRef[MAXREF];
static int gRefN;
static void ref(V p) { if (gRefN < MAXREF) gRef[gRefN++] = p; }
// coarseMin: lower bound on the radius of the first coarseN points
static void fit(float target, int coarseN = 0, float coarseMin = 0.f) {
  V lo = v3(1e9f, 1e9f, 1e9f), hi = v3(-1e9f, -1e9f, -1e9f);
  for (int i = 0; i < gRefN; i++) {
    V p = gRef[i];
    lo = v3(mn(lo.x, p.x), mn(lo.y, p.y), mn(lo.z, p.z));
    hi = v3(mx(hi.x, p.x), mx(hi.y, p.y), mx(hi.z, p.z));
  }
  gCentre = (lo + hi) * 0.5f;
  float r = 1e-6f;
  for (int i = 0; i < gRefN; i++) r = mx(r, len(gRef[i] - gCentre));
  gScale = target / r;
  float c = 1e-6f;
  for (int i = 0; i < coarseN; i++) c = mx(c, len(gRef[i] - gCentre));
  if (coarseN && c * gScale < coarseMin) gScale = coarseMin / c;
}

static V icoVert(int i) {
  const float a = 0.525731112f, b = 0.850650808f;
  static const signed char t[12][3] = {{-1,2,0},{1,2,0},{-1,-2,0},{1,-2,0},{0,-1,2},{0,1,2},{0,-1,-2},{0,1,-2},{2,0,-1},{2,0,1},{-2,0,-1},{-2,0,1}};
  float c[3];
  for (int k = 0; k < 3; k++) c[k] = t[i][k] == 0 ? 0.f : (t[i][k] == 1 ? a : t[i][k] == -1 ? -a : t[i][k] == 2 ? b : -b);
  return v3(c[0], c[1], c[2]);
}
static const unsigned char ICO[20][3] = {
  {0,11,5},{0,5,1},{0,1,7},{0,7,10},{0,10,11},{1,5,9},{5,11,4},{11,10,2},{10,7,6},{7,1,8},
  {3,9,4},{3,4,2},{3,2,6},{3,6,8},{3,8,9},{4,9,5},{2,4,11},{6,2,10},{8,6,7},{9,8,1}};

// ---------------------------------------------------------------- smooth polished stones (tumble, palm, sphere)
struct Blob {
  int kind;
  unsigned s1, s2;
  V axes, asym, off;
  int nflat;
  V flatN[5];
  float flatH[5];
};
static Blob gBlob;

static V blobPoint(V d) {
  const Blob& b = gBlob;
  V q = d + b.off;
  float r = 1.f;
  if (b.kind == 24) {
    r = 1.f + 0.17f * noise(q * 1.15f, b.s1) + 0.07f * noise(q * 2.2f, b.s2) + 0.1f * dot(d, b.asym);
    // tumbling facets: soft minimum against a few planes
    for (int i = 0; i < b.nflat; i++) {
      float c = dot(d, b.flatN[i]);
      if (c < 0.3f) continue;
      float t = b.flatH[i] / c;
      float k = 0.14f, h = clamp01(0.5f + 0.5f * (t - r) / k);
      r = t + (r - t) * h - k * h * (1.f - h);
    }
  } else if (b.kind == 25) {
    r = 1.f + 0.045f * noise(q * 1.2f, b.s1) + 0.035f * dot(d, b.asym) * d.y;
  } else {
    r = 1.f + 0.008f * noise(q * 1.7f, b.s1);
  }
  V p = v3(d.x * r * b.axes.x, d.y * r * b.axes.y, d.z * r * b.axes.z);
  if (b.kind == 25) {  // fuller faces and shoulders than a plain ellipsoid
    p.z *= 1.3f - 0.3f * d.z * d.z;
    p.x *= 1.f + 0.12f * d.y * d.y * (1.f - d.y * d.y) * 2.f;
  }
  return p;
}
static V blobNormal(V d) {
  if (gBlob.kind == 26) return d;
  V t = side(d);
  V s = cross(d, t);
  const float e = 0.09f;  // one-sided differences: cheap and smooth enough
  V p = blobPoint(d);
  V n = norm(cross(blobPoint(norm(d + t * e)) - p, blobPoint(norm(d + s * e)) - p));
  return dot(n, d) < 0.f ? n * -1.f : n;
}

// Reference points: the f=6 grid, the points shared with the f=3 game mesh first.
static int icoRefs(const Xf& x) {
  int coarse = 0;
  for (int phase = 0; phase < 2; phase++) {
    for (int t = 0; t < 20; t++) {
      V a = icoVert(ICO[t][0]), b = icoVert(ICO[t][1]), c = icoVert(ICO[t][2]);
      for (int i = 0; i <= 6; i++)
        for (int j = 0; j <= i; j++) {
          bool even = !(i & 1) && !(j & 1);
          if (even != (phase == 0)) continue;
          ref(rot(x, blobPoint(norm(a * (float)(6 - i) + b * (float)(i - j) + c * (float)j))));
        }
    }
    if (!phase) coarse = gRefN;
  }
  return coarse;
}

static void icoSphere(int f, const Xf& x) {
  static V P[91], N[91];  // (12+1)(12+2)/2
  for (int t = 0; t < 20; t++) {
    V a = icoVert(ICO[t][0]), b = icoVert(ICO[t][1]), c = icoVert(ICO[t][2]);
    int k = 0;
    for (int i = 0; i <= f; i++) {
      for (int j = 0; j <= i; j++, k++) {
        V d = norm(a * (float)(f - i) + b * (float)(i - j) + c * (float)j);
        P[k] = rot(x, blobPoint(d));
        N[k] = rot(x, blobNormal(d));
      }
    }
    for (int i = 0; i < f; i++) {
      int r0 = i * (i + 1) / 2, r1 = (i + 1) * (i + 2) / 2;
      for (int j = 0; j <= i; j++) {
        tri(P[r0 + j], P[r1 + j], P[r1 + j + 1], N[r0 + j], N[r1 + j], N[r1 + j + 1]);
        if (j < i) tri(P[r0 + j], P[r1 + j + 1], P[r0 + j + 1], N[r0 + j], N[r1 + j + 1], N[r0 + j + 1]);
      }
    }
  }
}

static void blob(Rng& r, int kind) {
  Blob& b = gBlob;
  b.kind = kind;
  b.s1 = r.u(); b.s2 = r.u();
  b.off = r.dir() * 3.f;
  b.asym = r.dir();
  b.nflat = 0;
  Xf x;
  if (kind == 24) {
    b.axes = v3(1.f, r.range(0.6f, 0.78f), r.range(0.68f, 0.86f));
    b.nflat = 2 + (int)(r.f() * 3);
    for (int i = 0; i < b.nflat; i++) { b.flatN[i] = r.dir(); b.flatH[i] = r.range(0.72f, 0.92f); }
    x = place(r.sym(0.22f), r.f() * TAU, r.f() * TAU, 1.f, v3(0, 0, 0));
  } else if (kind == 25) {  // upright, wide face toward +Z
    b.axes = v3(r.range(0.68f, 0.78f), 1.f, r.range(0.35f, 0.4f));
    float lean = r.sym(0.14f);
    x = Xf{v3(cs(lean), -sn(lean), 0), v3(sn(lean), cs(lean), 0), v3(0, 0, 1), v3(0, 0, 0), 1.f};
  } else {
    b.axes = v3(1.f, 1.f, 1.f);
    x = place(r.sym(0.6f), r.f() * TAU, r.f() * TAU, 1.f, v3(0, 0, 0));
  }
  int coarse = icoRefs(x);
  fit(0.962f, coarse, 0.908f);
  icoSphere(gDetail ? 12 : 3, x);
}

// ---------------------------------------------------------------- triangle store (specimens)
enum Tex { TEX_NONE, TEX_HSTRIA, TEX_VSTRIA, TEX_GRAIN, TEX_STEP, TEX_DOME };
struct Tri {
  V a, b, c, na, nb, nc;
  V axis;     // striation axis, or dome centre
  float rad;  // dome radius
  unsigned char tex, mat, rough;
};
constexpr int MAXTRI = 2600;
static Tri gTri[MAXTRI];
static int gTriN, gBase;  // gBase: triangles of the detail-0 mesh (drives all budget decisions)

// current surface state used while adding triangles
static int gTexCur, gMat, gRough;
static V gAxis;
static void surface(int tex, int mat, V axis) { gTexCur = tex; gMat = mat; gAxis = axis; gRough = mat; }

static bool fits(int tris) {
  if (gBase + tris > 180) return false;
  gBase += tris;
  return true;
}

static Tri* push(V a, V b, V c) {
  if (gTriN >= MAXTRI || len(cross(b - a, c - a)) < 2e-6f) return nullptr;
  Tri& t = gTri[gTriN++];
  t.a = a; t.b = b; t.c = c;
  t.na = t.nb = t.nc = norm(cross(b - a, c - a));
  t.axis = gAxis; t.rad = 0.f;
  t.tex = (unsigned char)gTexCur; t.mat = (unsigned char)gMat; t.rough = (unsigned char)gRough;
  return &t;
}
static void face(V a, V b, V c) {
  if (push(a, b, c)) { ref(a); ref(b); ref(c); }
}

// ---------------------------------------------------------------- lofted shapes
// A ring is a closed loop around the local y axis, ordered x -> z. Stitching rings
// along any profile (up, inward, down) keeps every face wound outward.
constexpr int MAXSEC = 48;
struct Loop { int n; V p[MAXSEC]; };
static bool gSharp;  // suppress inspector chamfers (already-dense shapes)

// round section of n points with radius jitter
static void ngon(Loop& l, Rng& r, int n, float rx, float rz, float jit, float y) {
  l.n = n;
  for (int i = 0; i < n; i++) {
    float a = (i + r.sym(jit * 0.8f)) * TAU / n;
    float k = 1.f + r.sym(jit);
    l.p[i] = v3(cs(a) * rx * k, y, sn(a) * rz * k);
  }
}
// copy of a ring, scaled and moved, each corner's height jittered
static void shift(Loop& o, const Loop& a, Rng& r, float scale, float y, float yj, float ox = 0.f, float oz = 0.f) {
  o.n = a.n;
  for (int i = 0; i < a.n; i++)
    o.p[i] = v3(a.p[i].x * scale + ox, y + (yj > 0.f ? r.sym(yj) : 0.f), a.p[i].z * scale + oz);
}
// inspector only: shave every lengthwise edge a little
static void chamfer(Loop& o, const Loop& a, const Xf& f) {
  if (!gDetail || gSharp || a.n * 2 > MAXSEC) {
    o.n = a.n;
    for (int i = 0; i < a.n; i++) o.p[i] = xf(f, a.p[i]);
    return;
  }
  o.n = a.n * 2;
  for (int i = 0; i < a.n; i++) {
    V p = a.p[i], prev = a.p[(i + a.n - 1) % a.n], next = a.p[(i + 1) % a.n];
    o.p[i * 2] = xf(f, p + (prev - p) * 0.08f);
    o.p[i * 2 + 1] = xf(f, p + (next - p) * 0.08f);
  }
}
static void stitch(const Loop& a, const Loop& b, const Xf& f) {
  static Loop A, B;
  chamfer(A, a, f);
  chamfer(B, b, f);
  for (int i = 0; i < A.n; i++) {
    int j = (i + 1) % A.n;
    face(A.p[i], B.p[i], B.p[j]);
    face(A.p[i], B.p[j], A.p[j]);
  }
}
static void pointTop(const Loop& a, V apex, const Xf& f) {
  static Loop A;
  chamfer(A, a, f);
  V t = xf(f, apex);
  for (int i = 0; i < A.n; i++) face(A.p[i], t, A.p[(i + 1) % A.n]);
}
static void pointBottom(const Loop& a, V apex, const Xf& f) {
  static Loop A;
  chamfer(A, a, f);
  V t = xf(f, apex);
  for (int i = 0; i < A.n; i++) face(t, A.p[i], A.p[(i + 1) % A.n]);
}
// flat polygon caps (n-2 triangles)
static void capTop(const Loop& a, const Xf& f) {
  static Loop A;
  chamfer(A, a, f);
  for (int i = 1; i + 1 < A.n; i++) face(A.p[0], A.p[i + 1], A.p[i]);
}
static void capBottom(const Loop& a, const Xf& f) {
  static Loop A;
  chamfer(A, a, f);
  for (int i = 1; i + 1 < A.n; i++) face(A.p[0], A.p[i], A.p[i + 1]);
}

// ---------------------------------------------------------------- common crystals
// An n-sided point growing from f.t along f.y; no hidden base unless asked.
static bool pointXtal(Rng& r, const Xf& f, int sides, float rad, float length, float tip, bool base, float chipP) {
  static Loop L0, L1, L2;
  ngon(L0, r, sides, rad * r.range(0.85f, 1.f), rad * r.range(0.8f, 1.f), 0.14f, 0.f);
  shift(L1, L0, r, r.range(1.f, 1.12f), length, tip * 0.22f);
  float ox = r.sym(rad * 0.3f), oz = r.sym(rad * 0.3f);
  bool chipped = r.chance(chipP);
  float cut = r.range(0.45f, 0.7f);
  shift(L2, L1, r, 1.f - cut, length + tip * cut, tip * 0.14f, ox * cut, oz * cut);
  int cost = sides * 3 + (chipped ? sides * 2 - 2 : 0) + (base ? sides - 2 : 0);
  if (!fits(cost)) return false;
  surface(TEX_HSTRIA, 0, f.y);
  stitch(L0, L1, f);
  if (chipped) {
    stitch(L1, L2, f);
    capTop(L2, f);
  } else {
    pointTop(L1, v3(ox, length + tip, oz), f);
  }
  if (base) capBottom(L0, f);
  return true;
}

// convex crystal from the planes in gHull (local space)
static bool commit(const Xf& f) {
  Hull& h = gHull;
  for (int i = 0; i < h.np; i++) {
    V n = rot(f, h.pl[i].n);
    h.pl[i].d = h.pl[i].d * f.s + dot(n, f.t);
    h.pl[i].n = n;
  }
  buildHull(h);
  if (!fits(hullTris(h))) return false;
  for (int i = 0; i < h.np; i++)
    for (int k = 0; k < h.nv[i]; k++) ref(h.v[i][k]);
  if (gDetail) {
    bevel(h, 0.022f * f.s, 0.09f * f.s, -1);
    buildHull(h);
  }
  for (int i = 0; i < h.np; i++)
    for (int k = 1; k + 1 < h.nv[i]; k++) push(h.v[i][0], h.v[i][k], h.v[i][k + 1]);
  return true;
}
static void box(Rng& r, float a, float b, float c, float jit, float skew) {
  gHull.clear();
  V nx = norm(v3(1, skew, 0)), ny = norm(v3(0, 1, skew)), nz = norm(v3(skew, 0, 1));
  gHull.add(nx + r.dir() * jit, a); gHull.add(nx * -1.f + r.dir() * jit, a);
  gHull.add(ny + r.dir() * jit, b); gHull.add(ny * -1.f + r.dir() * jit, b);
  gHull.add(nz + r.dir() * jit, c); gHull.add(nz * -1.f + r.dir() * jit, c);
}

// ---------------------------------------------------------------- host rock
static V gRockC;
static int gRockFrom, gRockTo;  // triangle range, for inspector druse
struct Cut { V n; float d; bool on; };
static Cut gCut;

// lumpy rock: displaced icosphere with f subdivisions (20*f*f triangles), flat shaded.
// With gCut on, everything past the plane is pressed flat onto it (a broken face).
static void rock(Rng& r, V c, float rx, float ry, float rz, int f, float lump) {
  unsigned s = r.u();
  Xf x = place(r.sym(0.3f), r.f() * TAU, r.f() * TAU, 1.f, c);
  if (!fits(20 * f * f)) return;
  gRockC = c;
  gRockFrom = gTriN;
  surface(TEX_NONE, 1, v3(0, 1, 0));
  for (int t = 0; t < 20; t++) {
    V a = icoVert(ICO[t][0]), b = icoVert(ICO[t][1]), e = icoVert(ICO[t][2]);
    V P[10];
    bool flat[10];
    int k = 0;
    for (int i = 0; i <= f; i++)
      for (int j = 0; j <= i; j++, k++) {
        V d = norm(a * (float)(f - i) + b * (float)(i - j) + e * (float)j);
        V q = rot(x, d);  // tumbled directions, ellipsoid stays level
        float m = 1.f + lump * noise(q * 1.8f, s) + lump * 0.6f * noise(q * 3.7f, s + 1);
        if (f == 1) m += lump * 0.8f * noise(q * 2.9f, s + 2);
        V p = c + v3(q.x * rx * m, q.y * ry * m, q.z * rz * m);
        flat[k] = false;
        if (gCut.on) {
          float over = dot(p, gCut.n) - gCut.d;
          if (over > 0.f) { p = p - gCut.n * over; flat[k] = true; }
        }
        P[k] = p;
      }
    for (int i = 0; i < f; i++) {
      int r0 = i * (i + 1) / 2, r1 = (i + 1) * (i + 2) / 2;
      for (int j = 0; j <= i; j++) {
        int i0 = r0 + j, i1 = r1 + j, i2 = r1 + j + 1;
        gMat = gRough = flat[i0] && flat[i1] && flat[i2] ? 0 : 1;
        face(P[i0], P[i1], P[i2]);
        if (j < i) {
          int i3 = r0 + j + 1;
          gMat = gRough = flat[i0] && flat[i2] && flat[i3] ? 0 : 1;
          face(P[i0], P[i2], P[i3]);
        }
      }
    }
  }
  gRockTo = gTriN;
}

// height of a rock's upper side at (x,z)
static float onRock(V c, float rx, float ry, float rz, float x, float z) {
  float u = (x - c.x) / rx, w = (z - c.z) / rz;
  return c.y + ry * sq(mx(0.05f, 1.f - u * u - w * w));
}

// ---------------------------------------------------------------- habits
static void cluster(Rng& r) {
  float rx = r.range(0.66f, 0.82f), rz = r.range(0.55f, 0.72f), ry = r.range(0.24f, 0.32f);
  rock(r, v3(0, 0, 0), rx, ry, rz, 1, 0.22f);
  // one rock of 20 tris leaves room for up to seven points
  int n = 4 + (int)(r.f() * 4);
  float az = r.f() * TAU;
  for (int i = 0; i < n; i++) {
    float a = az + i * 2.39996f + r.sym(0.3f);
    float k = i == 0 ? 0.f : r.range(0.3f, 0.62f);
    float lean = i == 0 ? r.sym(0.18f) : r.range(0.3f, 0.85f) * (0.5f + k);
    float rad = i == 0 ? r.range(0.23f, 0.3f) : r.range(0.12f, 0.19f);
    float L = i == 0 ? r.range(0.8f, 1.05f) : r.range(0.36f, 0.72f);
    Xf f = place(lean, a, r.f() * TAU, 1.f, v3(cs(a) * k * rx, ry * (i == 0 ? 0.3f : 0.4f), sn(a) * k * rz));
    pointXtal(r, f, 6, rad, L, rad * r.range(1.0f, 1.5f), false, 0.12f);
  }
}

static void point(Rng& r) {
  float rad = r.range(0.38f, 0.48f), L = r.range(0.85f, 1.15f), tip = rad * r.range(1.0f, 1.5f);
  Xf f = place(r.sym(0.16f), r.f() * TAU, r.f() * TAU, 1.f, v3(0, 0, 0));
  static Loop L0, L1, L2, LF;
  ngon(L0, r, 6, rad, rad * r.range(0.8f, 1.f), 0.12f, 0.f);
  shift(L1, L0, r, r.range(0.94f, 1.08f), L, tip * 0.25f);
  shift(LF, L0, r, 0.82f, -0.14f, 0.13f);  // broken foot
  float ox = r.sym(rad * 0.3f), oz = r.sym(rad * 0.3f);
  if (!fits(36)) return;
  surface(TEX_HSTRIA, 0, f.y);
  stitch(LF, L0, f);
  stitch(L0, L1, f);
  if (r.chance(0.15f)) {
    shift(L2, L1, r, 0.4f, L + tip * 0.6f, tip * 0.14f, ox, oz);
    if (fits(10)) { stitch(L1, L2, f); capTop(L2, f); }
  } else {
    pointTop(L1, v3(ox, L + tip, oz), f);
  }
  pointBottom(LF, v3(r.sym(0.12f), -0.14f - r.range(0.02f, 0.2f), r.sym(0.12f)), f);
  float pick = r.f();
  if (pick < 0.45f)  // rocky foot
    rock(r, v3(r.sym(0.1f), -0.12f, r.sym(0.1f)), rad * 1.35f, 0.22f, rad * 1.2f, 2, 0.25f);
  if (pick > 0.3f) {
    float a = r.f() * TAU;
    Xf g = place(r.range(0.35f, 0.7f), a, r.f() * TAU, 1.f, v3(cs(a) * rad * 0.75f, -0.08f, sn(a) * rad * 0.75f));
    pointXtal(r, g, 6, rad * r.range(0.3f, 0.48f), r.range(0.28f, 0.5f), rad * 0.5f, false, 0.1f);
  }
}

static bool doublePoint(Rng& r, const Xf& f, float rad, float half, float tip) {
  static Loop L0, L1;
  ngon(L0, r, 6, rad, rad * r.range(0.82f, 1.f), 0.13f, 0.f);
  shift(L1, L0, r, r.range(0.95f, 1.06f), half, tip * 0.25f);
  shift(L0, L0, r, 1.f, -half, tip * 0.25f);
  V top = v3(r.sym(rad * 0.3f), half + tip * r.range(0.85f, 1.15f), r.sym(rad * 0.3f));
  V bot = v3(r.sym(rad * 0.3f), -half - tip * r.range(0.8f, 1.15f), r.sym(rad * 0.3f));
  if (!fits(24)) return false;
  surface(TEX_HSTRIA, 0, f.y);
  stitch(L0, L1, f);
  pointTop(L1, top, f);
  pointBottom(L0, bot, f);
  return true;
}
static void doubled(Rng& r) {
  float rad = r.range(0.45f, 0.54f), half = r.range(0.22f, 0.45f), tip = rad * r.range(0.75f, 1.05f);
  Xf f = place(r.range(0.05f, 0.4f), r.f() * TAU, r.f() * TAU, 1.f, v3(0, 0, 0));
  doublePoint(r, f, rad, half, tip);
  int n = 1 + (r.chance(0.55f) ? 1 : 0);
  float a = r.f() * TAU;
  for (int i = 0; i < n; i++) {
    a += r.range(1.8f, 3.4f);
    Xf g = place(r.range(0.2f, 1.2f), r.f() * TAU, r.f() * TAU, r.range(0.36f, 0.56f), v3(cs(a) * rad * 0.95f, r.sym(half + 0.15f), sn(a) * rad * 0.95f));
    doublePoint(r, g, rad, half, tip);
  }
}

static void chunk(Rng& r) {
  float sy = r.range(0.66f, 0.92f), sz = r.range(0.66f, 0.92f);
  int n = 17 + (int)(r.f() * 7);
  float phase = r.f() * TAU;
  gHull.clear();
  for (int i = 0; i < n; i++) {
    float y = 1.f - (i + 0.5f) * 2.f / n;
    float a = i * 2.39996f + phase;
    V d = norm(v3(sq(1 - y * y) * cs(a), y, sq(1 - y * y) * sn(a)) + r.dir() * 0.38f);
    float e = sq(d.x * d.x + d.y * d.y * sy * sy + d.z * d.z * sz * sz);
    gHull.add(d, e * r.range(0.6f, 1.04f));
  }
  gHull.add(v3(1, 0, 0), 1.05f); gHull.add(v3(-1, 0, 0), 1.05f);
  gHull.add(v3(0, 1, 0), sy);    gHull.add(v3(0, -1, 0), sy);
  gHull.add(v3(0, 0, 1), sz);    gHull.add(v3(0, 0, -1), sz);
  buildHull(gHull);
  bevel(gHull, r.range(0.025f, 0.05f), 0.25f, 9);
  Xf f = place(r.sym(0.25f), r.f() * TAU, r.f() * TAU, 1.f, v3(0, 0, 0));
  surface(TEX_GRAIN, 0, f.y);
  gRough = 1;  // conchoidal ripples in the inspector
  commit(f);
}

// grape-like bump: a low dome shaded as part of a sphere
static void dome(Rng& r, V c, V axis, float rad) {
  V y = norm(axis), x = side(y);
  Xf f{x, y, cross(x, y), c, 1.f};
  float spin = r.f() * TAU;
  if (!fits(18)) return;
  V P[13];
  for (int i = 0; i < 6; i++) {
    float a = spin + i * TAU / 6, b = a + TAU / 12;
    P[i] = xf(f, v3(cs(a), -0.3f, sn(a)) * rad);
    P[6 + i] = xf(f, v3(cs(b) * 0.77f, 0.63f, sn(b) * 0.77f) * rad);
  }
  P[12] = c + y * rad;
  int from = gTriN;
  for (int i = 0; i < 6; i++) {
    int j = (i + 1) % 6;
    face(P[i], P[6 + i], P[j]);
    face(P[j], P[6 + i], P[6 + j]);
    face(P[6 + i], P[12], P[6 + j]);
  }
  for (int i = from; i < gTriN; i++) {
    Tri& t = gTri[i];
    t.tex = TEX_DOME; t.axis = c; t.rad = rad;
    t.na = norm(t.a - c); t.nb = norm(t.b - c); t.nc = norm(t.c - c);
  }
}
static void botryoidal(Rng& r) {
  float rx = r.range(0.78f, 0.92f), rz = r.range(0.6f, 0.76f), ry = r.range(0.32f, 0.42f);
  rock(r, v3(0, -0.14f, -0.04f), rx, ry, rz, 1, 0.2f);
  int n = 6 + (int)(r.f() * 3);
  float phase = r.f() * TAU;
  surface(TEX_DOME, 0, v3(0, 1, 0));
  for (int i = 0; i < n; i++) {
    float k = sq((i + 0.25f) / n);
    float a = phase + i * 2.39996f + r.sym(0.3f);
    float x = cs(a) * k * rx * 0.72f, z = sn(a) * k * rz * 0.72f;
    float rad = r.range(0.26f, 0.42f) * (1.f - 0.2f * k);
    V c = v3(x, onRock(v3(0, -0.14f, 0), rx, ry, rz, x, z) - rad * 0.08f, z);
    dome(r, c, v3(x * 0.9f, 1.f, z * 0.9f + 0.25f), rad);
  }
}

static void cubes(Rng& r) {
  float rx = r.range(0.62f, 0.8f), ry = r.range(0.2f, 0.3f), rz = r.range(0.55f, 0.7f);
  rock(r, v3(0, -0.3f, 0), rx, ry, rz, 2, 0.24f);
  int n = 2 + (int)(r.f() * 4);
  float a = r.f() * TAU;
  for (int i = 0; i < n; i++) {
    float s = i == 0 ? r.range(0.37f, 0.46f) : r.range(0.18f, 0.31f);
    a += r.range(1.6f, 2.8f);
    V t = i == 0 ? v3(r.sym(0.08f), s * 0.55f - 0.13f, r.sym(0.08f))
                 : v3(cs(a) * 0.48f, r.range(-0.1f, 0.22f), sn(a) * 0.42f);
    box(r, s, s * r.range(0.88f, 1.1f), s * r.range(0.9f, 1.1f), 0.012f, 0.f);
    if (r.chance(0.25f)) chips(gHull, r, 1, 0.88f, 0.94f);
    Xf f = place(r.range(0.f, i == 0 ? 0.45f : 0.8f), r.f() * TAU, r.f() * TAU, 1.f, t);
    surface(TEX_STEP, 0, f.y);
    commit(f);
  }
}

static void octahedron(Rng& r, float h) {
  gHull.clear();
  for (int i = 0; i < 8; i++) {
    V n = v3(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1);
    gHull.add(norm(n) + r.dir() * 0.025f, h * (1.f + r.sym(0.07f)));
  }
  float cut = r.range(0.84f, 0.93f);  // small truncations = stepped tips
  for (int i = 0; i < 6; i++) {
    V n = v3(0, 0, 0);
    float s = i & 1 ? 1.f : -1.f;
    if (i < 2) n.x = s; else if (i < 4) n.y = s; else n.z = s;
    gHull.add(n + r.dir() * 0.03f, h * 1.732f * (cut + r.sym(0.05f)));
  }
}
static void octa(Rng& r) {
  float h = r.range(0.46f, 0.52f);
  rock(r, v3(0, -0.55f, 0), r.range(0.55f, 0.72f), r.range(0.22f, 0.3f), r.range(0.5f, 0.65f), 1, 0.25f);
  octahedron(r, h);
  Xf f = place(r.range(0.f, 0.3f), r.f() * TAU, r.f() * TAU, 1.f, v3(0, 0, 0));
  surface(TEX_STEP, 0, f.y);
  commit(f);
  int n = 1 + (r.chance(0.3f) ? 1 : 0);
  float a = r.f() * TAU;
  for (int i = 0; i < n; i++) {
    a += r.range(2.f, 3.f);
    octahedron(r, h);
    Xf g = place(r.range(0.2f, 0.9f), r.f() * TAU, r.f() * TAU, r.range(0.36f, 0.54f), v3(cs(a) * 0.55f, r.range(-0.4f, 0.15f), sn(a) * 0.5f));
    surface(TEX_STEP, 0, g.y);
    commit(g);
  }
}

static void dodeca(Rng& r) {
  static const signed char rd[12][3] = {{1,1,0},{1,-1,0},{-1,1,0},{-1,-1,0},{1,0,1},{1,0,-1},{-1,0,1},{-1,0,-1},{0,1,1},{0,1,-1},{0,-1,1},{0,-1,-1}};
  float rx = r.range(0.7f, 0.86f), ry = r.range(0.36f, 0.46f), rz = r.range(0.55f, 0.72f);
  rock(r, v3(0, -0.34f, -0.06f), rx, ry, rz, 2, 0.25f);
  int n = 1 + (int)(r.f() * 3);
  float sgn = r.chance(0.5f) ? 1.f : -1.f;
  for (int i = 0; i < n; i++) {
    float h = i == 0 ? r.range(0.43f, 0.53f) : r.range(0.22f, 0.3f);
    gHull.clear();
    for (int k = 0; k < 12; k++)
      gHull.add(norm(v3(rd[k][0], rd[k][1], rd[k][2])) + r.dir() * 0.02f, h * (1.f + r.sym(0.06f)));
    V t = i == 0 ? v3(r.sym(0.15f), 0.18f, r.range(0.f, 0.15f))
                 : v3((i == 1 ? sgn : -sgn) * r.range(0.4f, 0.55f), r.range(-0.12f, 0.02f), r.range(0.f, 0.3f));
    Xf f = place(r.range(0.1f, 0.6f), r.f() * TAU, r.f() * TAU, 1.f, t);
    surface(TEX_STEP, 0, f.y);
    commit(f);
  }
}

// hexagonal prism with a flat, narrowly bevelled end
static bool beryl(Rng& r, const Xf& f, float rad, float L) {
  static Loop L0, L1, L2;
  ngon(L0, r, 6, rad, rad * r.range(0.86f, 1.f), 0.07f, 0.f);
  float bev = r.range(0.14f, 0.3f);
  shift(L1, L0, r, 1.f, L, 0.f);
  shift(L2, L0, r, 1.f - bev, L + rad * bev * r.range(0.9f, 1.4f), 0.015f);
  if (r.chance(0.2f)) for (int i = 0; i < 6; i++) L2.p[i].y += r.sym(rad * 0.45f);  // snapped end
  if (!fits(28)) return false;
  surface(TEX_VSTRIA, 0, f.y);
  stitch(L0, L1, f);
  stitch(L1, L2, f);
  capTop(L2, f);
  return true;
}
static void hexprism(Rng& r) {
  float rx = r.range(0.55f, 0.72f), rz = r.range(0.5f, 0.62f);
  rock(r, v3(0, 0, 0), rx, r.range(0.22f, 0.3f), rz, 1, 0.26f);
  float rad = r.range(0.26f, 0.34f), a = r.f() * TAU;
  Xf f = place(r.range(0.04f, 0.28f), a, r.f() * TAU, 1.f, v3(-cs(a) * 0.08f, 0, -sn(a) * 0.08f));
  beryl(r, f, rad, r.range(1.0f, 1.35f));
  int n = (int)(r.f() * 2.6f);
  for (int i = 0; i < n; i++) {
    float b = a + PI + i * 2.2f + r.sym(0.4f);
    Xf g = place(r.range(0.4f, 0.85f), b, r.f() * TAU, 1.f, v3(cs(b) * 0.25f, 0.05f, sn(b) * 0.25f));
    beryl(r, g, rad * r.range(0.55f, 0.75f), r.range(0.45f, 0.8f));
  }
}

static bool plate(Rng& r, const Xf& f, float rad, float th) {
  static Loop L0, L1, L2;
  ngon(L0, r, 6, rad, rad * r.range(0.85f, 1.f), 0.09f, -th);
  shift(L1, L0, r, 1.f, th * 0.45f, 0.f);
  shift(L2, L0, r, 1.f - th / rad * 0.7f, th, 0.008f);
  if (!fits(32)) return false;
  surface(TEX_STEP, 0, f.y);
  stitch(L0, L1, f);
  stitch(L1, L2, f);
  capTop(L2, f);
  capBottom(L0, f);
  return true;
}
static void hexplate(Rng& r) {
  rock(r, v3(0, -0.45f, 0), r.range(0.55f, 0.72f), r.range(0.2f, 0.28f), r.range(0.45f, 0.6f), 1, 0.25f);
  int n = 2 + (int)(r.f() * 3);
  float rad = r.range(0.55f, 0.64f);
  // main plate faces the viewer, others cut through it
  Xf f = place(r.range(0.95f, 1.3f), PI * 0.5f + r.sym(0.45f), r.f() * TAU, 1.f, v3(0, 0.05f, 0));
  plate(r, f, rad, r.range(0.1f, 0.15f));
  float sgn = r.chance(0.5f) ? 1.f : -1.f;
  for (int i = 1; i < n; i++) {
    float az = PI * 0.5f + sgn * r.range(0.85f, 1.5f) + (i == 3 ? PI : 0.f);
    sgn = -sgn;
    Xf g = place(r.range(0.7f, 1.35f), az, r.f() * TAU, 1.f, v3(cs(az) * 0.22f, r.range(-0.18f, 0.16f), sn(az) * 0.12f));
    plate(r, g, rad * r.range(0.55f, 0.82f), r.range(0.07f, 0.12f));
  }
}

static bool barrelXtal(Rng& r, const Xf& f, float rad, float half) {
  static Loop B, L[5];
  ngon(B, r, 6, rad, rad * r.range(0.86f, 1.f), 0.08f, 0.f);
  const float ys[5] = {-1.f, -0.55f, 0.02f, 0.5f, 1.f};
  const float sc[5] = {0.56f, 0.86f, 1.f, 0.82f, 0.54f};
  for (int k = 0; k < 5; k++) {
    shift(L[k], B, r, sc[k] * (1.f + r.sym(0.09f)), ys[k] * half, k == 0 || k == 4 ? 0.05f : 0.025f);
    for (int i = 0; i < 6; i++) L[k].p[i] = L[k].p[i] + v3(r.sym(0.02f), 0, r.sym(0.02f));
  }
  if (!fits(56)) return false;
  surface(TEX_HSTRIA, 0, f.y);
  for (int k = 0; k < 4; k++) stitch(L[k], L[k + 1], f);
  capTop(L[4], f);
  capBottom(L[0], f);
  return true;
}
static void barrel(Rng& r) {
  float rad = r.range(0.42f, 0.52f), half = r.range(0.72f, 0.9f);
  Xf f = place(r.range(0.03f, 0.3f), r.f() * TAU, r.f() * TAU, 1.f, v3(0, 0, 0));
  barrelXtal(r, f, rad, half);
  if (r.chance(0.65f)) rock(r, v3(r.sym(0.12f), -half * 0.9f, r.sym(0.12f)), rad * 1.3f, 0.24f, rad * 1.15f, 2, 0.26f);
  if (r.chance(0.5f)) {
    float a = r.f() * TAU;
    Xf g = place(r.range(0.3f, 0.8f), a, r.f() * TAU, r.range(0.4f, 0.55f), v3(cs(a) * rad, -half * 0.45f, sn(a) * rad));
    barrelXtal(r, g, rad, half);
  }
}

// rounded-triangular, lengthwise-ridged prism
static bool tourm(Rng& r, const Xf& f, int sides, float rad, float L) {
  static Loop L0, L1, L2;
  L0.n = sides;
  float ph = r.f() * TAU;
  for (int i = 0; i < sides; i++) {
    float a = i * TAU / sides;
    float k = rad * (1.f + 0.13f * cs(3.f * a + ph) + ((i & 1) ? -0.075f : 0.035f) + r.sym(0.035f));
    L0.p[i] = v3(cs(a) * k, 0, sn(a) * k);
  }
  shift(L1, L0, r, 1.f, L, rad * 0.08f);
  shift(L2, L0, r, 0.56f, L + rad * r.range(0.2f, 0.45f), 0.012f);
  V apex = v3(r.sym(rad * 0.2f), L + rad * r.range(0.4f, 0.7f), r.sym(rad * 0.2f));
  bool flat = r.chance(0.4f);
  if (!fits(sides * 4 + (flat ? sides - 2 : sides))) return false;
  surface(TEX_VSTRIA, 0, f.y);
  gSharp = true;
  stitch(L0, L1, f);
  stitch(L1, L2, f);
  if (flat) capTop(L2, f); else pointTop(L2, apex, f);
  gSharp = false;
  return true;
}
static void striated(Rng& r) {
  rock(r, v3(0, 0, 0), r.range(0.6f, 0.76f), r.range(0.22f, 0.3f), r.range(0.5f, 0.64f), 1, 0.26f);
  float rad = r.range(0.27f, 0.34f), a = r.f() * TAU;
  Xf f = place(r.range(0.04f, 0.26f), a, r.f() * TAU, 1.f, v3(-cs(a) * 0.1f, 0.02f, -sn(a) * 0.1f));
  tourm(r, f, 18, rad, r.range(0.95f, 1.25f));
  int n = (int)(r.f() * 3);
  for (int i = 0; i < n; i++) {
    float b = a + PI + i * 1.9f + r.sym(0.4f);
    Xf g = place(r.range(0.35f, 0.8f), b, r.f() * TAU, 1.f, v3(cs(b) * 0.28f, 0.04f, sn(b) * 0.28f));
    tourm(r, g, 9, rad * r.range(0.45f, 0.66f), r.range(0.45f, 0.75f));
  }
}

// flat blade with its broad faces on local +-z
static bool blade(Rng& r, const Xf& f, float w, float t, float L, bool closed) {
  static Loop L0, L1;
  L0.n = 6;
  const float px[6] = {1.f, 0.55f, -0.55f, -1.f, -0.55f, 0.55f};
  const float pz[6] = {0.f, 1.f, 1.f, 0.f, -1.f, -1.f};
  for (int i = 0; i < 6; i++) L0.p[i] = v3(px[i] * w * (1 + r.sym(0.1f)), 0, pz[i] * t * (1 + r.sym(0.2f)));
  float slant = r.sym(0.3f);
  shift(L1, L0, r, r.range(0.82f, 1.08f), L, 0.02f);
  for (int i = 0; i < 6; i++) L1.p[i].y += L1.p[i].x * slant;
  V apex = v3(r.sym(w * 0.7f), L + w * r.range(0.3f, 1.1f), 0);
  if (!fits(18 + (closed ? 4 : 0))) return false;
  surface(TEX_VSTRIA, 0, f.y);
  stitch(L0, L1, f);
  pointTop(L1, apex, f);
  if (closed) capBottom(L0, f);
  return true;
}
// leaning in the x-y plane, broad face toward the viewer with a small twist
static Xf facing(float lean, float twist, V t) {
  V y = v3(sn(lean), cs(lean), 0), x0 = v3(cs(lean), -sn(lean), 0), z0 = v3(0, 0, 1);
  V x = x0 * cs(twist) + z0 * sn(twist);
  return Xf{x, y, cross(x, y), t, 1.f};
}
static void blades(Rng& r) {
  rock(r, v3(0, 0, 0), r.range(0.55f, 0.7f), r.range(0.18f, 0.25f), r.range(0.4f, 0.52f), 1, 0.24f);
  int n = 5 + (int)(r.f() * 3);
  float fan = r.range(0.62f, 0.95f);
  for (int i = 0; i < n; i++) {
    float u = (i + 0.5f) / n * 2.f - 1.f + r.sym(0.15f);
    Xf f = facing(u * fan + r.sym(0.06f), r.sym(0.45f), v3(u * 0.28f, 0.03f, r.sym(0.2f)));
    float w = r.range(0.12f, 0.19f), th = r.range(0.04f, 0.065f);
    blade(r, f, w, th, (1.2f - fab(u) * 0.45f) * r.range(0.72f, 1.05f), false);
  }
}

static void rosette(Rng& r) {
  // lens-shaped curved plates around a common centre, opened toward +y
  int n = 11;
  float phase = r.f() * TAU;
  Xf world = place(r.range(0.25f, 0.55f), PI * 0.5f + r.sym(0.4f), 0.f, 1.f, v3(0, 0, 0));
  surface(TEX_GRAIN, 0, world.y);
  for (int i = 0; i < n; i++) {
    bool inner = i >= 7;
    float a = phase + (inner ? (i - 7) * TAU / 4 + 0.5f : i * TAU / 7) + r.sym(0.22f);
    float out = inner ? r.range(0.12f, 0.2f) : r.range(0.38f, 0.5f);
    float w = (inner ? 0.3f : 0.43f) * r.range(0.85f, 1.15f);
    float ht = (inner ? 0.55f : 0.5f) * r.range(0.82f, 1.15f);
    float lean = inner ? r.range(0.05f, 0.35f) : r.range(0.55f, 0.95f);
    float bend = r.range(-0.3f, -0.1f), th = r.range(0.035f, 0.055f);
    if (!fits(16)) continue;
    V rad = v3(cs(a), 0, sn(a)), tan = v3(-sn(a), 0, cs(a));
    V up = v3(0, cs(lean), 0) + rad * sn(lean);
    V nr = rad * cs(lean) + v3(0, -sn(lean), 0);
    V base = rad * out + v3(0, inner ? 0.02f : -0.12f, 0);
    V rim[8];
    static const float ox[8] = {0.f, 0.62f, 1.f, 0.8f, 0.f, -0.8f, -1.f, -0.62f};
    static const float oy[8] = {-0.15f, 0.05f, 0.45f, 0.85f, 1.05f, 0.85f, 0.45f, 0.05f};
    for (int k = 0; k < 8; k++) {
      float y = oy[k] * ht * (1.f + r.sym(0.09f)), x = ox[k] * w * (1.f + r.sym(0.09f));
      rim[k] = xf(world, base + up * y + tan * x + nr * (bend * oy[k] * oy[k] * ht));
    }
    V mid = base + up * (ht * 0.45f) + nr * (bend * 0.2f * ht);
    V f0 = xf(world, mid + nr * th), f1 = xf(world, mid - nr * th);
    V nw = rot(world, nr);
    for (int k = 0; k < 8; k++) {
      V p = rim[k], q = rim[(k + 1) % 8];
      if (dot(cross(p - f0, q - f0), nw) > 0) { face(f0, p, q); face(f1, q, p); }
      else { face(f0, q, p); face(f1, p, q); }
    }
  }
}

static bool needle(Rng& r, const Xf& f, float rad, float L) {
  static Loop L0, L1;
  ngon(L0, r, 3, rad, rad, 0.1f, 0.f);
  shift(L1, L0, r, r.range(0.7f, 1.f), L, rad * 0.9f);
  if (!fits(7)) return false;
  surface(TEX_NONE, 0, f.y);
  gSharp = true;
  stitch(L0, L1, f);
  capTop(L1, f);
  gSharp = false;
  return true;
}
static void spray(Rng& r) {
  float by = r.range(0.17f, 0.23f);
  rock(r, v3(0, 0, 0), r.range(0.36f, 0.48f), by, r.range(0.32f, 0.42f), 1, 0.25f);
  int n = 16 + (int)(r.f() * 7);
  float phase = r.f() * TAU;
  for (int i = 0; i < n; i++) {
    float k = (i + 0.4f) / n;
    float lean = sq(k) * r.range(1.15f, 1.45f);
    float a = phase + i * 2.39996f + r.sym(0.3f);
    Xf f = place(lean, a, r.f() * TAU, 1.f, v3(cs(a) * 0.14f * k, by * 0.55f, sn(a) * 0.14f * k));
    needle(r, f, r.range(0.042f, 0.065f), r.range(0.62f, 1.1f));
  }
  if (gDetail) {  // extra fine needles, own stream
    Rng e{mix(gTexSeed ^ 0x77aa11u)};
    for (int i = 0; i < 26; i++) {
      float a = e.f() * TAU, lean = sq(e.f()) * 1.35f;
      Xf f = place(lean, a, e.f() * TAU, 1.f, v3(0, by * 0.55f, 0));
      int keep = gBase;
      gBase = 0;
      int refs = gRefN;
      needle(e, f, e.range(0.012f, 0.022f), e.range(0.4f, 0.75f));
      gBase = keep;
      gRefN = refs;
    }
  }
}

static void rhombo(Rng& r, float h, float el) {
  gHull.clear();
  for (int i = 0; i < 3; i++) {
    gHull.add(around(i * TAU / 3 + r.sym(0.025f), el), h * (1.f + r.sym(0.1f)));
    gHull.add(around(i * TAU / 3 + PI + r.sym(0.025f), -el), h * (1.f + r.sym(0.1f)));
  }
}
static void rhomb(Rng& r) {
  rock(r, v3(0, -0.5f, 0), r.range(0.62f, 0.8f), r.range(0.22f, 0.3f), r.range(0.52f, 0.66f), 2, 0.24f);
  int n = 1 + (int)(r.f() * 3);
  float el = r.range(0.62f, 0.8f), a = r.f() * TAU;
  for (int i = 0; i < n; i++) {
    a += r.range(2.f, 3.f);
    float h = i == 0 ? r.range(0.44f, 0.54f) : r.range(0.24f, 0.34f);
    rhombo(r, h, el);
    if (r.chance(0.25f)) chips(gHull, r, 1, 0.9f, 0.96f);
    V t = i == 0 ? v3(0, 0.02f, 0) : v3(cs(a) * 0.48f, r.range(-0.3f, 0.f), sn(a) * 0.42f);
    Xf f = place(r.range(0.05f, 0.5f), r.f() * TAU, r.f() * TAU, 1.f, t);
    surface(TEX_STEP, 0, f.y);
    commit(f);
  }
}

static void nodule(Rng& r) {
  V n = norm(v3(r.sym(0.3f), r.range(0.3f, 0.65f), 0.85f));
  float rx = r.range(0.84f, 0.96f), ry = r.range(0.7f, 0.86f), rz = r.range(0.66f, 0.84f);
  gCut.n = n;
  gCut.d = r.range(0.06f, 0.24f);
  gCut.on = true;
  rock(r, v3(0, 0, 0), rx, ry, rz, 3, 0.12f);
}

static bool scaleno(Rng& r, const Xf& f, float rad, float L) {
  static Loop L0, L1;
  ngon(L0, r, 6, rad * 0.82f, rad * 0.82f, 0.08f, 0.f);
  L1.n = 6;
  for (int i = 0; i < 6; i++) {
    float k = (i & 1) ? 0.86f : 1.13f;
    L1.p[i] = v3(L0.p[i].x * 1.22f * k, L * ((i & 1) ? 0.3f : 0.17f) * (1 + r.sym(0.15f)), L0.p[i].z * 1.22f * k);
  }
  V apex = v3(r.sym(rad * 0.25f), L, r.sym(rad * 0.25f));
  if (!fits(18)) return false;
  surface(TEX_STEP, 0, f.y);
  stitch(L0, L1, f);
  pointTop(L1, apex, f);
  return true;
}
static void dogtooth(Rng& r) {
  float rx = r.range(0.68f, 0.84f), rz = r.range(0.54f, 0.68f), ry = r.range(0.24f, 0.32f);
  rock(r, v3(0, 0, 0), rx, ry, rz, 1, 0.22f);
  int n = 4 + (int)(r.f() * 4);
  float az = r.f() * TAU;
  for (int i = 0; i < n; i++) {
    float a = az + i * 2.39996f + r.sym(0.3f);
    float k = i == 0 ? 0.f : r.range(0.35f, 0.65f);
    float lean = i == 0 ? r.sym(0.2f) : r.range(0.25f, 0.75f) * (0.5f + k);
    Xf f = place(lean, a, r.f() * TAU, 1.f, v3(cs(a) * k * rx, ry * 0.4f, sn(a) * k * rz));
    float rad = i == 0 ? r.range(0.22f, 0.28f) : r.range(0.13f, 0.2f);
    scaleno(r, f, rad, i == 0 ? r.range(1.0f, 1.3f) : r.range(0.5f, 0.85f));
  }
}

// stair-stepped square spiral: the rim stands, the faces cave in by terraces
static void square(Loop& l, float s, float k, float y, float tw) {
  static const float cx[4] = {1, -1, -1, 1};
  static const float cz[4] = {1, 1, -1, -1};
  l.n = 4;
  for (int i = 0; i < 4; i++) {
    float q = (k - i * tw) * s;
    l.p[i] = v3(cx[i] * q, (y - i * tw * 0.6f) * s, cz[i] * q);
  }
}
static bool hopperXtal(Rng& r, const Xf& f, float s, int steps) {
  static Loop A, B;
  float twist = r.range(0.03f, 0.055f);
  float shrink = r.range(0.18f, 0.22f) * (3.f / steps);
  float drop = r.range(0.13f, 0.2f) * (3.f / steps);
  float H = r.range(0.8f, 1.f);
  if (!fits(12 + steps * 16)) return false;
  surface(TEX_NONE, 0, f.y);
  gSharp = true;
  square(A, s, 0.82f, -H, 0.f);
  capBottom(A, f);
  square(B, s, 1.f, H * 0.5f, twist);
  stitch(A, B, f);
  float k = 1.f, y = H * 0.5f;
  for (int i = 0; i < steps; i++) {
    square(A, s, k - shrink, y, twist);
    stitch(B, A, f);
    y -= drop;
    k -= shrink;
    square(B, s, k, y, twist);
    stitch(A, B, f);
  }
  capTop(B, f);
  gSharp = false;
  return true;
}
static void hopper(Rng& r) {
  float lean = r.range(0.6f, 0.9f), az = PI * 0.5f + r.sym(0.5f);
  Xf f = place(lean, az, r.f() * TAU, 1.f, v3(0, 0, 0));
  hopperXtal(r, f, r.range(0.6f, 0.68f), 4);
  int n = 1 + (int)(r.f() * 2.4f);
  float a = r.f() * TAU;
  for (int i = 0; i < n; i++) {
    a += r.range(1.7f, 2.7f);
    Xf g = place(r.range(0.3f, 1.2f), PI * 0.5f + r.sym(1.4f), r.f() * TAU, 1.f, v3(cs(a) * 0.62f, r.range(-0.4f, 0.25f), sn(a) * 0.45f));
    hopperXtal(r, g, r.range(0.22f, 0.36f), 2);
  }
}

static bool rod(Rng& r, const Xf& f, float rad, float half) {
  static Loop L0, L1;
  ngon(L0, r, 6, rad, rad * r.range(0.7f, 0.85f), 0.07f, -half);
  shift(L1, L0, r, r.range(0.94f, 1.05f), half, 0.03f);
  if (!fits(20)) return false;
  surface(TEX_GRAIN, 0, f.y);
  stitch(L0, L1, f);
  capTop(L1, f);
  capBottom(L0, f);
  return true;
}
static void twin(Rng& r) {
  float style = r.f();
  float tilt = r.sym(0.18f);
  if (style < 0.72f) {  // penetration cross: 90 or 60 degrees
    float crossAngle = r.chance(0.55f) ? PI * 0.5f : PI / 3;
    float rad = r.range(0.2f, 0.26f);
    float base = crossAngle > 1.4f ? r.sym(0.12f) : PI / 6 + r.sym(0.1f);
    for (int i = 0; i < 2; i++) {
      float a = (i ? base - crossAngle : base) + r.sym(0.04f);
      Xf f = facing(a, r.sym(0.5f), v3(0, 0, r.sym(0.04f)));
      rod(r, f, rad * r.range(0.85f, 1.1f), r.range(0.82f, 1.02f) * (i ? 0.9f : 1.f));
    }
  } else {  // fishtail
    float open = r.range(0.42f, 0.65f);
    for (int i = 0; i < 2; i++) {
      Xf f = facing((i ? -open : open) + r.sym(0.05f), r.sym(0.15f), v3(i ? -0.14f : 0.14f, -0.5f, 0));
      float w = r.range(0.25f, 0.32f), t = r.range(0.09f, 0.13f);
      blade(r, f, w, t, r.range(1.0f, 1.25f), true);
    }
  }
  if (r.chance(0.6f)) rock(r, v3(0, -0.66f, tilt), r.range(0.42f, 0.58f), 0.22f, r.range(0.36f, 0.48f), 2, 0.25f);
}

static void book(Rng& r) {
  int n = 6 + (int)(r.f() * 3);
  float rad = r.range(0.6f, 0.68f), lean = r.range(0.45f, 0.75f), az = PI * 0.5f + r.sym(0.7f);
  float fanA = r.sym(0.045f), gap = r.range(0.115f, 0.145f), spin = r.f() * TAU;
  Xf axis = place(lean, az, spin, 1.f, v3(0, 0, 0));
  static Loop B, L0, L1;
  ngon(B, r, 6, rad, rad * r.range(0.82f, 1.f), 0.1f, 0.f);
  for (int i = 0; i < n; i++) {
    float u = i - (n - 1) * 0.5f;
    float l = lean + u * fanA + r.sym(0.035f), a = az + r.sym(0.06f), sp = spin + r.sym(0.14f);
    float jx = r.sym(0.05f), jz = r.sym(0.05f);
    Xf f = place(l, a, sp, 1.f, axis.y * (u * gap) + axis.x * jx + axis.z * jz);
    float s = r.range(0.8f, 1.05f), th = gap * r.range(0.36f, 0.48f);
    shift(L0, B, r, s, -th, 0.006f);
    shift(L1, B, r, s * r.range(0.93f, 1.02f), th, 0.006f);
    for (int k = 0; k < 6; k++) { float j = 1.f + r.sym(0.08f); L1.p[k].x *= j; L1.p[k].z *= j; }
    if (!fits(20)) continue;
    surface(TEX_STEP, 0, f.y);
    stitch(L0, L1, f);
    capTop(L1, f);
    capBottom(L0, f);
  }
}

static void cleave(Rng& r) {
  int n = 3 + (int)(r.f() * 2);
  float skew = r.range(0.12f, 0.3f) * (r.chance(0.5f) ? 1.f : -1.f);
  Xf f = place(r.sym(0.14f), r.f() * TAU, r.sym(0.5f), 1.f, v3(0, 0, 0));
  float hx = r.range(0.5f, 0.6f), th = 0.55f / n;
  float z = -0.27f, top = r.range(0.7f, 0.85f);
  float sgn = r.chance(0.5f) ? 1.f : -1.f;
  for (int i = 0; i < n; i++) {
    float b = top * (1.f - i * r.range(0.12f, 0.2f));
    float a = hx * r.range(0.82f, 1.05f);
    float x = sgn * i * r.range(0.02f, 0.1f);
    box(r, a, b, th * 0.55f, 0.012f, skew);
    if (r.chance(0.45f)) chips(gHull, r, 1, 0.87f, 0.95f);
    Xf g = f;
    g.t = f.x * x + f.y * (b - top) + f.z * z;
    z += th;
    surface(TEX_VSTRIA, 0, f.y);
    commit(g);
  }
}

static bool satinLog(Rng& r, const Xf& f, int sides, float rad, float half) {
  static Loop L0, L1;
  ngon(L0, r, sides, rad, rad * r.range(0.68f, 0.9f), 0.11f, 0.f);
  shift(L1, L0, r, r.range(0.9f, 1.05f), half, rad * 0.32f);
  shift(L0, L0, r, r.range(0.9f, 1.05f), -half, rad * 0.32f);
  V top = v3(r.sym(rad * 0.4f), half + r.sym(rad * 0.3f), r.sym(rad * 0.3f));
  V bot = v3(r.sym(rad * 0.4f), -half + r.sym(rad * 0.3f), r.sym(rad * 0.3f));
  if (!fits(sides * 4)) return false;
  surface(TEX_VSTRIA, 0, f.y);
  gSharp = true;
  stitch(L0, L1, f);
  pointTop(L1, top, f);
  pointBottom(L0, bot, f);
  gSharp = false;
  return true;
}
static void fibrous(Rng& r) {
  float rad = r.range(0.38f, 0.48f), half = r.range(0.75f, 0.92f);
  float lean = r.range(0.25f, 0.75f) * (r.chance(0.5f) ? 1.f : -1.f);
  Xf f = facing(lean, r.f() * TAU, v3(0, 0, 0));
  satinLog(r, f, 22, rad, half);
  if (r.chance(0.55f)) {
    float a = r.f() * TAU;
    Xf g = f;
    g.t = f.x * (cs(a) * rad) + f.z * (sn(a) * rad * 0.8f) + f.y * r.sym(0.25f);
    satinLog(r, g, 11, rad * r.range(0.45f, 0.62f), half * r.range(0.6f, 0.85f));
  }
}

static void drusy(Rng& r) {
  float rx = r.range(0.86f, 0.98f), ry = r.range(0.24f, 0.32f), rz = r.range(0.66f, 0.82f);
  // built level, then the whole plate is tipped toward the viewer
  rock(r, v3(0, 0, 0), rx, ry, rz, 1, 0.14f);
  int n = 22 + (int)(r.f() * 9);
  float phase = r.f() * TAU;
  static Loop L0;
  for (int i = 0; i < n; i++) {
    float k = sq((i + 0.4f) / n);
    float a = phase + i * 2.39996f + r.sym(0.25f);
    float x = cs(a) * k * rx * 0.82f, z = sn(a) * k * rz * 0.82f;
    float rad = r.range(0.09f, 0.165f) * (1.f - 0.25f * k);
    float h = rad * r.range(1.4f, 2.6f);
    int sides = i < 6 ? 6 : 5;
    Xf f = place(r.range(0.f, 0.25f) + k * 0.4f, a, r.f() * TAU, 1.f, v3(x, onRock(v3(0, 0, 0), rx, ry, rz, x, z) * 0.62f, z));
    ngon(L0, r, sides, rad, rad, 0.15f, 0.f);
    V apex = v3(r.sym(rad * 0.3f), h, r.sym(rad * 0.3f));
    if (!fits(sides)) continue;
    surface(TEX_NONE, 0, f.y);
    gSharp = true;
    pointTop(L0, apex, f);
    gSharp = false;
  }
  float t = r.range(0.45f, 0.7f);
  Xf m{v3(1, 0, 0), v3(0, cs(t), sn(t)), v3(0, -sn(t), cs(t)), v3(0, 0, 0), 1.f};
  for (int i = 0; i < gTriN; i++) {
    Tri& q = gTri[i];
    q.a = rot(m, q.a); q.b = rot(m, q.b); q.c = rot(m, q.c);
    q.na = rot(m, q.na); q.nb = rot(m, q.nb); q.nc = rot(m, q.nc);
    q.axis = rot(m, q.axis);
  }
  for (int i = 0; i < gRefN; i++) gRef[i] = rot(m, gRef[i]);
}

// quartz sceptre: thin stem, much wider terminated head
static void scepter(Rng& r) {
  float stem = r.range(0.17f, 0.22f), head = r.range(0.4f, 0.48f);
  Xf f = place(r.range(0.02f, 0.22f), r.f() * TAU, r.f() * TAU, 1.f, v3(0, 0, 0));
  static Loop S0, S1;
  ngon(S0, r, 6, stem, stem * r.range(0.85f, 1.f), 0.08f, -0.85f);
  shift(S1, S0, r, r.range(0.96f, 1.06f), 0.18f, 0.f);
  if (fits(12)) {
    surface(TEX_HSTRIA, 0, f.y);
    stitch(S0, S1, f);
  }
  float half = r.range(0.2f, 0.34f);
  Xf h = f;
  h.t = f.y * (0.12f + half);
  doublePoint(r, h, head, half, head * r.range(0.7f, 1.0f));
  rock(r, f.y * -0.82f, r.range(0.36f, 0.46f), 0.2f, r.range(0.32f, 0.42f), 2, 0.26f);
  if (r.chance(0.5f)) {
    float a = r.f() * TAU;
    Xf g = place(r.range(0.4f, 0.8f), a, r.f() * TAU, 1.f, f.y * -0.8f + v3(cs(a) * 0.22f, 0.05f, sn(a) * 0.22f));
    pointXtal(r, g, 6, r.range(0.08f, 0.12f), r.range(0.25f, 0.45f), 0.14f, false, 0.f);
  }
}

// candle quartz: one big point clad in many small parallel ones
static void candle(Rng& r) {
  float rad = r.range(0.3f, 0.37f), L = r.range(1.2f, 1.5f);
  Xf f = place(r.range(0.02f, 0.18f), r.f() * TAU, r.f() * TAU, 1.f, v3(0, 0, 0));
  pointXtal(r, f, 6, rad, L, rad * r.range(1.1f, 1.5f), true, 0.f);
  float phase = r.f() * TAU;
  int n = 12;
  for (int i = 0; i < n; i++) {
    float k = (i + 0.5f) / n;
    float a = phase + i * 2.39996f + r.sym(0.3f);
    float y = -0.08f + k * L * 0.66f + r.sym(0.08f);
    float s = r.range(0.11f, 0.165f) * (1.f - 0.25f * k);
    V t = xf(f, v3(cs(a) * rad * 0.98f, y, sn(a) * rad * 0.98f));
    Xf g = place(r.range(0.02f, 0.18f), a, r.f() * TAU, 1.f, t);
    pointXtal(r, g, 4, s, r.range(0.22f, 0.48f) * (1.1f - 0.4f * k), s * r.range(1.1f, 1.7f), false, 0.f);
  }
  if (gDetail) {
    Rng e{mix(gTexSeed ^ 0x33cc55u)};
    for (int i = 0; i < 22; i++) {
      float a = e.f() * TAU, y = e.range(-0.05f, L * 0.8f), s = e.range(0.035f, 0.065f);
      V t = xf(f, v3(cs(a) * rad * 0.98f, y, sn(a) * rad * 0.98f));
      Xf g = place(e.range(0.02f, 0.2f), a, e.f() * TAU, 1.f, t);
      int keep = gBase, refs = gRefN;
      gBase = 0;
      pointXtal(e, g, 5, s, e.range(0.08f, 0.2f), s * 1.5f, false, 0.f);
      gBase = keep;
      gRefN = refs;
    }
  }
}

// ---------------------------------------------------------------- specimen output
static V texNormal(const Tri& t, V n, V p) {
  float ph = (float)(gTexSeed & 1023u) * 0.01f;
  float along = fab(dot(n, t.axis));
  if (t.tex == TEX_HSTRIA && along < 0.35f) {
    float h = dot(p, t.axis);
    float a = sn(h * 31.f + ph) * 0.6f + noise(p * 9.f, gTexSeed) * 0.6f;
    n = n + t.axis * (a * 0.13f);
  } else if (t.tex == TEX_VSTRIA && along < 0.35f) {
    V s = norm(cross(t.axis, n));
    float a = sn(dot(p, s) * 33.f + ph) * 0.6f + noise(p * 8.f, gTexSeed) * 0.4f;
    n = n + s * (a * 0.12f);
  } else if (t.tex == TEX_GRAIN) {
    V q = p * 7.f;
    n = n + v3(noise(q, gTexSeed), noise(q, gTexSeed + 1), noise(q, gTexSeed + 2)) * 0.14f;
  } else if (t.tex == TEX_STEP) {
    V q = p * 4.f;
    n = n + v3(noise(q, gTexSeed), noise(q, gTexSeed + 1), noise(q, gTexSeed + 2)) * 0.05f;
  }
  return norm(n);
}

// Inspector surface displacement. A function of position only, so shared edges stay shut.
static V roughen(V p) {
  float w = 1.f;
  if (gCut.on) w = clamp01((gCut.d - dot(p, gCut.n)) / 0.12f);
  V o = norm(p - gRockC);
  float k = noise(p * 8.f, gTexSeed + 5) * 0.028f + noise(p * 17.f, gTexSeed + 9) * 0.013f;
  return p + o * (k * w);
}

struct Sample { V p, n; };
static Sample sample(const Tri& t, float u, float w) {
  float s = 1.f - u - w;
  V p = t.a * s + t.b * u + t.c * w;
  V n = norm(t.na * s + t.nb * u + t.nc * w);
  if (t.tex == TEX_DOME) {
    n = norm(p - t.axis);
    p = t.axis + n * t.rad;
    n = norm(n + v3(noise(p * 16.f, gTexSeed), noise(p * 16.f, gTexSeed + 1), noise(p * 16.f, gTexSeed + 2)) * 0.06f);
  } else if (!t.rough) {
    n = texNormal(t, n, p);
  }
  if (t.rough) p = roughen(p);
  return Sample{p, n};
}

static void emitFine(const Tri& t, int k) {
  float m = (float)t.mat, step = 1.f / k;
  for (int i = 0; i < k; i++) {
    for (int j = 0; i + j < k; j++) {
      int halves = i + j < k - 1 ? 2 : 1;
      for (int h = 0; h < halves; h++) {
        Sample a, b, c;
        if (!h) {
          a = sample(t, i * step, j * step);
          b = sample(t, (i + 1) * step, j * step);
          c = sample(t, i * step, (j + 1) * step);
        } else {
          a = sample(t, (i + 1) * step, j * step);
          b = sample(t, (i + 1) * step, (j + 1) * step);
          c = sample(t, i * step, (j + 1) * step);
        }
        if (t.rough) {  // flat shaded stone
          V n = norm(cross(b.p - a.p, c.p - a.p));
          tri(a.p, b.p, c.p, n, n, n, m);
        } else {
          tri(a.p, b.p, c.p, a.n, b.n, c.n, m);
        }
      }
    }
  }
}

// inspector only: tiny points sprouting from the host rock (own random stream)
static void druse(unsigned seed) {
  if (gRockTo <= gRockFrom || gCut.on) return;
  Rng r{seed};
  static Loop L0;
  int made = 0;
  for (int tries = 0; tries < 60 && made < 9; tries++) {
    const Tri t = gTri[gRockFrom + (int)(r.u() % (unsigned)(gRockTo - gRockFrom))];
    float u = r.f() * 0.6f, w = r.f() * (0.9f - u);
    float rad = r.range(0.025f, 0.05f), h = rad * r.range(1.6f, 2.8f);
    if (t.na.y < 0.15f) continue;
    V p = t.a * (1 - u - w) + t.b * u + t.c * w;
    V y = norm(t.na + r.dir() * 0.3f);
    V x = side(y);
    Xf f{x, y, cross(x, y), p - y * 0.015f, 1.f};
    if (len((p + y * h - gCentre) * gScale) > 0.96f) continue;
    ngon(L0, r, 5, rad, rad, 0.2f, 0.f);
    V apex = xf(f, v3(0, h, 0));
    for (int i = 0; i < 5; i++) {
      V a = xf(f, L0.p[i]), b = xf(f, L0.p[(i + 1) % 5]);
      V n = norm(cross(apex - a, b - a));
      tri(a, apex, b, n, n, n, 0.f);
    }
    made++;
  }
}

static void emit(unsigned extraSeed) {
  if (!gDetail) {
    for (int i = 0; i < gTriN; i++) {
      const Tri& t = gTri[i];
      tri(t.a, t.b, t.c, t.na, t.nb, t.nc, (float)t.mat);
    }
    return;
  }
  int nr = 0, nc = 0;
  for (int i = 0; i < gTriN; i++) { if (gTri[i].rough) nr++; else nc++; }
  int kr = 1, kc = 1;
  const int budget = 2940;  // leaves room for the druse
  while (kr < 6 && nr * (kr + 1) * (kr + 1) + nc <= budget && nr * (kr + 1) * (kr + 1) <= 1700) kr++;
  while (kc < 5 && nr * kr * kr + nc * (kc + 1) * (kc + 1) <= budget) kc++;
  for (int i = 0; i < gTriN; i++) emitFine(gTri[i], gTri[i].rough ? kr : kc);
  druse(extraSeed);
}

static unsigned seedFor(int habit, unsigned seed) {
  return mix(mix(seed ^ 0x6a09e667u) + (unsigned)habit * 0x9e3779b1u);
}

}  // namespace

extern "C" int gem_build(int habit, unsigned seed, int detail, float* out, int maxVerts) {
  gOut = out; gCount = 0; gMax = maxVerts; gDetail = detail ? 1 : 0;
  gRefN = 0; gTriN = 0; gBase = 0; gSharp = false;
  gRockFrom = gRockTo = 0; gRockC = v3(0, 0, 0); gCut.on = false;
  gCentre = v3(0, 0, 0); gScale = 1.f;
  if (habit < 0 || habit > 28) habit = 0;
  Rng r{seedFor(habit, seed)};
  gTexSeed = mix(r.s ^ 0x51ed270bu);
  surface(TEX_NONE, 0, v3(0, 1, 0));

  switch (habit) {
    case 0: cluster(r); break;
    case 1: point(r); break;
    case 2: doubled(r); break;
    case 3: chunk(r); break;
    case 4: botryoidal(r); break;
    case 5: cubes(r); break;
    case 6: octa(r); break;
    case 7: dodeca(r); break;
    case 8: hexprism(r); break;
    case 9: hexplate(r); break;
    case 10: barrel(r); break;
    case 11: striated(r); break;
    case 12: blades(r); break;
    case 13: rosette(r); break;
    case 14: spray(r); break;
    case 15: rhomb(r); break;
    case 16: nodule(r); break;
    case 17: dogtooth(r); break;
    case 18: hopper(r); break;
    case 19: twin(r); break;
    case 20: book(r); break;
    case 21: cleave(r); break;
    case 22: fibrous(r); break;
    case 23: drusy(r); break;
    case 24: case 25: case 26: blob(r, habit); return gCount;
    case 27: scepter(r); break;
    default: candle(r); break;
  }
  fit(0.958f);
  emit(mix(gTexSeed ^ 0x2545f491u));
  return gCount;
}

extern "C" void gem_traits(int habit, unsigned seed, float* o) {
  Rng r{mix(seedFor(habit, seed) ^ 0xbb67ae85u)};
  float hue = r.f() - r.f();                 // centred
  float sat = clamp01((r.f() + r.f()) * 0.5f + r.sym(0.15f));
  float light = r.f() - r.f();
  float clarity = sq(r.f());                 // mostly fairly clean
  clarity = clamp01(clarity * (0.55f + 0.45f * r.f()) + (r.chance(0.04f) ? 0.4f : 0.f));
  float incl = clamp01((1.f - clarity) * r.range(0.4f, 1.1f));
  float u = r.f();
  float carat = mn(60.f, 0.6f + 2.5f * u / (1.0417f - u));
  float size = mn(1.2f, mx(0.8f, 0.8f + 0.34f * sq(u) + r.f() * 0.08f));
  float q = 0.36f * clarity + 0.28f * sat + 0.36f * u;
  float rarity = clamp01(q * q * q * q * 1.15f + r.f() * 0.04f);
  o[0] = hue;
  o[1] = sat;
  o[2] = light;
  o[3] = clarity;
  o[4] = incl;
  o[5] = r.f();
  o[6] = r.f();
  o[7] = size;
  o[8] = carat;
  o[9] = rarity;
  float needle = r.f(), needleAmt = r.f();
  o[10] = needle < 0.09f ? 0.25f + 0.75f * needleAmt : 0.f;
  float ph = r.f(), phAmt = r.f();
  o[11] = ph < 0.22f ? 0.3f + 0.7f * phAmt : phAmt * 0.12f;
  float sheen = r.f();
  o[12] = sheen > 0.9f ? sheen : sheen * sheen * sheen * 0.6f + 0.1f;
  o[13] = r.f();
  o[14] = r.f();
  o[15] = r.f();
}

#pragma clang attribute pop
