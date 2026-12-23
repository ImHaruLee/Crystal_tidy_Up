// 작업대 위 원석 더미의 3D 물리: 위치 기반(PBD) 구체 + 격자 충돌 + 굴림 회전
typedef unsigned int u32;
extern "C" __attribute__((weak,no_builtin("memset"))) void* memset(void*d,int c,unsigned long n){unsigned char*p=(unsigned char*)d;while(n--)*p++=(unsigned char)c;return d;}
extern "C" __attribute__((weak,no_builtin("memcpy"))) void* memcpy(void*d,const void*s,unsigned long n){unsigned char*p=(unsigned char*)d;const unsigned char*q=(const unsigned char*)s;while(n--)*p++=*q++;return d;}
#define EXPORT extern "C" __attribute__((visibility("default")))
static inline float sq(float v){return __builtin_sqrtf(v);}
static inline float mn(float a,float b){return a<b?a:b;}
static inline float mx(float a,float b){return a>b?a:b;}

static const int N=420;
struct Body{ float x,y,z,r, px,py,pz,on, qx,qy,qz,qw, wx,wy,wz,sleep; }; // 16 floats
static Body B[N];
static float hw=5,hd=2.6f,cx=0,cz=3.2f,rim=.9f;
static const int GX=40,GZ=24,CELL=14;
static short grid[GX*GZ][CELL]; static unsigned char gn[GX*GZ];

EXPORT float* phys_bodies(){return &B[0].x;}
EXPORT int phys_max(){return N;}
EXPORT void phys_tray(float x,float z,float w,float d,float r){cx=x;cz=z;hw=w;hd=d;rim=r;for(int i=0;i<N;i++)B[i].sleep=0;}
EXPORT void phys_wake(float x,float z,float rad){
  for(int i=0;i<N;i++) if(B[i].on>0){float dx=B[i].x-x,dz=B[i].z-z; if(dx*dx+dz*dz<rad*rad)B[i].sleep=0;}
}
// 끌어당기기: 점(x,z) 쪽으로 물결치듯 밀어낸다(음수면 밀기)
EXPORT void phys_push(float x,float z,float rad,float f){
  for(int i=0;i<N;i++) if(B[i].on>0){float dx=B[i].x-x,dz=B[i].z-z,d2=dx*dx+dz*dz;
    if(d2<rad*rad){float d=sq(d2)+1e-4f,k=f*(1-d/rad);B[i].px-=dx/d*k;B[i].pz-=dz/d*k;B[i].py-=k*.35f;B[i].sleep=0;}}
}
static inline int gi(float v,float c,float h,int g){int k=(int)((v-c+h)/(2*h)*g);return k<0?0:k>=g?g-1:k;}

// 반환값: 이번 단계에서 난 충돌음 세기(ASMR 사운드용)
EXPORT float phys_step(float dt){
  float noise=0; const float g=-26.f;
  for(int i=0;i<N;i++){Body&b=B[i]; if(b.on<=0||b.sleep>30)continue;
    float vx=(b.x-b.px)*.985f,vy=(b.y-b.py)*.995f,vz=(b.z-b.pz)*.985f;
    float s2=vx*vx+vy*vy+vz*vz,m=.45f; if(s2>m*m){float k=m/sq(s2);vx*=k;vy*=k;vz*=k;}
    b.px=b.x;b.py=b.y;b.pz=b.z; b.x+=vx;b.y+=vy+g*dt*dt;b.z+=vz;
  }
  for(int it=0;it<4;it++){
    for(int i=0;i<GX*GZ;i++)gn[i]=0;
    for(int i=0;i<N;i++) if(B[i].on>0){int c=gi(B[i].z,cz,hd,GZ)*GX+gi(B[i].x,cx,hw,GX); if(gn[c]<CELL)grid[c][gn[c]++]=(short)i;}
    int rx=(int)(1.1f/(2*hw/GX))+1, rz=(int)(1.1f/(2*hd/GZ))+1;
    for(int i=0;i<N;i++){Body&a=B[i]; if(a.on<=0)continue;
      int ax=gi(a.x,cx,hw,GX),az=gi(a.z,cz,hd,GZ);
      int z0=az-rz<0?0:az-rz,z1=az+rz>=GZ?GZ-1:az+rz,x0=ax-rx<0?0:ax-rx,x1=ax+rx>=GX?GX-1:ax+rx;
      for(int gz=z0;gz<=z1;gz++)for(int gx=x0;gx<=x1;gx++){int c=gz*GX+gx;
        for(int k=0;k<gn[c];k++){int j=grid[c][k]; if(j<=i)continue; Body&b=B[j];
          if(a.sleep>30&&b.sleep>30)continue;
          float dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,R=(a.r+b.r)*.93f,d2=dx*dx+dy*dy+dz*dz;
          if(d2<R*R){
            if(d2<1e-6f){dx=.01f*((i&3)-1.5f);dy=.01f;dz=.01f*((j&3)-1.5f);d2=dx*dx+dy*dy+dz*dz;}
            float d=sq(d2),p=(R-d)/d*.5f*.82f; 
            if(R-d>.05f){a.sleep=0;b.sleep=0;if(!it)noise+=R-d;}
            float wa=a.sleep>30?0.f:1.f,wb=b.sleep>30?0.f:1.f; if(wa+wb<1.5f)p*=2;
            a.x-=dx*p*wa;a.y-=dy*p*wa;a.z-=dz*p*wa; b.x+=dx*p*wb;b.y+=dy*p*wb;b.z+=dz*p*wb;
            if(!it){ // 접촉 마찰: 상대 접선 속도를 줄인다
              float rvx=(b.x-b.px)-(a.x-a.px),rvz=(b.z-b.pz)-(a.z-a.pz),f=.10f;
              a.px-=rvx*f*wa;a.pz-=rvz*f*wa;b.px+=rvx*f*wb;b.pz+=rvz*f*wb;}
          }}}
      if(a.sleep>30)continue;
      if(a.y<a.r*.86f){ if(!it&&a.py-a.y>.06f)noise+=a.py-a.y;
        a.y=a.r*.86f; float f=it?0.f:.14f; a.px+=(a.x-a.px)*f;a.pz+=(a.z-a.pz)*f; if(!it){float v=a.y-a.py; if(v<0)a.py=a.y+v*.22f;}}
      float X=hw-a.r,Z=hd-a.r; // 벽은 위로도 이어져 있다고 본다(쏟아질 때 넘치지 않게)
      if(a.x>cx+X)a.x=cx+X; if(a.x<cx-X)a.x=cx-X; if(a.z>cz+Z)a.z=cz+Z; if(a.z<cz-Z)a.z=cz-Z;
    }
  }
  for(int i=0;i<N;i++){Body&b=B[i]; if(b.on<=0||b.sleep>30)continue;
    float vx=b.x-b.px,vy=b.y-b.py,vz=b.z-b.pz,s=vx*vx+vy*vy+vz*vz;
    if(s<1.1e-5f*4)b.sleep+=1; else b.sleep=b.sleep>1?b.sleep-1.5f:0;
    float k=b.y<b.r*1.4f?.75f:.4f; // 굴림
    b.wx+=(vz/b.r*k-b.wx)*.25f; b.wz+=(-vx/b.r*k-b.wz)*.25f; b.wy*=.92f;
    if(b.sleep<8){float x=b.wx*.5f,y=b.wy*.5f,z=b.wz*.5f;
      float w=b.qw-x*b.qx-y*b.qy-z*b.qz, X=b.qx+x*b.qw+y*b.qz-z*b.qy, Y=b.qy+y*b.qw+z*b.qx-x*b.qz, Zq=b.qz+z*b.qw+x*b.qy-y*b.qx;
      float n=1/sq(w*w+X*X+Y*Y+Zq*Zq); b.qw=w*n;b.qx=X*n;b.qy=Y*n;b.qz=Zq*n;}
  }
  return noise;
}
static float MESH[9000*7]; static float TR[16];
EXPORT float* mesh_buf(){return MESH;}
EXPORT float* trait_buf(){return TR;}
