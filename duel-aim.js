/* ============================================================
   GMAimGfx – הציור של GALGAIM (הדף של המשחק, ההקלטות ו-GALGAIM שבתוך ה-1V1)
   רק ציור: המיקומים, הגדלים, הזמנים והפגיעות מחושבים במשחק עצמו ומגיעים לכאן מוכנים בפיקסלים.
   החדר והאקדח הם תמונות אור שחושבו מראש (img/aim), נצבעים בצבע של השחקן פעם אחת בטעינה,
   ובכל פריים נשארת קריאה אחת של תמונה לכל פיקסל. בלי WebGL2 המשחק חוזר לציור הישן.
   ============================================================ */
(function () {
  'use strict';
  var DIR = 'img/aim/', VER = '2', RAD = Math.PI / 180;
  var FACE = {                                         // ימין, למעלה, קדימה (עמודות)
    f: [1, 0, 0, 0, 1, 0, 0, 0, 1], r: [0, 0, -1, 0, 1, 0, 1, 0, 0], l: [0, 0, 1, 0, 1, 0, -1, 0, 0],
    d: [1, 0, 0, 0, 0, 1, 0, -1, 0], u: [1, 0, 0, 0, 0, -1, 0, 1, 0], b: [-1, 0, 0, 0, 1, 0, 0, 0, -1],
  };
  // קווי האור של החדר, בשביל ההילה: x1,y1,z1, x2,y2,z2, עוצמה, צבע (0 לבן, 1 ראשי, 2 שני)
  var GLOW = [];
  [[-6.96, 3.36, 9.95, 6.96, 3.36, 9.95], [-6.96, -2.56, 9.95, 6.96, -2.56, 9.95], [-6.96, -2.56, 9.95, -6.96, 3.36, 9.95], [6.96, -2.56, 9.95, 6.96, 3.36, 9.95]].forEach(function (l) { GLOW.push(l.concat([0.55, 1])); });
  [-1, 1].forEach(function (s) {
    [7.5, 5, 2.5, 0, -2.5].forEach(function (z) { GLOW.push([s * 6.665, -1.9, z, s * 6.665, 2.45, z, 0.8, 1]); });
    GLOW.push([s * 6.72, -2.5, -4.8, s * 6.72, -2.5, 9.7, 0.9, 2], [s * 2.6, 2.865, -4.4, s * 2.6, 2.865, 6.5, 0.75, 0]);
  });
  GLOW.push([-3.2, 1.75, -4.8, 3.2, 1.75, -4.8, 0.8, 2]);

  var HEAD = '#version 300 es\nprecision highp float;precision highp int;\n';
  var V_FULL = HEAD + 'out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
  // צביעה של פאה אחת (או של האקדח): שלוש שכבות אור אפורות → תמונה צבעונית
  var F_FACE = HEAD + 'in vec2 vUv;out vec4 o;uniform sampler2D uT;uniform float uS;uniform vec3 uA,uB,uK;uniform mat3 uF;uniform vec4 uG[2*' + GLOW.length + '];uniform vec2 uR;uniform float uFront;\n' +
    'float L(ivec2 p,int k){float v=texelFetch(uT,ivec2(p.x,p.y+k*int(uS)),0).r;return pow(v,2.6)*.12;}\n' +
    'float seg(vec3 d,vec3 a,vec3 b){vec3 n=normalize(cross(a,b)),A=normalize(a),B=normalize(b),p=normalize(d-n*dot(d,n));bool in_=dot(cross(A,p),n)>=0.&&dot(cross(p,B),n)>=0.;return in_?abs(asin(clamp(dot(d,n),-1.,1.))):min(acos(clamp(dot(d,A),-1.,1.)),acos(clamp(dot(d,B),-1.,1.)));}\n' +
    'float h(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}\n' +
    'void main(){ivec2 p=ivec2(gl_FragCoord.xy);p.y=int(uS)-1-p.y;vec3 v=vec3(L(p,0),L(p,1),L(p,2))*uK;vec2 q=(gl_FragCoord.xy-.5)/(uS-1.)*2.-1.;vec3 d=normalize(uF*vec3(q,1.));\n' +
    // המסגרת של קיר המטרות: קו דק וברור, בלי כתם אור רחב. מנורות התקרה: לבן מלא
    'float reg=uFront*smoothstep(.745,.712,abs(q.x))*smoothstep(-.292,-.268,q.y)*smoothstep(.372,.350,q.y);v=mix(v,pow(v/3.12,vec3(1.75))*3.12*uR.x,reg);v.x*=1.+5.*smoothstep(.62,.72,v.x);\n' +
    'vec3 g=vec3(0);for(int i=0;i<' + GLOW.length + ';i++){vec4 a=uG[i*2],b=uG[i*2+1];float t=seg(d,a.xyz,b.xyz),r=t*57.3;float k=a.w*(.16*exp(-r*2.2)+.045*exp(-r*.55));k*=mix(1.,.5,reg);if(b.w<.5)g.x+=k;else if(b.w<1.5)g.y+=k;else g.z+=k;}v+=g;\n' +
    // בערוץ השקיפות: כמה הקיר מאחורי המטרות מואר יחסית לממוצע שלו (הצבע עצמו נקבע בזמן הציור, זהה לחדר הקודם)
    'float rel=(L(p,0)*6.+L(p,1)*6.)/uR.y;float hot=(v.y*v.y+v.z*v.z)*.055;vec3 c=v.x*vec3(1.,1.,1.06)+v.y*uA+v.z*uB+hot;c=1.-exp(-max(c-.0035,0.));c=pow(c,vec3(1./2.2));o=vec4(c+(h(gl_FragCoord.xy)-.5)/255.,clamp(pow(rel,.45)*.5,0.,1.));}';
  var F_GUN = HEAD + 'in vec2 vUv;out vec4 o;uniform sampler2D uT;uniform vec2 uS;uniform vec3 uA,uB,uK;uniform int uP;uniform sampler2D uI;uniform vec2 uD;\n' +
    'float t(ivec2 p,ivec2 k){return texelFetch(uT,p+k*ivec2(uS),0).r;}float D(float v){return pow(v,2.4)*.25;}\n' +
    'vec3 T(vec3 v){float hot=(v.y*v.y+v.z*v.z)*.05;vec3 c=v.x*vec3(1.,1.,1.06)+v.y*uA+v.z*uB+hot;return pow(1.-exp(-max(c-.004,0.)),vec3(1./2.2));}\n' +
    'void main(){ivec2 p=ivec2(gl_FragCoord.xy);p.y=int(uS.y)-1-p.y;\n' +
    'if(uP==0){vec3 v=vec3(D(t(p,ivec2(0,0))),D(t(p,ivec2(1,0))),D(t(p,ivec2(0,1))))*uK;float a=smoothstep(.04,.96,t(p,ivec2(1,1)));o=vec4(T(v),a);o.rgb*=step(.02,a);}\n' +
    // מעבר טשטוש: הבהוב הפסים (rgb) והצל (a)
    'else if(uP==1){vec4 s=vec4(0);float w=0.;for(int i=-12;i<=12;i++){float k=exp(-float(i*i)/50.);vec4 c=texture(uI,vUv+uD*float(i));if(uD.y==0.)c.rgb=max(c.rgb-.72,0.)*c.a*2.2;s+=c*k;w+=k;}o=s/w;}\n' +
    'else{vec4 c=texture(uI,vUv),b=texture(uT,vUv),s=texture(uT,vUv+vec2(0.,.035));float sh=s.a*.42*(1.-c.a);o=vec4(c.rgb+b.rgb*.55,c.a+sh);}}';
  // הטלת החדר למסך
  var V_ROOM = HEAD + 'uniform vec2 uV;uniform mat3 uC,uF;out vec2 vQ;void main(){vec2 p=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;vec3 c=uC*(uF*vec3(p,1.));vQ=p;gl_Position=vec4(c.xy*uV,0.,c.z);}';
  var F_ROOM = HEAD + 'in vec2 vQ;out vec4 o;uniform sampler2D uT;uniform float uS,uFace,uMix,uPx,uAl,uWall;uniform vec3 uL,uC0,uC1,uGa;uniform vec4 uR;uniform mat3 uF;\n' +
    'float h(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}\n' +
    'float ln(vec2 q,float w){vec2 f=max(fwidth(q),1e-5),a=abs(fract(q+.5)-.5)/f;vec2 l=clamp(w*.5+.5-a,0.,1.);return max(l.x,l.y);}\n' +
    'void main(){vec2 sp=(gl_FragCoord.xy-uR.xy)/uR.zw;float v=length((sp-.5)*uR.zw)/(max(uR.z,uR.w)*.7);\n' +
    'vec3 old=mix(uC0,uC1,clamp(v,0.,1.));vec3 c=old;\n' +
    'vec3 d=uF*vec3(vQ,1.);\n' +
    'if(uMix>0.){vec4 tx=texture(uT,(vQ*(uS-1.)/uS)*.5+.5);vec3 r=tx.rgb*mix(1.,.62,smoothstep(.15,1.15,v));\n' +
    // קיר המטרות: אותו צבע רקע כמו בחדר הקודם, עם רמז עדין מאוד לתאורה. כך המטרות בולטות בדיוק באותה מידה
    'if(uWall>0.){vec2 e=vec2(6.925-abs(10.*vQ.x),min(10.*vQ.y+2.525,3.325-10.*vQ.y));float m=min(e.x,e.y),w=smoothstep(-.03,.03,m);r=mix(r,old*mix(1.,clamp(tx.a*2.,.8,1.2),.4)+uL*(.22*exp(-max(m,0.)*8.)+.036*exp(-max(m,0.)*2.6)),w);}\n' +
    'c=mix(old,r,uMix);}\n' +
    // הרשת של קיר המטרות: אותם קווים, באותו מקום ובאותו חוזק כמו קודם. בשאר החדר היא נשארת רק כשהתמונות עוד לא נטענו
    'float g=0.;vec2 wq=10.*d.xy/max(d.z,1e-4),fq=d.xz*(d.y<0.?2.6:3.4)/max(abs(d.y),1e-4),sq=d.zy*7./max(abs(d.x),1e-4);\n' +
    'float lw=ln(wq+vec2(0.,.6),uPx),lf=ln(fq,uPx),ls=ln(sq+vec2(0.,.6),uPx);float tx=7./max(abs(d.x),1e-5),ty=(d.y<0.?2.6:3.4)/max(abs(d.y),1e-5),tz=d.z>0.?10./d.z:1e5;\n' +
    'if(tz<tx&&tz<ty){vec2 e=min(vec2(7.)-abs(wq.xx),vec2(wq.y+2.6,3.4-wq.y));g=lw*uGa.x;float ed=min(e.x,min(e.y,min(7.-abs(wq.x),3.4-wq.y))),fe=max(fwidth(wq.x),1e-5);g=max(g,(1.-uMix)*uGa.z*clamp(uPx+.5-ed/fe,0.,1.));}\n' +
    'else if(ty<tx)g=lf*mix(uGa.y,d.y<0.?.05:0.,uMix);else g=ls*uGa.y*(1.-uMix);\n' +
    'c=mix(c,uL,g);c+=(h(gl_FragCoord.xy+17.)-.5)/255.;o=vec4(c*uAl,uAl);}';
  // לוח שטוח (סמן רגיל, מסך מגע ולוחות הצופים): אותה בהירות ואותה רשת כמו קודם, עם מסגרת אור
  var F_FLAT = HEAD + 'in vec2 vUv;out vec4 o;uniform vec4 uR;uniform vec3 uL,uGl,uC0,uC1;uniform vec4 uO;uniform float uPx,uGr,uCell,uAl;uniform vec2 uGo;\n' +
    'float h(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}\n' +
    'void main(){vec2 p=gl_FragCoord.xy-uR.xy,b=uR.zw*.5,c=p-b;vec2 q=abs(c)-b+uO.x;float d=min(max(q.x,q.y),0.)+length(max(q,0.))-uO.x;float a=uO.x>0.?clamp(.5-d,0.,1.):1.;if(a<=0.)discard;\n' +
    'float v=length(c)/(max(uR.z,uR.w)*.7);vec3 k=mix(uC0,uC1,clamp(v,0.,1.));k=mix(k,uGl,uO.y*(1.-clamp(length(c/b/vec2(1.4,1.2)*vec2(1.,1.))/.72,0.,1.)));\n' +
    'vec2 g=vec2(p.x-uGo.x,uR.w-p.y-uGo.y);vec2 f=abs(fract(g/uCell+.5)-.5)*uCell;float l=max(clamp(uPx*.5+.5-f.x,0.,1.),clamp(uPx*.5+.5-f.y,0.,1.));k=mix(k,vec3(1.),l*uGr);\n' +
    // מסגרת אור דקה: רק בעשרת הפיקסלים שליד הקצה, שם אף פעם אין מטרה
    'float e=-d/uPx;k+=uL*uO.z*(exp(-e*.42)*.55+exp(-e*.12)*.10);vec2 cr=b-abs(c);float br=clamp(3.5+d/uPx,0.,1.)*step(max(cr.x,cr.y),uPx*38.);k=mix(k,uL,br*uO.w);\n' +
    'k+=(h(gl_FragCoord.xy)-.5)/255.;o=vec4(k,1.)*a*uAl;}';
  // מטרות, טבעות, רסיסים והילות: ציור אחד לכולם
  var V_SPR = HEAD + 'layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 a2;uniform vec2 uZ;out vec2 vP;flat out vec4 vA,vC;flat out float vK;\n' +
    'void main(){vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;vP=c*a0.z;vA=a1;vC=a2;vK=a0.w;vec2 p=a0.xy+vP;gl_Position=vec4(p.x/uZ.x*2.-1.,1.-p.y/uZ.y*2.,0.,1.);}';
  var F_SPR = HEAD + 'in vec2 vP;flat in vec4 vA,vC;flat in float vK;out vec4 o;uniform vec3 uC1,uC2,uC3;uniform float uPx;\n' +
    'float cov(float d){return clamp(.5-d,0.,1.);}vec4 over(vec4 a,vec3 c,float k){return vec4(mix(a.rgb,c,k),a.a+(1.-a.a)*k);}\n' +
    'float gs(float d,float s){float x=d/(s*1.41421);return .5*(1.-tanh(1.2*x*(1.+.18*abs(x))));}\n' +
    'void main(){int k=int(vK+.5);float r=length(vP);vec4 c=vec4(0);vec3 G;\n' +
    'if(k<=2){float R=vA.x;vec2 n=vP/R;float d=r-R;\n' +
    // נפח עדין: אור מלמעלה-שמאל, קצה מואר וקצה כהה. הצבע הממוצע והגבול זהים למטרה הקודמת
    'float z=sqrt(max(0.,1.-dot(n,n))),di=dot(normalize(vec3(n,z+.35)),normalize(vec3(-.42,-.58,.70)));float vol=(di-.488)*.27,sp=pow(max(0.,dot(normalize(vec3(n,z)),normalize(vec3(-.36,-.50,.79)))),42.)*.55;\n' +
    'if(k==0){vec2 q=n+vec2(.3,.4);float a=-.56,b=dot(q,vec2(.3,.4))+.09,cc=dot(q,q)-.01,t=(b-sqrt(max(0.,b*b-a*cc)))/a;vec3 m=mix(uC1,uC2,clamp(t/.75,0.,1.));G=uC2;c=vec4(m*(1.+vol)+sp*vec3(1.),1.);\n' +
    'float w=max(1.5*uPx,R*.09)*.5;c=over(c,m*.45,cov(abs(r-R*.44+0.)-w-R*.045)*.35);c=over(c,vec3(1.),cov(abs(r-R*.44)-w)*.9);c=over(c,m*.4,cov(r-R*.215)*.35);c=over(c,vec3(1.),cov(r-R*.17));c=over(c,mix(m,vec3(1.),.45),cov(abs(d+R*.03)-R*.022)*.45*smoothstep(-.2,.9,-n.y-n.x*.5));\n' +
    'float s=R*.45,g=gs(d,s)*step(0.,1.);c=vec4(c.rgb*cov(d),cov(d));float ga=g*(1.-c.a);c=vec4(c.rgb+G*ga,c.a+ga);}\n' +
    'else if(k==1){G=vC.rgb;vec2 q=n+vec2(.3,.35);float a=.2125-.81,b=dot(q,vec2(.3,.35))+.09,cc=dot(q,q)-.01,t=(b-sqrt(max(0.,b*b-a*cc)))/a;vec3 m=mix(vec3(1.),G,clamp(t/.25,0.,1.));c=vec4(m*(1.+vol)+sp*.6,1.);\n' +
    'c=over(c,vec3(.047,.047,.078)*(1.+vol),cov(r-R*.66));c=over(c,G*(1.+vol*1.2),cov(r-R*.46));c=over(c,vec3(1.),cov(r-R*.2));c=over(c,vec3(1.),cov(abs(d)-uPx)*.5);float g=gs(d,13.*uPx);float A=cov(d-uPx);c=vec4(c.rgb*A,A);float ga=g*(1.-A);c=vec4(c.rgb+G*ga,c.a+ga);}\n' +
    'else{vec3 m=mix(uC1,uC2,clamp(length(n+vec2(.3,.4))/1.337,0.,1.));c=vec4(m*(1.+vol)+sp*vec3(1.),1.);c=over(c,m*.45,cov(abs(r-R*.594)-R*.085)*.30);c=over(c,vec3(1.),cov(abs(r-R*.594)-R*.045)*.9);c=over(c,m*.4,cov(r-R*.275)*.30);c=over(c,vec3(1.),cov(r-R*.233));\n' +
    'float A=cov(d);c=vec4(c.rgb*A,A);float rg=cov(d-3.*uPx)*.35*(1.-c.a);c+=vec4(uC3*rg,rg);float g=gs(d,13.*uPx)*.7*(1.-c.a);c+=vec4(uC3*g,g);}c*=vC.a;if(k==1)c*=1.;}\n' +
    'else if(k==3){float a=cov(abs(r-vA.x)-vA.y*.5)*vC.a;c=vec4(vC.rgb*a,a);}\n' +                                                          // טבעת
    'else if(k==4){float cs=cos(vA.z),sn=sin(vA.z);vec2 q=vec2(vP.x*cs+vP.y*sn,-vP.x*sn+vP.y*cs);float u=clamp(q.x/vA.x,-1.,1.);float w=vA.y*(1.-abs(u));float a=clamp(w-abs(q.y)+.5,0.,1.)*step(abs(q.x),vA.x)*vC.a;c=vec4(vC.rgb*a,a*vA.w);}\n' +   // רסיס
    'else if(k==5){float t=max(0.,1.-r/vA.x);float a=t*t*vC.a;c=vec4(vC.rgb*a,0.);}\n' +                                                       // הילה
    'else if(k==6){float an=atan(vP.y,vP.x)+vA.y,u=r/vA.x;float ln=.42+.58*pow(abs(cos(an*3.5)),5.)*(.72+.28*cos(an*2.+.7));float w=u/ln;float a=smoothstep(1.,.55,w),co=smoothstep(.80,.30,w);float gl=.45*exp(-u*u*5.)*smoothstep(1.,.7,u);vec3 q=mix(vC.rgb,vec3(1.),co);c=vec4((q*a+vC.rgb*gl)*vC.a,a*.75*vC.a);}\n' +   // הבזק
    'else if(k==7){float a=cov(max(abs(vP.x)-vA.x,abs(vP.y)-vA.x))*vC.a;c=vec4(vC.rgb*a,a);}\n' +
    'o=c;}';
  var V_GUN = HEAD + 'uniform vec4 uM;uniform vec2 uO,uZ,uW;out vec2 vUv;void main(){vec2 p=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vUv=vec2(p.x,1.-p.y);vec2 q=p*uW;q=vec2(uM.x*q.x+uM.y*q.y,uM.z*q.x+uM.w*q.y)+uO;gl_Position=vec4(q.x/uZ.x*2.-1.,1.-q.y/uZ.y*2.,0.,1.);}';
  var F_GDRAW = HEAD + 'in vec2 vUv;out vec4 o;uniform sampler2D uT;uniform float uE,uAl;void main(){vec4 c=texture(uT,vUv);c.rgb*=1.+uE;o=c*uAl;}';

  function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  var pcv = null;
  function rgb(css) {                                     // כל צורה של צבע ב-CSS → [0..255]
    if (Array.isArray(css)) return css;
    css = String(css || '').trim(); var m = /^#([0-9a-f]{6})$/i.exec(css);
    if (m) { var n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
    m = css.match(/^(?:rgba?\()?\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)/); if (m) return [+m[1], +m[2], +m[3]];
    if (!pcv) { pcv = document.createElement('canvas'); pcv.width = pcv.height = 1; }
    var g = pcv.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, 1, 1); g.fillStyle = css; g.fillRect(0, 0, 1, 1); var d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]];
  }
  function f3(c) { return [c[0] / 255, c[1] / 255, c[2] / 255]; }
  var ROOM0 = { c0: '#15101f', c1: '#07070b', wall: 0.2, room: 0.13, frame: 0.55 };
  // צבע של אור: אותה עוצמה נראית לעין בכל ערכת צבע, כדי שהקיר מאחורי המטרות יהיה בהיר באותה מידה אצל כולם
  function light(css, lum) { var c = rgb(css).map(lin), l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], k = lum / Math.max(0.02, l); return c.map(function (v) { return v * k; }); }

  function make(cv, o) {
    o = o || {};
    var gl = null;
    try { gl = cv.getContext('webgl2', { alpha: o.alpha !== false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !o.any }); } catch (e) {}
    if (!gl) return null;
    var A = { ok: true, gl: gl, mix: 0, hold: false, gunReady: false, lost: null }, P = {}, faces = null, guns = null, dead = false, seq = 0, N = 0, MAXN = 256, buf = new Float32Array(MAXN * 12), W = 1, H = 1, dpr = 1;
    var C = { acc: '#a877ff', fill: '#7c3aed', acc2: '#e879f9', glow: [140, 70, 255] }, roomKey = '';
    function sh(t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }
    function prog(name, v, f) { var p = gl.createProgram(); p.v = sh(gl.VERTEX_SHADER, v); p.f = sh(gl.FRAGMENT_SHADER, f); gl.attachShader(p, p.v); gl.attachShader(p, p.f); gl.linkProgram(p); P[name] = { p: p, u: {}, ok: false }; }
    function use(name) {
      var q = P[name];
      if (!q.ok) { if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) { var m = (gl.getShaderInfoLog(q.p.v) || '') + (gl.getShaderInfoLog(q.p.f) || '') + (gl.getProgramInfoLog(q.p) || ''); A.ok = false; throw new Error('aim gfx ' + name + ': ' + m.slice(0, 600)); } q.ok = true; }
      gl.useProgram(q.p);
      return function (n) { if (!(n in q.u)) q.u[n] = gl.getUniformLocation(q.p, n); return q.u[n]; };
    }
    prog('room', V_ROOM, F_ROOM); prog('flat', V_FULL, F_FLAT); prog('spr', V_SPR, F_SPR);
    var vao0 = gl.createVertexArray(), vao = gl.createVertexArray(), vb = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    for (var i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(vao0);
    var dummy = tex(1, 1, null);
    function tex(w, h, mip) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
    function grey(img) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
    function load(name) { return new Promise(function (ok, no) { var im = new Image(); im.decoding = 'async'; im.onload = function () { (im.decode ? im.decode().catch(function () {}) : Promise.resolve()).then(function () { ok(im); }); }; im.onerror = function () { no(new Error(name)); }; im.src = DIR + name + '.webp?v=' + VER; }); }
    function into(t, w, h) { var fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, w, h); return fb; }
    function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }
    function lights(u) { gl.uniform3fv(u('uA'), light(C.acc, 0.215)); gl.uniform3fv(u('uB'), light(C.acc2, 0.215)); }

    // טוענים את החדר בצבעים של עכשיו. שינוי צבע = צביעה מחדש (הקבצים כבר בזיכרון של הדפדפן)
    A.room3 = function () {
      var key = C.acc + '|' + C.acc2; if (roomKey === key || dead) return; roomKey = key; var my = ++seq, out = {};
      if (!P.face) prog('face', V_FULL, F_FACE);
      return Promise.all(['f', 'l', 'r', 'd', 'u', 'b'].map(load)).then(function (im) {
        var chain = Promise.resolve();
        ['f', 'l', 'r', 'd', 'u', 'b'].forEach(function (n, k) {
          chain = chain.then(function () {
            if (dead || my !== seq) return; var S = im[k].naturalWidth, src = grey(im[k]), t = tex(S, S, true), fb = into(t, S, S), u = use('face');
            gl.disable(gl.BLEND); gl.bindVertexArray(vao0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(u('uT'), 0); gl.uniform1f(u('uS'), S); lights(u); gl.uniform3f(u('uK'), 6, 26, 20); gl.uniformMatrix3fv(u('uF'), false, FACE[n]); gl.uniform1f(u('uFront'), n === 'f' ? 1 : 0); gl.uniform2f(u('uR'), A.wallW, A.wallC);
            var g = new Float32Array(GLOW.length * 8); GLOW.forEach(function (l, i) { g.set([l[0], l[1], l[2], l[6], l[3], l[4], l[5], l[7]], i * 8); }); gl.uniform4fv(u('uG'), g);
            gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(src); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); out[n] = { t: t, S: S }; return tick();
          });
        });
        return chain;
      }).then(function () { if (dead || my !== seq || !out.b) return; var old = faces; faces = out; if (old) for (var k in old) gl.deleteTexture(old[k].t); }).catch(function (e) { if (!dead) { roomKey = ''; if (window.console) console.warn('aim room', e && e.message); } });
    };
    A.wallW = 0.62; A.wallC = 0.0085;
    A.gun3 = function () {
      if (dead) return; var my = ++A.gseq; if (!P.gunc) { prog('gunc', V_FULL, F_GUN); prog('gun', V_GUN, F_GDRAW); }
      return Promise.all(['g0', 'g17', 'g32'].map(load)).then(function (im) {
        if (dead || my !== A.gseq) return; var out = [];
        im.forEach(function (m) {
          var w = m.naturalWidth / 2, h = m.naturalHeight / 2, src = grey(m), a = tex(w, h), hw = w >> 2, hh = h >> 2, b1 = tex(hw, hh), b2 = tex(hw, hh), t = tex(w, h, true), u = use('gunc'), fb;
          function pass(dst, dw, dh, p, tT, tI, dx, dy) { fb = into(dst, dw, dh); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tI || dummy); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tT); gl.uniform1i(u('uP'), p); gl.uniform2f(u('uD'), dx || 0, dy || 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); }
          gl.disable(gl.BLEND); gl.bindVertexArray(vao0); gl.uniform1i(u('uT'), 0); gl.uniform1i(u('uI'), 1); gl.uniform2f(u('uS'), w, h); lights(u); gl.uniform3f(u('uK'), 3.4, 16, 14);
          pass(a, w, h, 0, src, null); pass(b1, hw, hh, 1, src, a, 1 / hw, 0); pass(b2, hw, hh, 1, src, b1, 0, 1 / hh); pass(t, w, h, 2, b2, a);
          [src, a, b1, b2].forEach(function (x) { gl.deleteTexture(x); }); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); out.push(t);
        });
        if (guns) guns.forEach(function (t) { gl.deleteTexture(t); }); guns = out; A.gunReady = true;
      }).catch(function (e) { if (!dead && window.console) console.warn('aim gun', e && e.message); });
    };
    A.gseq = 0;
    A.colors = function (c) { for (var k in c) C[k] = c[k]; };
    A.size = function (w, h, d) { W = Math.max(1, Math.round(w)); H = Math.max(1, Math.round(h)); dpr = d || 1; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } };
    A.w = function () { return W; }; A.h = function () { return H; };
    var tl = 0;
    A.begin = function () {
      var now = performance.now(), dt = Math.min(0.1, (now - tl) / 1000); tl = now;
      if (faces && !(A.hold && A.mix === 0)) A.mix = Math.min(1, A.mix + dt / 0.35);       // המעבר לחדר החדש אף פעם לא באמצע סיבוב
      N = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, W, H); if (o.alpha !== false) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    };
    function rect(r) { r = r || [0, 0, W, H]; gl.viewport(r[0], H - r[1] - r[3], r[2], r[3]); return r; }
    // מבט בחדר. yaw / pitch במעלות, focal בפיקסלים של הקנבס
    // q (לא חובה) = {c0, c1: צבעי הרקע, wall, room, frame: חוזק הקווים}
    A.room = function (yaw, pitch, focal, r, q) {
      r = rect(r); q = q || ROOM0; var u = use('room'), cy = Math.cos(yaw * RAD), sy = Math.sin(yaw * RAD), cp = Math.cos(pitch * RAD), sp = Math.sin(pitch * RAD);
      gl.disable(gl.BLEND); gl.bindVertexArray(vao0); gl.uniform2f(u('uV'), 2 * focal / r[2], 2 * focal / r[3]); gl.uniformMatrix3fv(u('uC'), false, [cy, -sy * sp, sy * cp, 0, cp, sp, -sy, -cy * sp, cy * cp]);
      gl.uniform4f(u('uR'), r[0], H - r[1] - r[3], r[2], r[3]); gl.uniform1f(u('uPx'), dpr); gl.uniform1f(u('uMix'), faces ? A.mix : 0); gl.uniform1f(u('uAl'), 1); gl.uniform3fv(u('uL'), f3(rgb(C.acc))); gl.uniform3fv(u('uC0'), f3(rgb(q.c0))); gl.uniform3fv(u('uC1'), f3(rgb(q.c1))); gl.uniform3f(u('uGa'), q.wall, q.room, q.frame); gl.uniform1i(u('uT'), 0); gl.activeTexture(gl.TEXTURE0);
      for (var n in FACE) { gl.bindTexture(gl.TEXTURE_2D, faces ? faces[n].t : dummy); gl.uniform1f(u('uS'), faces ? faces[n].S : 1024); gl.uniform1f(u('uWall'), n === 'f' ? 1 : 0); gl.uniformMatrix3fv(u('uF'), false, FACE[n]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.viewport(0, 0, W, H);
    };
    // לוח שטוח. q = {c0, c1: צבעי הרקע, glow, glowK, grid, cell, gx, gy, round, edge, corner, line}
    A.flat = function (r, q) {
      r = rect(r); var u = use('flat'); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vao0);
      gl.uniform4f(u('uR'), r[0], H - r[1] - r[3], r[2], r[3]); gl.uniform3fv(u('uC0'), f3(rgb(q.c0))); gl.uniform3fv(u('uC1'), f3(rgb(q.c1))); gl.uniform3fv(u('uGl'), f3(rgb(q.glow || C.glow))); gl.uniform3fv(u('uL'), f3(rgb(q.line || C.acc)));
      gl.uniform4f(u('uO'), q.round || 0, q.glowK || 0, q.edge || 0, q.corner || 0); gl.uniform1f(u('uPx'), dpr); gl.uniform1f(u('uGr'), q.grid); gl.uniform1f(u('uCell'), q.cell); gl.uniform2f(u('uGo'), q.gx || 0, q.gy || 0); gl.uniform1f(u('uAl'), 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.viewport(0, 0, W, H);
    };
    function spr(x, y, ext, kind, a, b, c, d, col, al) { if (N >= MAXN) return; buf.set([x, y, ext, kind, a, b, c, d, col[0] / 255, col[1] / 255, col[2] / 255, al], N * 12); N++; }
    var WHITE = [255, 255, 255];
    A.ball = function (x, y, r, al, style, col) { if (r <= 0.2 || al <= 0) return; spr(x, y, style === 0 ? r * 2.5 : r + 40 * dpr, style, r, 0, 0, 0, col ? rgb(col) : WHITE, al); };
    A.ring = function (x, y, r, lw, col, al) { spr(x, y, r + lw + 2, 3, r, lw, 0, 0, col ? rgb(col) : WHITE, al); };
    A.shard = function (x, y, len, wd, ang, col, al, solid) { spr(x, y, len + 2, 4, len, wd, ang, solid || 0, col ? rgb(col) : WHITE, al); };
    A.glow = function (x, y, r, col, al) { spr(x, y, r, 5, r, 0, 0, 0, rgb(col), al); };
    A.flash = function (x, y, r, rot, col, al) { spr(x, y, r, 6, r, rot, 0, 0, rgb(col), al); };
    A.box = function (x, y, half, col, al) { spr(x, y, half + 1, 7, half, 0, 0, 0, rgb(col), al); };
    A.sprites = function () {
      if (!N) return; var u = use('spr'); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, N * 12);
      gl.uniform2f(u('uZ'), W, H); gl.uniform1f(u('uPx'), dpr); gl.uniform3fv(u('uC1'), f3(rgb(C.acc2))); gl.uniform3fv(u('uC2'), f3(rgb(C.fill))); gl.uniform3fv(u('uC3'), f3(rgb(C.acc)));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N); gl.bindVertexArray(vao0); N = 0;
    };
    // האקדח: אותו מקום וגודל כמו קודם (58% מהרוחב, בפינה הימנית), אותה רתיעה ואותו הבזק. since = כמה זמן עבר מהירייה
    A.gun = function (since, gx, gy) {
      if (!guns) return false; A.sprites();
      var w = W * 0.58, h = w * 300 / 420, s = w / 420, x0 = W * 1.03 - w + gx * dpr, y0 = H * 1.07 - h + gy * dpr, k = since < 160 ? since / 160 : 1;
      var kk = k < 0.3 ? easeOut(k / 0.3) : 1 - easeOut((k - 0.3) / 0.7), a = 4.5 * kk * RAD, c = Math.cos(a), sn = Math.sin(a), px = 357 * s, py = 270 * s, tx = 12 * kk * s, ty = 16 * kk * s;
      var u = use('gun'), fr = since < 22 ? 1 : since < 58 ? 2 : since < 92 ? 1 : 0;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vao0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, guns[fr]); gl.uniform1i(u('uT'), 0); gl.uniform1f(u('uAl'), 1); gl.uniform1f(u('uE'), since < 90 ? 0.5 * (1 - since / 90) : 0);
      gl.uniform2f(u('uZ'), W, H); gl.uniform2f(u('uW'), w, h); gl.uniform4f(u('uM'), c, -sn, sn, c); gl.uniform2f(u('uO'), x0 + px + tx - c * px + sn * py, y0 + py + ty - sn * px - c * py); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (since < 90) { var f = easeOut(since / 90), R = 58 * s * (0.6 + 0.65 * f); A.flash(x0 + 150 * s, y0 + 98 * s, R, -0.14 + 0.24 * f, C.acc2, Math.pow(1 - f, 0.55)); A.sprites(); }
      return true;
    };

    A.end = function () { A.sprites(); };
    // מציירים רק בתוך מלבן (לוחות של צופים). בלי מלבן: חוזרים לכל הקנבס
    A.clip = function (r) { A.sprites(); if (!r) { gl.disable(gl.SCISSOR_TEST); return; } gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(r[0]), Math.round(H - r[1] - r[3]), Math.round(r[2]), Math.round(r[3])); };
    A.destroy = function () { dead = true; A.ok = false; seq++; A.gseq++; if (faces) for (var k in faces) gl.deleteTexture(faces[k].t); if (guns) guns.forEach(function (t) { gl.deleteTexture(t); }); faces = guns = null; var e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); };
    cv.addEventListener('webglcontextlost', function (e) { if (dead) return; e.preventDefault(); A.ok = false; faces = guns = null; A.gunReady = false; if (A.lost) A.lost(); });
    try { use('flat'); use('room'); use('spr'); } catch (e) { if (window.console) console.warn(e.message); return null; }
    return A;
  }
  // ease-out של CSS, כדי שהזמנים יהיו בדיוק כמו באנימציות הקודמות
  function easeOut(x) { if (x <= 0) return 0; if (x >= 1) return 1; var t = x; for (var i = 0; i < 6; i++) { var c = 3 * (1 - t) * t * t * 0.58 + t * t * t - x, d = 3 * 0.58 * (2 * t - 3 * t * t) + 3 * t * t; if (Math.abs(d) < 1e-5) break; t -= c / d; } t = Math.max(0, Math.min(1, t)); return 3 * (1 - t) * t * t + t * t * t; }
  window.GMAimGfx = { make: make, easeOut: easeOut, rgb: rgb };
})();
