// 화면 마무리: 부드러운 빛 번짐(블룸), 따뜻한 색감, 가장자리 어둠
window.GS = window.GS || {};
GS.Post = class {
  constructor(renderer) {
    this.r = renderer; const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: 4 }); this.mips = Array.from({ length: 5 }, () => [new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }), new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false })]);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.quad);
    const vs = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', M = (fs, un) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 u; ' + fs, uniforms: un, depthTest: false, depthWrite: false, toneMapped: false });
    this.copy = M('uniform sampler2D t; void main(){gl_FragColor=texture2D(t,u);}', { t: { value: this.main.texture } });
    this.bright = M('uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for(int i=0;i<4;i++){ vec2 o = vec2(i==0||i==2?-1.:1., i<2?-1.:1.)*px; c += min(texture2D(t,u+o).rgb, vec3(6.)); } c *= .25; float l = max(c.r,max(c.g,c.b)); gl_FragColor = vec4(c*smoothstep(.55,1.5,l), 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.blur = M('uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t,u).rgb*.227; c += (texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316; c += (texture2D(t,u+d*3.231).rgb+texture2D(t,u-d*3.231).rgb)*.0703; gl_FragColor = vec4(c,1.); }', { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.out = M(`uniform sampler2D t,b0,b1,b2,b3,b4; uniform float gold, bloom; 
      vec3 aces(vec3 x){ x*=.92; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec3 c = texture2D(t,u).rgb, b = texture2D(b0,u).rgb*.30+texture2D(b1,u).rgb*.28+texture2D(b2,u).rgb*.26+texture2D(b3,u).rgb*.24+texture2D(b4,u).rgb*.24;
        c += b*bloom*vec3(1.05,.97,.92)*(.55+.35*gold); vec2 v = (u-.5)*vec2(1.,.9); c *= 1.-dot(v,v)*.62; c = mix(c, c*vec3(1.18,1.02,.78), gold*.6);
        c = aces(c*1.08); c = mix(vec3(dot(c,vec3(.3,.59,.11))), c, 1.07); c = pow(c, vec3(1./2.2)); c = c*.985+vec3(.013,.007,.011); // 검정을 살짝 띄워 부드럽게
        float n = fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); gl_FragColor = vec4(c+(n-.5)/255.,1.); }`,
      { t: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, b4: { value: null }, gold: { value: 0 }, bloom: { value: 1 } });
  }
  size(w, h) { this.main.setSize(w, h); let a = w, b = h; for (const m of this.mips) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m[0].setSize(a, b); m[1].setSize(a, b); } }
  pass(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.s, this.cam); }
  level(q) { const n = q ? 0 : 4; if (this.main.samples !== n) { this.main.dispose(); this.main.samples = n; } this.n = [5, 5, 4, 0][q]; this.out.uniforms.bloom.value = this.n ? 1 : 0; }
  render(scene, cam, gold, gems) {
    const u = gems.u, glass = gems.glassCount > 0;
    u.glassPass.value = glass ? 1 : 0;
    const r = this.r, sh = r.shadowMap.autoUpdate; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); r.shadowMap.autoUpdate = false;
    if (glass) {
      // 블룸 계산 전, 첫 번째 축소 버퍼를 굴절용으로 잠시 빌린다.
      // 기존 깊이 버퍼를 유지해 앞에 놓인 불투명 원석은 투명 원석을 가린다.
      const target = this.mips[0][0], clear = r.autoClear;
      this.pass(this.copy, target);
      u.behind.value = target.texture;
      u.pixels.value.set(this.main.width, this.main.height);
      u.glassPass.value = 2;
      r.setRenderTarget(this.main);
      r.autoClear = false;
      try { r.render(gems.obj, cam); }
      finally { r.autoClear = clear; u.glassPass.value = 0; u.behind.value = null; }
    }
    let src = this.main.texture; if (this.n !== 0) { this.bright.uniforms.t.value = src; this.bright.uniforms.px.value.set(1 / this.main.width, 1 / this.main.height); this.pass(this.bright, this.mips[0][0]);
    this.mips.forEach((m, i) => { if (i >= (this.n || 5)) { this.out.uniforms['b' + i].value = this.mips[(this.n || 5) - 1][0].texture; return; } const u = this.blur.uniforms; u.t.value = i ? this.mips[i - 1][0].texture : m[0].texture; u.d.value.set(1 / m[0].width, 0); this.pass(this.blur, m[1]); u.t.value = m[1].texture; u.d.value.set(0, 1 / m[0].height); this.pass(this.blur, m[0]); this.out.uniforms['b' + i].value = m[0].texture; }); }
    this.out.uniforms.t.value = src; this.out.uniforms.gold.value += (gold - this.out.uniforms.gold.value) * .05; this.pass(this.out, null); r.shadowMap.autoUpdate = sh;
  }
};
