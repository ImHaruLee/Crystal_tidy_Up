// 원석 그리기: C++(wasm)이 만든 저마다 다른 결정을 버퍼 하나에 담아 불투명한 돌과 투명한 결정을 두 번에 나누어 그린다.
// 원석마다 "칸(slot)"을 하나 받고, 위치·회전·색·내포물 값은 데이터 텍스처에서 읽는다.
window.GS = window.GS || {};
{
  const MAXV = 540, TEX = 8;
  const HEAD = /* glsl */`
    precision highp float; precision highp int;`;
  const VERT = /* glsl */`${HEAD}
    uniform int glassPass;
    uniform float screen;
    flat out vec2 finishInfo;
    in vec3 position; in float slot; uniform highp sampler2D shapes; uniform int maxv;
    uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform highp sampler2D data;
    out vec3 vP, vN, vW, vWN, vVo; out float vM; flat out vec4 fA, fB, fC, fD, fE, fF, fQ;
    vec3 rot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
    void main(){
      int s = int(slot + .5);
      vec4 a = texelFetch(data, ivec2(0,s),0), q = texelFetch(data, ivec2(1,s),0);
      if(a.w <= 0.){ gl_Position = vec4(2.,2.,2.,1.); return; }
      fA = texelFetch(data, ivec2(2,s),0); fB = texelFetch(data, ivec2(3,s),0); fC = texelFetch(data, ivec2(4,s),0);
      fD = texelFetch(data, ivec2(5,s),0); fE = texelFetch(data, ivec2(6,s),0); fF = texelFetch(data, ivec2(7,s),0); fQ = q;
      // 같은 인스턴스 버퍼를 쓰고, 이번 차례에 필요 없는 결정은 정점 단계에서 제외한다.
      if(glassPass != 0 && (glassPass == 2) != (fA.w < 4.5 && fC.z > 0.)){
        gl_Position=vec4(2.,2.,2.,1.); return;
      }
      int tpl = int(fF.w + .5), form = tpl / 8;
      float polish = form >= 24 && form <= 26 ? 1. : (form == 3 ? .18 : .55);
      finishInfo = vec2(a.w, polish);
      int k = ((screen > .5 ? 0 : tpl)*maxv + gl_VertexID)*2; vec4 P = texelFetch(shapes, ivec2(k%2048, k/2048), 0); vec3 nn = texelFetch(shapes, ivec2(k%2048 + 1, k/2048), 0).xyz;
      if(dot(nn,nn) < .1){ gl_Position = vec4(2.,2.,2.,1.); return; }
      vec3 w = rot(q, P.xyz*a.w) + a.xyz;
      vP = P.xyz; vN = nn; vM = P.w; vW = w; vWN = rot(q, nn);
      vVo = rot(vec4(-q.xyz,q.w), cameraPosition - w);
      gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
    }`;
  // 가게, 도감, 확대창과 초기 경량 재질이 함께 쓰는 광택과 투과광.
  const FINISH = /* glsl */`
    flat in vec2 finishInfo;
    uniform mat4 viewMatrix;
    uniform highp sampler2D behind;
    uniform vec2 pixels;
    vec3 finishStone(vec3 base, vec3 N, vec3 V, float nv) {
      if(vM > .5) return base; // 결정 밑의 모암은 그대로 거칠게 둔다.
      // 거친 금속은 창문 모양과 섬광 대신 넓고 부드러운 명암만 남긴다.
      if(fA.w == 3. && fC.y > 0.) {
        float diffuse = clamp(dot(N,L)*.5+.5,0.,1.);
        float broad = pow(max(0.,dot(N,normalize(L+V))),9.);
        vec3 iron = mix(fE.rgb, fA.rgb, .14 + .86*diffuse) + fD.rgb * broad*.38;
        return mix(base, iron, fC.y);
      }
      vec3 R = reflect(-V,N);
      float polish = finishInfo.y, rim = pow(1.-nv, 4.);
      float clear = fA.w < 4.5 ? fC.z : 0.;
      if(clear > 0.) {
        // 실제 장면의 색을 표면 법선 방향으로 굴절시킨다. 도감은 밝은 촬영대에서 본다.
        vec3 ray = refract(-V,N,.65);
        float depth = .38 + 1.4 * nv;
        vec3 light = mix(vec3(.32,.23,.14), vec3(1.,.96,.84), smoothstep(-.85,.35,ray.y));
        if(screen < .5) {
          vec2 bend = (mat3(viewMatrix) * (ray + V)).xy;
          float radius = finishInfo.x * pixels.y * 1.55 / max(1.,distance(cameraPosition,vW));
          vec2 uv = (gl_FragCoord.xy + bend * radius * depth) / pixels;
          light = textureLod(behind,clamp(uv,.001,.999),0.).rgb;
        }
        vec3 tint = exp(-depth * (1. - sqrt(clamp(fA.rgb,0.,1.))) * 1.55);
        float clarity = clamp(clear * (.57 + .54*fB.x - .18*fB.y), 0., .86);
        base = mix(base, light*tint + fD.rgb*.05, clarity * (1.-.85*rim));
        base += fD.rgb * (.08 + .11*rim) * clear * (1.-nv);
      }
      // 창살 두 줄이 비치는 큰 창과 작은 황동등. 시점에 따라 반사 위치가 바뀐다.
      vec2 pane = vec2(dot(R,vec3(.80,0.,.60)),dot(R,vec3(.30,.866,-.40)));
      vec2 edge = abs(pane) / vec2(.32,.48);
      float windowLight = (1.-smoothstep(.82,1.,max(edge.x,edge.y))) * smoothstep(.42,.65,R.z);
      windowLight *= .2 + .8*smoothstep(.012,.045,min(abs(pane.x),abs(pane.y)));
      float spot = max(0.,dot(R,normalize(vec3(.65,.42,.68))));
      float spec = pow(max(dot(R,L),0.),mix(40.,145.,polish));
      float fresnel = .035 + .965*rim;
      vec3 reflections = vec3(1.,.976,.90)*windowLight + vec3(1.,.83,.59)*pow(spot,95.)*1.65;
      float sparkle = pow(max(0.,cos(time*2.15 + fD.w*105.)),18.);
      base += (reflections + key*spec*(1.+2.6*sparkle)) * polish * (.66 + fresnel);
      // 윤곽 전체에 흰 띠가 생기지 않도록 원석색을 섞고 점광원은 유지한다.
      vec3 edgeLight = mix(fA.rgb, sky, .35);
      return base + edgeLight*rim*(.035 + .12*polish);
    }
  `;

  // 표면(mat): 0 투명 1 우윳빛 2 돌 3 금속 4 비단결 5 섬광 6 오팔   무늬(pat): CRYSTALS.md 참고
  const FRAG = /* glsl */`${HEAD}
    uniform vec3 cameraPosition, L, sky, ground, key; uniform float time, floorY, screen; uniform highp sampler3D noiseT, cellT;
    in vec3 vP, vN, vW, vWN, vVo; in float vM; flat in vec4 fA, fB, fC, fD, fE, fF, fQ; out vec4 o;
    ${FINISH}
    vec3 rot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
    float h1(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    vec3 h3(vec3 p){ return vec3(h1(p),h1(p+31.7),h1(p+73.1)); }
    float ns(vec3 x){ return textureLod(noiseT, x/16., 0.).r; }
    float fbm(vec3 p){ return textureLod(noiseT, p/16., 0.).g; }
    vec2 vor(vec3 x, out vec3 id){ vec2 h=texelFetch(cellT, ivec3(floor(x*8.))&63, 0).ba; id=vec3(h, fract(h.x*7.31+h.y*3.77)); return textureLod(cellT, x/8., 0.).rg*1.5; }
    vec3 rainbow(float h){ return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67))); }
    vec3 pastel(float h){ return mix(vec3(1.), rainbow(h), .55); }
    float lum(vec3 c){ return dot(c, vec3(.3,.55,.15)); }
    // 부드러운 조명 상자: 왼쪽 위의 큰 창, 따뜻한 등, 낮은 되비침
    vec3 env(vec3 d){
      vec3 c = mix(ground, sky, smoothstep(-.55,.85,d.y));
      c *= .70+.30*smoothstep(-.5,.6,sin(d.x*4.+d.z*2.6+1.)*sin(d.y*4.6+.6));
      c += key*(smoothstep(.70,.96,dot(d,L))*1.5 + smoothstep(.97,.999,dot(d,L))*2.6);
      c += key*vec3(1.,.82,.66)*smoothstep(.86,.98,dot(d,vec3(.725,.532,.436)))*1.2;
      c += sky*smoothstep(.80,.97,dot(d,vec3(-.199,.348,.916)))*.8;
      c += key*vec3(1.,.78,.80)*smoothstep(.90,.985,dot(d,vec3(.348,-.497,.795)))*.8;
      return c; }
    vec3 mid, lite, deep, col2, sd; float freq, ph, inc, glint;
    // 무늬: 지점 s의 색
    vec3 pattern(int pat, vec3 s, float nv){
      vec3 m = mid; glint = 0.;
      if(pat==1){ vec3 a=normalize(h3(sd)-.5); float d=length(s*vec3(1.,1.25,1.)-a*.9)+.22*fbm(s*1.8+sd); float t=.5+.5*sin(d*(13.+15.*freq)+ph*6.); float u=.5+.5*sin(d*(31.+20.*freq)+ph*9.);
        m = mix(mid, col2, smoothstep(.42,.72,t)*.9); m = mix(m, lite, smoothstep(.70,.95,u)*.55); m = mix(m, deep, smoothstep(.80,.98,1.-u)*.25); }
      else if(pat==2){ vec3 a=normalize(h3(sd)-.5)*.9, b=normalize(h3(sd+5.)-.5)*.9, q=normalize(h3(sd+9.)-.5)*1.1; float d=min(min(length(s-a),length(s-b)+.13),length(s-q)+.27)+.16*fbm(s*2.2+sd);
        float t=d*(17.+freq*18.)+ph*6.; t=.5+.5*sin(t)+.28*sin(t*2.7+1.)+.12*sin(t*6.1); m=mix(mix(deep,col2,.35),mid,smoothstep(0.,.65,t)); m=mix(m,lite,smoothstep(.75,1.25,t)*.8); }
      else if(pat==3){ vec3 id; float w=fbm(s*2.+sd); vec2 v=vor(s*(1.5+freq*1.5)+sd+w*.9,id); m=mix(mid,lite,.5*fbm(s*3.+sd)); float wd=.03+.14*inc; m=mix(col2,m,smoothstep(wd*.3,wd,v.y-v.x+.05*ns(s*14.))); }
      else if(pat==4){ m=mix(mix(mid,deep,.55),mid,smoothstep(.2,.65,fbm(s*2.6+sd))); m=mix(m,lite,.3*smoothstep(.55,.8,fbm(s*5.+sd))); vec3 id; vec2 v=vor(s*8.+sd,id); float py=step(.62-.25*inc,id.x)*smoothstep(.34,.18,v.x);
        glint=py*(.45+3.2*pow(abs(dot(normalize(id-.5),normalize(normalize(vVo)+rot(vec4(-fQ.xyz,fQ.w),L)))),5.)); m=mix(m,col2,py*.8); }
      else if(pat==5){ float y=smoothstep(-.45,.70,s.y+.22*(fbm(s*3.+sd)-.5)); m=mix(mix(col2,lite,.5),mid,y); m=mix(m,mix(mid,deep,.45),smoothstep(.65,1.,y)*.8); }
      else if(pat==6){ float y=s.y+.10*(fbm(s*3.+sd)-.5)+(ph-.5)*.35; m=mix(col2,vec3(.97,.98,.92),smoothstep(-.35,-.08,y)); m=mix(m,mid,smoothstep(.0,.28,y)); }
      else if(pat==8){ float n=fbm(s*2.4+sd), y=smoothstep(.75,-.65,s.y); m=mix(mid,col2,smoothstep(.62-.24*y-.10*inc,.70-.12*y,n+.12*ns(s*11.))*.92); }
      else if(pat==9){ float z=(s.y+.55*length(s.xz))*(3.2+3.*freq)+ph; float g=smoothstep(.30,.06,abs(fract(z)-.5))*(.6+.4*ns(s*7.)); m=mix(mid,col2,g*.75*smoothstep(-.8,.1,s.y+.5)); }
      else if(pat==10){ float n=fbm(s*(1.15+freq)+sd)+.28*(s.y*(ph-.5)*2.); m=mix(mid,col2,smoothstep(.46,.60,n)); m=mix(m,lite,.35*smoothstep(.55,.8,fbm(s*3.6+sd))); }
      return m; }
    void main(){
      int mat = int(fA.w+.5), pat = int(fC.x+.5);
      mid=fA.rgb; lite=fD.rgb; deep=fE.rgb; col2=fF.rgb; float clar=fB.x; inc=fB.y; freq=fB.z; ph=fB.w; float needle=pat==7?.75:fC.y, sheen=fC.z, glow=fC.w, seed=fD.w;
      vec3 N=normalize(vN), V=normalize(vVo), wN=normalize(vWN), wV=normalize(cameraPosition-vW); if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02);
      sd=vec3(seed*37.1,seed*91.7,seed*53.3); vec3 p=vP, c; float nv=clamp(dot(N,V),0.,1.), ndl=dot(wN,L), nl=max(ndl,0.), wrap=clamp(ndl*.5+.5,0.,1.);
      vec3 R=reflect(-wV,wN), H=normalize(L+wV); float nh=max(dot(wN,H),0.), fr=.68*pow(1.-nv,5.); vec3 amb=mix(ground,sky,wN.y*.5+.5);
      vec3 Lo=rot(vec4(-fQ.xyz,fQ.w),L);

      // 무늬와 되비침은 여기서 한 번씩만 부른다: 부를 때마다 셰이더 준비 시간이 그만큼 늘어난다
      vec3 rd=refract(-V,N,.65), er=vec3(0.), pt=vec3(0.); float b0=dot(p,rd), t=-b0+sqrt(max(b0*b0-dot(p,p)+.95,.025));
      if(vM<=.5){ er=env(R); pt=pattern(pat,mat==0?p+rd*t*.38:mat==1||mat>4?p+rd*.28:p,nv); }

      if(vM>.5){ // 모암: 결정이 뿌리내린 거친 바위
        float n=fbm(p*4.+sd), g=ns(p*17.+sd); vec3 rk=mix(vec3(.23,.17,.14),vec3(.52,.43,.36),n); rk=mix(rk,mix(vec3(.40,.38,.38),mid,.35),smoothstep(.35,.8,ph)*.6); rk*=.75+.5*g; rk=mix(rk,vec3(.80,.74,.68),step(.90,h1(floor(p*15.)+sd))*.5);
        c=rk*(amb*.75+key*wrap*wrap*.95); c+=mid*.10*smoothstep(-.6,.5,p.y); // 결정이 흘린 빛이 바위에 물든다
        c+=key*pow(nh,24.)*.08;
      } else if(mat==2){ // 돌
        vec3 b=pt; b*=.90+.20*fbm(p*7.+sd); c=b*(amb*.78+key*(wrap*wrap*.55+nl*.45)+.05); c+=b*vec3(1.,.72,.6)*pow(1.-abs(ndl),3.)*.10;
        c+=er*(.04+.5*fr)*.75+key*pow(nh,46.)*.30+col2*glint*1.1;
      } else if(mat==3){ // 금속
        vec3 b=pt; float st=.86+.22*ns(p*vec3(3.,22.,3.)+sd);
        if(pat==11){ float f=nv*1.05+.45*fbm(p*2.1+sd)+p.y*.35+ph; b=mix(b,rainbow(f)*.95+.05,.72); }
        c=b*(er*1.25*st+amb*.30+key*nl*.30); c+=mix(b,vec3(1.),.4)*fr*lum(er)*.9+b*key*pow(nh,70.)*1.5;
      } else if(mat==4){ // 비단결: 섬유를 따라 흐르는 빛띠
        vec3 b=pt; float fib=ns(vec3(p.x*34.,p.y*1.6,p.z*34.)+sd), wob=(fib-.5)*.22; vec3 T=normalize(vec3(wob+.10*sin(p.y*3.+ph*6.),1.,wob)), Ho=normalize(V+Lo);
        float th=dot(T,Ho), band=pow(sqrt(max(1.-th*th,0.)),42.); float cat=exp(-pow((p.y-.35*dot(normalize(vec3(V.x,0.,V.z)+1e-3),vec3(.7,0.,.7))-(ph-.5)*.4)*2.6,2.));
        c=mix(mix(b,deep,.45),b,.35+.65*fib)*(amb*.7+key*wrap*.65); c+=mix(lite,b,.25)*key*band*(.30+.65*cat); c+=b*pow(clamp(.5-.5*dot(V,Lo),0.,1.),2.)*.4+er*fr*.6;
      } else if(mat==1||mat==5||mat==6){ // 속으로 빛이 번지는 돌
        vec3 b=pt; float n=fbm(p*1.9+rd*.5+sd);
        float back=pow(clamp(dot(normalize(p+rd*t),Lo)*-.5+.62,0.,1.),1.6);
        c=mix(b,lite,.18+.38*n*(1.-.4*clar))*(amb*.62+key*wrap*.66); c+=mix(b,b*b*1.6,.4)*exp(-t*.85)*key*.42; c+=b*vec3(1.05,.92,.86)*back*.34; // 가장자리로 새어 나오는 온기
        if(mat==5){ vec3 ax=normalize(h3(sd+4.)-vec3(.5,.25,.5)), hv=normalize(V+Lo); float w=.35*fbm(p*2.3+sd), a=smoothstep(.18,1.02,dot(normalize(p*vec3(1.,1.3,1.)+rd*.4),normalize(hv+ax*.45))+w-.15);
          vec3 fl=pat==11||pat==0&&lum(mid)<.16?mix(rainbow(.55+a*.55+ph*.35+w),col2,.35)*1.25:mix(col2,rainbow(a*.4+ph)*.8+.2,.22)*1.2; c=mix(c,fl*(.55+.6*wrap),clamp(a*(.55+.55*sheen),0.,.88)); }
        if(mat==6){ for(int k=0;k<2;k++){ vec3 id; vec2 v=vor((p+rd*(.10+.28*float(k)))*(2.8+freq*2.4+float(k)*1.5)+sd+float(k)*9.,id); vec3 dir=normalize(id-.5); float a=dot(dir,V)*.5+.5, on=smoothstep(.40,.95,sin(a*8.+id.x*6.+time*.12)*.5+.5)*smoothstep(.0,.32,v.y-v.x);
            c=mix(c,mix(c,rainbow(id.y*.5+a*.9+ph*.3)*1.2,.85),on*(k==0?.78:.5)*(.5+.5*sheen)); } }
        c+=er*(.035+.9*fr)*1.05*pastel(nv*1.3+n+ph)+key*(pow(nh,90.)*.75+pow(nh,14.)*.10)+col2*glint;
      } else { // 투명한 결정: 꺾여 들어간 빛이 안에서 부드럽게 번진다
        vec3 q=p+rd*t;
        vec3 bx=normalize(h3(sd+2.)-.5), by=normalize(cross(bx,vec3(.31,.83,.47))), bz=cross(bx,by);
        vec3 qq=vec3(dot(q,bx),dot(q,by),dot(q,bz))*1.9+sd*.13, cell=floor(qq)+.5, f=abs(fract(qq)-.5), bl=cell-sd*.13+(h3(cell+sd)-.5)*1.1; float edge=smoothstep(.5,.30,max(f.x,max(f.y,f.z)));
        vec3 bn=normalize(mix(normalize(q),normalize(bx*bl.x+by*bl.y+bz*bl.z),.30+.45*edge)), r1=reflect(rd,-bn), wr=rot(fQ,r1); // 모서리에서 풀리는 안쪽 면
        float g=lum(env(wr))*.66+lum(env(rot(fQ,normalize(rd+bn*.35))))*.34;
        vec3 s1=p+rd*t*.38, m=pt, dp=mix(deep,m*m,.45), lt=mix(lite,m,.18);
        float cloud=smoothstep(.46,.80,fbm(s1*(1.9+freq)+sd))*.6+smoothstep(.5,.8,fbm((p+rd*t*.75)*2.6+sd))*.4, thick=clamp(t*.55,0.,1.1);
        c=mix(dp,m,smoothstep(.10,.95,g+.12-.20*thick)); c=mix(c,lt,smoothstep(.80,2.1,g)*.85);
        c+=m*(.07+.20*wrap)*key; c+=mix(m,lt,.5)*exp(-t*1.3)*key*.30; // 얇은 곳과 모서리가 환하게
        c+=mix(m,lt,.6)*pow(clamp(dot(rd,-Lo)*-.5+.5,0.,1.),2.)*.16+m*smoothstep(-.8,.9,p.y)*.06;
        c=mix(c,mix(m,lt,.6)*(.52+.42*wrap),clamp(cloud*(.25+inc)*(1.3-clar)*.85,0.,.5)); // 결정 속 구름
        if(needle>.05){ float nd=0.; for(int i=1;i<4;i++){ vec3 s=p+rd*t*(float(i)*.25), u=normalize(h3(sd+float(i))-vec3(.5,.1,.5)), a=normalize(cross(u,vec3(.3,.2,1.))), bb=cross(u,a); vec2 w=vec2(dot(s,a),dot(s,bb))*8., ce=floor(w); w=fract(w)-.5-(vec2(h1(vec3(ce,1.)),h1(vec3(ce,4.)))-.5)*.6;
            nd+=step(1.-needle*.72,h1(vec3(ce,seed*9.)))*smoothstep(.10,.02,length(w)); } c=mix(c,(pat==7?col2:vec3(1.,.76,.36))*(.65+.8*wrap),clamp(nd,0.,1.)*.82); }
        if(pat==11) c=mix(c,rainbow(nv*.9+.4*fbm(p*1.6+sd)+p.y*.3+ph)*(.45+.7*g),.45);
        vec3 film=pastel(nv*1.15+.5*ns(p*1.4+sd)+ph); float F=.046+.954*fr;
        c=mix(c,er*film,clamp(F*.85,0.,.8)); c+=er*film*.045; c+=rainbow(nv*1.6+ph+q.x*.4)*smoothstep(1.0,2.4,g)*.16*clar; // 옅은 무지개
        c+=key*(pow(nh,160.)*1.5+pow(nh,20.)*.07)+col2*glint;
      }
      c=finishStone(c,wN,wV,nv);
      c*=mix(.46,1.,smoothstep(-.05,1.2,vW.y-floorY));
      c+=(lite*.30+.05)*max(glow,0.)*(.35+.65*pow(1.-nv,1.5)); c*=1.+.28*max(glow,0.); c=mix(c,c*.42+vec3(.02,.012,.02),clamp(-glow,0.,1.));
      if(fE.w>.5){ float w=pow(.5+.5*sin(dot(vW,vec3(2.2,1.7,1.))*1.6-time*2.),10.); c+=vec3(1.,.88,.62)*(w*.8+.30*pow(1.-nv,2.)); }
      if(screen>.5){ c=c/(1.+max(c-.70,0.)*.60); c=pow(clamp(c,0.,1.),vec3(1./2.2)); }
      o=vec4(c,1.);
    }`;

  // 가게를 바로 열기 위한 가벼운 모습. 진짜 셰이더가 준비되면 바꿔 끼운다.
  const LITE = /* glsl */`${HEAD}
    uniform vec3 cameraPosition, L, sky, ground, key; uniform float time, floorY, screen;
    in vec3 vP, vN, vW, vWN, vVo; in float vM; flat in vec4 fA, fB, fC, fD, fE, fF, fQ; out vec4 o;
    ${FINISH}
    void main(){ vec3 N=normalize(vWN), V=normalize(cameraPosition-vW); float d=dot(N,L), w=clamp(d*.5+.5,0.,1.), nv=clamp(dot(N,V),0.,1.), nh=max(dot(N,normalize(L+V)),0.), glow=fC.w;
      vec3 b=mix(mix(fE.rgb,fA.rgb,smoothstep(.05,.6,w)),fD.rgb,smoothstep(.5,1.,w)*.55); if(vM>.5) b=vec3(.42,.35,.30);
      vec3 c=b*(mix(ground,sky,N.y*.5+.5)*.6+key*w*.75); if(vM<.5) c+=mix(fA.rgb,sky,.35)*pow(1.-nv,4.)*.13+key*(pow(nh,60.)*.8+pow(nh,12.)*.08);
      c=finishStone(c,N,V,nv);
      c*=mix(.46,1.,smoothstep(-.05,1.2,vW.y-floorY)); c+=(fD.rgb*.30+.05)*max(glow,0.)*.7; c=mix(c,c*.42,clamp(-glow,0.,1.)); if(fE.w>.5) c+=vec3(.25,.22,.15);
      if(screen>.5) c=pow(clamp(c,0.,1.),vec3(1./2.2)); o=vec4(c,1.); }`;

  const T3 = [];
  function tex3(i) { // 두 렌더러가 함께 쓰는 잡음 텍스처
    if (T3[i]) return T3[i]; const w = GS.wasm, p = i ? w.tex_cells() : w.tex_noise(), t = T3[i] = new THREE.Data3DTexture(new Uint8Array(w.memory.buffer, p, 64 ** 3 * 4).slice(), 64, 64, 64);
    t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
  // 모양 돌려쓰기: 모양마다 틀 8개만 빚어 두고, 색·무늬·크기는 돌마다 따로 준다.
  const VARS = 8, FORMS_N = 29, tplOf = (form, seed) => form * VARS + (seed >>> 9) % VARS, tplSeed = tpl => Math.imul(tpl + 11, 0x9e3779b1) >>> 0;
  function shapeTex(rows) { const h = Math.ceil(rows * 2 / 2048), t = new THREE.DataTexture(new Float32Array(2048 * h * 4), 2048, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }
  function carve(tex, at, form, seed, detail, maxv) {
    const w = GS.wasm, buf = w.mesh_buf(), n = w.gem_build(form, seed, detail, buf, maxv), M = new Float32Array(w.memory.buffer, buf, n * 7), D = tex.image.data; let o = at * maxv * 8;
    D.fill(0, o, o + maxv * 8); for (let i = 0, k = 0; i < n; i++, k += 7, o += 8) { D[o] = M[k]; D[o + 1] = M[k + 1]; D[o + 2] = M[k + 2]; D[o + 3] = M[k + 6]; D[o + 4] = M[k + 3]; D[o + 5] = M[k + 4]; D[o + 6] = M[k + 5]; } tex.needsUpdate = true;
  }
  const uniforms = tex => ({
    glassPass: { value: 0 }, behind: { value: null }, pixels: { value: new THREE.Vector2(1, 1) },
    data: { value: tex }, noiseT: { value: null }, cellT: { value: null }, shapes: { value: null }, maxv: { value: MAXV }, time: { value: 0 }, floorY: { value: -9 }, screen: { value: 0 },
    L: { value: new THREE.Vector3(-.55, .75, .4).normalize() }, sky: { value: new THREE.Color(.72, .74, .80) }, ground: { value: new THREE.Color(.10, .07, .09) }, key: { value: new THREE.Color(1.0, .93, .82) } });

  // 투과율은 연출용 상대값. 같은 유리질이라도 흑요석은 배경이 비치지 않는다.
  const transmission = {
    selenite: .16, blue_chalcedony: .20, calcite_honey: .39,
    obsidian: 0, clear_quartz: 1, herkimer: 1, aquamarine: .94, japan_twin: .93,
    smoky_quartz: .64, amethyst: .72, citrine: .81, fluorite: .84, rutilated_quartz: .66,
    phantom_quartz: .68, ruby: .52, almandine: .40, cavansite: .22, vanadinite: .28,
  };
  const clarityOf = gem => transmission[gem.id] ?? (gem.mat === 0 ? .76 : 0);
  let rich = false;
  class Batch {
    constructor(slots) {
      this.n = slots; this.glassCount = 0; this.data = new Float32Array(slots * TEX * 4);
      this.tex = new THREE.DataTexture(this.data, TEX, slots, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
      this.free = Array.from({ length: slots }, (_, i) => slots - 1 - i); this.top = 0; this.used = new Uint8Array(slots);
    }
    mesh(maxv = MAXV) {
      this.maxv = maxv; this.single = maxv !== MAXV; const g = this.geo = new THREE.InstancedBufferGeometry(), ids = new Float32Array(this.n).map((_, i) => i);
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxv * 3), 3)); g.setAttribute('slot', new THREE.InstancedBufferAttribute(ids, 1)); g.instanceCount = this.single ? 1 : 0;
      const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: rich ? FRAG : LITE, uniforms: uniforms(this.tex) }), N = FORMS_N * VARS; this.u = mat.uniforms;
      this.shapes = shapeTex(this.single ? maxv : N * maxv); this.u.shapes.value = this.shapes; this.u.maxv.value = maxv;
      if (!this.single) for (let t = 0; t < N; t++) carve(this.shapes, t, Math.floor(t / VARS), tplSeed(t), 0, maxv);
      const m = this.obj = new THREE.Mesh(g, mat); m.frustumCulled = false; return m;
    }
    finish() { // 진짜 셰이더 재질. 준비가 끝난 뒤에 this.obj.material로 끼운다
      this.u.noiseT.value = tex3(0); this.u.cellT.value = tex3(1); return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u });
    }
    write(slot, kind, seed, detail, shiny) {
      const form = shape(kind, seed), tpl = tplOf(form, seed); if (this.single) carve(this.shapes, 0, form, tplSeed(tpl), detail, this.maxv);
      const t = traits(kind, seed), D = this.data, o = slot * TEX * 4, [li, mi, de, c2] = palette(kind, t), G = GS.GEMS[kind], ph = GS.formId(G.id, seed) === 40;
      // 섬광과 오팔(5·6) 외에는 같은 채널에 원석별 투과율을 담는다.
      const sheen = G.mat >= 5 ? t[12] : clarityOf(G);
      // 금속의 거칠기와 석영의 침상 내포물은 서로 배타적이라 같은 채널을 쓴다.
      const detailValue = G.mat === 3 ? (G.roughness ?? 0)
        : G.mat === 0 && G.family === '석영' && t[10] > .55 ? t[10] * .5 : 0;
      D.set([0, 0, 0, 0, 0, 0, 0, 1, mi.r, mi.g, mi.b, G.mat, t[3], t[4], t[5], t[6], ph ? 9 : G.pat, detailValue, sheen, 0, li.r, li.g, li.b, t[13], de.r, de.g, de.b, shiny ? 1 : 0, ...(ph ? [.93, .95, .97] : [c2.r, c2.g, c2.b]), tpl], o);
      return t;
    }
    add(kind, seed, shiny = false) {
      if (!this.free.length) return null;
      const i = this.free.pop(); this.used[i] = 1; if (i >= this.top) { this.top = i + 1; this.geo.instanceCount = this.top; }
      const t = this.write(i, kind, seed, 0, shiny);
      const glass = clarityOf(GS.GEMS[kind]) > 0;
      if (glass) this.glassCount++;
      return { i, o: i * TEX * 4, size: t[7], glass };
    }
    remove(s) {
      if (s.glass) this.glassCount--;
      this.data[s.o + 3] = 0; this.used[s.i] = 0; this.free.push(s.i);
      while (this.top > 0 && !this.used[this.top - 1]) this.top--; this.free.sort((a, b) => b - a); this.geo.instanceCount = this.top;
    }
  }
  const shape = (kind, seed) => { const f = GS.formId(GS.GEMS[kind].id, seed); return f === 40 ? 1 : f; };
  function traits(kind, seed) { const w = GS.wasm, b = w.trait_buf(); w.gem_traits(shape(kind, seed), seed, b); return Array.from(new Float32Array(w.memory.buffer, b, 16)); }
  function palette(kind, t) { // 같은 종류라도 돌마다 색이 조금씩 다르다
    const g = GS.GEMS[kind];
    return [...g.c, g.c2 || g.c[2]].map((h, i) => { const c = new THREE.Color(h), x = {}; c.getHSL(x, THREE.SRGBColorSpace);
      return c.setHSL((x.h + t[0] * .022 + 1) % 1, Math.min(1, x.s * (.80 + .4 * t[1])), Math.min(.98, Math.max(.04, x.l * (1 + t[2] * .13))), THREE.SRGBColorSpace); });
  }

  // ---- 아이콘과 돋보기: 가게 화면의 렌더러를 빌려 작은 화면에 그린다(셰이더를 두 번 준비하지 않게) ----
  let R2, scene2, cam2, one, insp = null; const RT = {}, early = [];
  function side() {
    if (one) return; if (!R2) { R2 = new THREE.WebGLRenderer({ alpha: true }); R2.debug.checkShaderErrors = false; }
    scene2 = new THREE.Scene(); cam2 = new THREE.PerspectiveCamera(26, 1, .1, 50); cam2.position.set(0, .55, 5.1); cam2.lookAt(0, 0, 0);
    one = new Batch(1); scene2.add(one.mesh(9000)); one.u.screen.value = 1; if (rich) one.obj.material = one.finish();
  }
  function snap(px) { // px 크기로 그려서 캔버스로 돌려준다
    const t = RT[px] ||= Object.assign(new THREE.WebGLRenderTarget(px, px, { samples: 4 }), { cv: Object.assign(document.createElement('canvas'), { width: px, height: px }), buf: new Uint8Array(px * px * 4), img: new ImageData(px, px) });
    const c = R2.getClearColor(new THREE.Color()), a = R2.getClearAlpha(), sh = [R2.shadowMap.autoUpdate, R2.shadowMap.needsUpdate]; R2.shadowMap.autoUpdate = R2.shadowMap.needsUpdate = false;
    R2.setClearColor(0, 0); R2.setRenderTarget(t); R2.render(scene2, cam2); R2.readRenderTargetPixels(t, 0, 0, px, px, t.buf); R2.setRenderTarget(null); R2.setClearColor(c, a); [R2.shadowMap.autoUpdate, R2.shadowMap.needsUpdate] = sh;
    const D = t.img.data, w = px * 4; for (let y = 0; y < px; y++) D.set(t.buf.subarray((px - 1 - y) * w, (px - y) * w), y * w);
    for (let i = 3; i < D.length; i += 4) { const k = D[i]; if (k && k < 255) { D[i - 1] = D[i - 1] * 255 / k; D[i - 2] = D[i - 2] * 255 / k; D[i - 3] = D[i - 3] * 255 / k; } } t.cv.getContext('2d').putImageData(t.img, 0, 0); return t.cv;
  }
  let cur = '', soft;
  function shot(cv, kind, seed, q, px, time, detail, shiny) {
    side(); const k = kind + ':' + seed + ':' + detail + shiny;
    if (cur !== k) { one.write(0, kind, seed, detail, shiny); cur = k; }
    one.data.set([0, 0, 0, 1, q.x, q.y, q.z, q.w], 0); one.tex.needsUpdate = true; one.u.time.value = time;
    const im = snap(px), c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(im, 0, 0, cv.width, cv.height);
    if (detail && px > 200) { // 은은한 빛 번짐: 작게 줄였다 늘려 겹친다
      soft ||= document.createElement('canvas'); soft.width = soft.height = 24; const s = soft.getContext('2d'); s.drawImage(cv, 0, 0, 24, 24); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .28; c.imageSmoothingQuality = 'high'; c.drawImage(soft, 0, 0, cv.width, cv.height); c.restore(); }
  }
  const POSE = new THREE.Quaternion().setFromEuler(new THREE.Euler(.28, .5, -.24));
  const kindOf = id => GS.GEMS.findIndex(g => g.id === id);
  GS.Gems = {
    use(r) { R2 = r; }, // 가게 렌더러 빌리기
    ready() { rich = true; if (one) one.obj.material = one.finish(); cur = ''; early.splice(0).forEach(f => f()); },
    Batch, traits, shape, kindOf, TEX, MAXV,
    pose: POSE,
    icon(id, px = 64, seed = 7) {
      const cv = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1); cv.width = cv.height = Math.round(px * d); cv.style.width = cv.style.height = px + 'px';
      const draw = () => shot(cv, kindOf(id), seed >>> 0, POSE, Math.round(px * d), 0, px > 90 ? 1 : 0, false); if (GS.wasm) { draw(); if (!rich) early.push(draw); } return cv;
    },
  };
  GS.Inspect = {
    open(cv, id, seed, shiny = false) {
      this.close(); const q = POSE.clone(), me = insp = { cv }; let vx = 0, vy = .35, drag = null, last = performance.now();
      const d = Math.min(2, window.devicePixelRatio || 1), px = Math.min(720, Math.round((cv.clientWidth || 300) * d)); cv.width = cv.height = px; cv.style.touchAction = 'none'; cv.style.cursor = 'grab';
      const dn = e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture?.(e.pointerId); }, up = () => drag = null;
      const mv = e => { if (!drag) return; vy = (e.clientX - drag[0]) * .6; vx = (e.clientY - drag[1]) * .6; drag = [e.clientX, e.clientY]; turn(vx * .018, vy * .018); };
      const turn = (x, y) => q.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, 0))).normalize();
      cv.addEventListener('pointerdown', dn); cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      me.off = () => { cv.removeEventListener('pointerdown', dn); cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); };
      const loop = now => { if (insp !== me) return; const dt = Math.min(.05, (now - last) / 1000); last = now;
        if (!drag) { turn(vx * dt, vy * dt); vx *= 1 - 2 * dt; vy += (.35 - vy) * dt * 1.5; }
        shot(cv, kindOf(id), seed >>> 0, q, px, now / 1000, 1, shiny); me.raf = requestAnimationFrame(loop); };
      loop(last);
    },
    close() { if (insp) { insp.off?.(); cancelAnimationFrame(insp.raf); insp = null; } },
  };
}
