/* ============================================================
   1v1: מנוע הגרפיקה המשותף של משחקי התלת-ממד (מעל Three.js).
   תמונה ב-HDR: זוהר, גוונים, הצללה עדינה בפינות, טשטוש מהירות. שמיים, ערפל, חומרים שנוצרים בכרטיס המסך,
   חלקיקים, בניית דגמים בקוד, ואיכות שיורדת לבד כשהמחשב לא עומד בקצב. החוקים של המשחקים לא כאן.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.three) return;
  var X3 = D.three, TAU = Math.PI * 2, G = D.gfx = {};
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  G.clamp = clamp; G.mix = mix; G.smooth = smooth;
  G.time = { value: 0 };

  /* ═════════ איכות ═════════
     0 טלפון חלש · 1 טלפון / מחשב ישן · 2 בינוני · 3 גבוה · 4 הכי גבוה.
     מתחילים בניחוש לפי הכרטיס, ואם הקצב נמוך מהמסך יורדים שלב אחרי שלב. נשמר לפעם הבאה. */
  var LV = [
    { scale: 0.7, aa: 0, shadow: 1024, bloom: 4, ao: 0, refl: 0, parts: 0.35, tex: 512, dens: 0.4 },
    { scale: 0.85, aa: 2, shadow: 1024, bloom: 5, ao: 0, refl: 0, parts: 0.6, tex: 512, dens: 0.6 },
    { scale: 1, aa: 4, shadow: 2048, bloom: 5, ao: 0, refl: 0.35, parts: 0.8, tex: 1024, dens: 0.8 },
    { scale: 1, aa: 4, shadow: 2048, bloom: 6, ao: 1, refl: 0.5, parts: 1, tex: 1024, dens: 1 },
    { scale: 1, aa: 4, shadow: 4096, bloom: 6, ao: 1, refl: 0.6, parts: 1.2, tex: 1024, dens: 1 },
  ];
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  function gpuName(gl) { try { var x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) { return ''; } }
  function guess(gl) {
    var n = gpuName(gl), touch = matchMedia('(pointer: coarse)').matches;
    if (/SwiftShader|llvmpipe|Basic Render/i.test(n)) return 0;
    if (touch) return /Apple GPU|Adreno \(TM\) [78]\d\d|Mali-G7[1-9]\d|Immortalis/i.test(n) ? 1 : 0;
    if (/RTX [345]0[789]0|RX (6[89]|7[89]|9)\d\d/i.test(n)) return 4;
    if (/RTX|RX [567]\d{3}|GTX 1[06][678]0|Arc|Apple M\d/i.test(n)) return 3;
    if (/Intel|UHD|Iris|Vega|Radeon\(TM\) Graphics/i.test(n)) return 1;
    return 2;
  }

  /* ═════════ קטעי GLSL שחוזרים ═════════ */
  G.NOISE = [
    'float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}',
    'vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}',
    'float vn(vec2 p,float w){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);',
    'float a=h21(mod(i,w)),b=h21(mod(i+vec2(1,0),w)),c=h21(mod(i+vec2(0,1),w)),d=h21(mod(i+vec2(1,1),w));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}',
    'float fbm(vec2 p,float w){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p,w);p*=2.;w*=2.;a*=.5;}return s;}',
    'float fbm3(vec2 p,float w){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*vn(p,w);p*=2.;w*=2.;a*=.5;}return s;}',
    // וורונוי שחוזר על עצמו: x = המרחק מהמרכז הקרוב, y = המרחק מהגבול, zw = מספר התא
    'vec4 vor(vec2 p,float w){vec2 n=floor(p),f=fract(p),mg,mr,mi;float md=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),o=h22(mod(n+g,w)),r=g+o-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;mi=mod(n+g,w);}}',
    'float e=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),o=h22(mod(n+g,w)),r=g+o-f;if(dot(mr-r,mr-r)>1e-5)e=min(e,dot(.5*(mr+r),normalize(r-mr)));}return vec4(sqrt(md),e,mi);}',
  ].join('\n');

  /* ═════════ הציור על כל המסך (שלבי העיבוד) ═════════ */
  function Full(T, R) {
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    var cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T.Scene(), m = new T.Mesh(g, null); m.frustumCulled = false; sc.add(m); sc.matrixWorldAutoUpdate = false;
    return {
      mat: function (frag, uni, o) {
        return new T.RawShaderMaterial(Object.assign({
          glslVersion: T.GLSL3, uniforms: uni, depthTest: false, depthWrite: false, toneMapped: false,
          vertexShader: 'in vec3 position;in vec2 uv;out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
          fragmentShader: 'precision highp float;precision highp sampler2D;in vec2 v;out vec4 o;\n' + frag,
        }, o || {}));
      },
      run: function (mat, target) { m.material = mat; R.setRenderTarget(target || null); R.render(sc, cam); },
      prep: function (mat, target) { m.material = mat; R.setRenderTarget(target || null); try { return R.compileAsync(sc, cam); } finally { R.setRenderTarget(null); } },
      free: function () { g.dispose(); },
    };
  }

  /* ═════════ החלון של המשחק: קנבס, תמונת HDR, ועיבוד התמונה ═════════
     o = { ao: רדיוס ההצללה במטרים, look: צבעים, steady: לא נוגעים באיכות (הגלגל, שמסתובב בזמן שהמשחק נבנה) }. מציירים עם begin / draw / end. */
  G.view = function (T, cv, o) {
    o = o || {};
    var gl = document.createElement('canvas'); gl.className = 'dg-gl'; cv.parentNode.insertBefore(gl, cv);
    var sync = function () { gl.hidden = cv.hidden; }, mo = new MutationObserver(sync); mo.observe(cv, { attributes: true, attributeFilter: ['hidden'] }); sync();
    var R = new T.WebGLRenderer({ canvas: gl, antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance' });
    R.debug.checkShaderErrors = !!store('dbg3d');      // הבדיקה הזאת עוצרת את הדף פעם אחת לכל תוכנית. אצלנו בבדיקות בלבד
    R.setPixelRatio(1); R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.NoToneMapping; R.autoClear = false; R.info.autoReset = false;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
    var C = R.getContext(), F = Full(T, R), obs = !!window.obsstudio, touch = matchMedia('(pointer: coarse)').matches;
    var q = /[?&]gfx=([0-4])/.exec(location.search), saved = store('gmGfx'), lvl = q ? +q[1] : saved !== null && /^[0-4]$/.test(saved) ? +saved : guess(C);
    if (obs && !q) lvl = Math.min(lvl, 2);                    // שכבת OBS רצה באותו מחשב יחד עם המשחק של GalGM: לא מתחרים על הכרטיס
    var V = { R: R, el: gl, T: T, lvl: lvl, q: Object.assign({}, LV[lvl]), F: F, res: 1, look: null, gpu: 0 };
    var w0 = 0, h0 = 0, rw = 0, rh = 0, hdr = null, chain = [], aoT = null, aoB = null, dfA = null, dfB = null, sized = false, jobs = [], gone = false;
    // עבודה בכרטיס המסך שצריכה תוכנית חדשה: מכינים את התוכנית ברקע ומריצים כשהיא מוכנה, כדי שהדף לא ייתקע
    V.job = function (mat, target, run) { var p = F.prep(mat, target).then(function () { return !gone && run ? run() : null; }); jobs.push(p); return p; };
    // ציור כבד (שמיים שלמים) בפסים: כל פעם כמה שהכרטיס מספיק ב-10 אלפיות. שמי הלילה של המבוך בבת אחת עצרו הכול לרבע שנייה
    V.paint = function (mat, tg) {
      return new Promise(function (ok) {
        var y = 0, n = Math.max(8, tg.height >> 5), f = null, at = 0, ms; (function go() {
          if (gone) return ok(); if (f) { ms = performance.now() - at; if (C.getSyncParameter(f, C.SYNC_STATUS) !== C.SIGNALED && ms < 250) { setTimeout(go, 3); return; } C.deleteSync(f); f = null; n = Math.max(4, Math.round(n * (ms < 6 ? 2 : ms > 14 ? 0.5 : 1))); }
          if (y >= tg.height) { tg.scissorTest = false; return ok(); }
          tg.scissor.set(0, y, tg.width, Math.min(n, tg.height - y)); tg.scissorTest = true; F.run(mat, tg); R.setRenderTarget(null); y += n; f = C.fenceSync(C.SYNC_GPU_COMMANDS_COMPLETE, 0); C.flush(); at = performance.now(); setTimeout(go, 3);
        })();
      });
    };
    V.wait = function (p) { jobs.push(p); return p; };
    V.ready = function () { var n = jobs.length; return Promise.all(jobs).then(function () { return jobs.length > n ? V.ready() : null; }); };
    // כל תוכנית נשאלת פעם אחת על המשתנים שלה. עושים את זה כאן, כמה אלפיות בכל פעם, ולא בתמונה הראשונה (שם זה היה עוצר לשליש שנייה)
    V.settle = function () { return new Promise(function (ok) { (function go() { if (gone) return ok(); var t = performance.now(), L = R.info.programs || []; for (var i = 0; i < L.length; i++) { if (L[i].gmOk) continue; L[i].gmOk = true; L[i].getUniforms(); L[i].getAttributes(); if (performance.now() - t > 3) { setTimeout(go, 5); return; } } ok(); })(); }); };
    // הצבעים של התמונה: כל מפה מכוונת אותם
    V.look = Object.assign({ exp: 1, bloom: 0.55, thr: 1.0, sat: 1.08, con: 1.06, vig: 0.32, tint: [1, 1, 1], lift: [0, 0, 0], ao: 0.75, split: [0, 0, 0] }, o.look || {});

    function rt(w, h, x) { return new T.WebGLRenderTarget(w, h, Object.assign({ type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }, x || {})); }
    function build() {
      var Q = V.q; [hdr, aoT, aoB, dfA, dfB].concat(chain).forEach(function (t) { if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } }); chain = []; aoT = aoB = dfA = dfB = null;
      var dt = Q.ao ? new T.DepthTexture(rw, rh, T.UnsignedIntType) : null; if (dt) dt.minFilter = dt.magFilter = T.NearestFilter;
      hdr = rt(rw, rh, { depthBuffer: true, samples: Q.aa, depthTexture: dt, stencilBuffer: false, resolveDepthBuffer: !!dt, resolveStencilBuffer: false });
      var w = rw, h = rh; for (var i = 0; i < Q.bloom; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); chain.push(rt(w, h)); }
      if (Q.ao) { aoT = rt(rw >> 1, rh >> 1, { type: T.UnsignedByteType, format: T.RedFormat }); aoB = aoT.clone(); }
      if (o.dof && Q.ao && Q.aa) { dfA = rt(rw >> 1, rh >> 1); dfB = rt(rw >> 1, rh >> 1); }
    }
    V.size = function () {
      var r = (gl.hidden && gl.parentNode ? gl.parentNode : gl).getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height)), dpr = Math.min(2, window.devicePixelRatio || 1);
      var cw = Math.round(w * dpr), ch = Math.round(h * dpr), k = V.q.scale * V.res, nw = Math.max(8, Math.round(cw * k)), nh = Math.max(8, Math.round(ch * k));
      if (w === w0 && h === h0 && nw === rw && nh === rh && sized) return false;
      sized = true; w0 = w; h0 = h; rw = nw; rh = nh; if (gl.width !== cw || gl.height !== ch) R.setSize(cw, ch, false); build(); return true;
    };
    V.w = function () { return w0; }; V.h = function () { return h0; }; V.pw = function () { return rw; }; V.ph = function () { return rh; };

    /* זוהר: מקטינים את התמונה שוב ושוב ומחברים בחזרה */
    var down = F.mat('uniform sampler2D t;uniform vec2 px;uniform float thr;uniform float first;' +
      'vec3 s(vec2 d){vec3 c=min(texture(t,v+d*px).rgb,vec3(60.));return c;}float k(vec3 c){return 1./(1.+max(c.r,max(c.g,c.b)));}' +
      'void main(){vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0)),f=s(vec2(2,0)),g=s(vec2(-2,-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2)),j=s(vec2(-1,1)),m=s(vec2(1,1)),l=s(vec2(-1,-1)),n=s(vec2(1,-1));vec3 r;' +
      'if(first>.5){vec3 g0=(a+b+d+e)*.25,g1=(b+c+e+f)*.25,g2=(d+e+g+h)*.25,g3=(e+f+h+i)*.25,g4=(j+m+l+n)*.25;float w0=k(g0)*.125,w1=k(g1)*.125,w2=k(g2)*.125,w3=k(g3)*.125,w4=k(g4)*.5;r=(g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4);' +
      'float l2=max(r.r,max(r.g,r.b)),kn=thr*.5,q=clamp(l2-thr+kn,0.,2.*kn);q=q*q/(4.*kn+1e-4);r*=max(q,l2-thr)/max(l2,1e-4);}' +
      'else r=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+m+l+n)*.125;o=vec4(max(r,0.),1.);}',
      { t: { value: null }, px: { value: new T.Vector2() }, thr: { value: 1 }, first: { value: 0 } });
    var up = F.mat('uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec2 p=px;vec3 c=texture(t,v).rgb*4.;c+=(texture(t,v+vec2(p.x,0)).rgb+texture(t,v-vec2(p.x,0)).rgb+texture(t,v+vec2(0,p.y)).rgb+texture(t,v-vec2(0,p.y)).rgb)*2.;' +
      'c+=texture(t,v+p).rgb+texture(t,v-p).rgb+texture(t,v+vec2(p.x,-p.y)).rgb+texture(t,v+vec2(-p.x,p.y)).rgb;o=vec4(c/16.*k,1.);}',
      { t: { value: null }, px: { value: new T.Vector2() }, k: { value: 1 } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation, transparent: true });

    /* הצללה בפינות (כמו שאור לא מגיע לשם), מתוך העומק של התמונה */
    var aoM = F.mat('uniform sampler2D tD;uniform vec4 P;uniform vec2 S;uniform vec4 rc;uniform float rad;uniform vec2 px;' +
      'float lz(vec2 u){float d=texture(tD,rc.xy+u*rc.zw).r;return P.x/(P.y-d);}vec3 vp(vec2 u,float z){return vec3((u*2.-1.)*S*z,-z);}' +
      'float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}' +
      // תמיד באמצע של פיקסל, אחרת העיגול קופץ בין שורות ונוצרים פסים לרוחב
      'vec2 sn(vec2 u){return((floor((rc.xy+u*rc.zw)/px+.01)+.5)*px-rc.xy)/rc.zw;}' +
      'void main(){vec2 u=sn((v-rc.xy)/rc.zw);float d0=texture(tD,rc.xy+u*rc.zw).r;float z=lz(u);if(z>P.z||d0<P.w){o=vec4(1.);return;}vec3 p=vp(u,z);' +
      'vec2 e=px/rc.zw;float zl=lz(u-vec2(e.x,0)),zr=lz(u+vec2(e.x,0)),zd=lz(u-vec2(0,e.y)),zu=lz(u+vec2(0,e.y));' +
      'vec3 dx=abs(zl-z)<abs(zr-z)?p-vp(u-vec2(e.x,0),zl):vp(u+vec2(e.x,0),zr)-p,dy=abs(zd-z)<abs(zu-z)?p-vp(u-vec2(0,e.y),zd):vp(u+vec2(0,e.y),zu)-p;vec3 n=normalize(cross(dx,dy));' +
      'float a=ign(gl_FragCoord.xy)*6.2832,s=0.,r=clamp(rad/(z*S.y*2.),.004,.12);for(int i=0;i<10;i++){float k=(float(i)+.5)/10.;float t=a+float(i)*2.39996;vec2 q=u+vec2(cos(t)*S.y/S.x,sin(t))*r*sqrt(k);' +
      'if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)continue;q=sn(q);if(texture(tD,rc.xy+q*rc.zw).r<P.w)continue;vec3 w=vp(q,lz(q))-p;float l=dot(w,w);s+=max(0.,dot(w,n)-.012*z*.1-.01)/(l+.02)*smoothstep(rad*rad*4.,0.,l);}' +
      'float ao=max(0.,1.-s*rad*.42);o=vec4(mix(ao,1.,smoothstep(P.z*.6,P.z,z)),0.,0.,1.);}',
      { tD: { value: null }, P: { value: new T.Vector4() }, S: { value: new T.Vector2() }, rc: { value: new T.Vector4(0, 0, 1, 1) }, rad: { value: 0.7 }, px: { value: new T.Vector2() } });
    var aoBl = F.mat('uniform sampler2D t,tD;uniform vec2 d;uniform vec2 P;float lz(vec2 u){return P.x/(P.y-texture(tD,u).r);}void main(){float z=lz(v),s=0.,w=0.;for(int i=-3;i<=3;i++){vec2 u=v+d*float(i);float k=exp(-float(i*i)*.16)*exp(-abs(lz(u)-z)*(9./max(1.,z*.35)));s+=texture(t,u).r*k;w+=k;}o=vec4(s/max(w,1e-4),0.,0.,1.);}',
      { t: { value: null }, tD: { value: null }, d: { value: new T.Vector2() }, P: { value: new T.Vector2() } });

    /* עומק שדה: מה שרחוק מהנקודה החשובה מתרכך, כמו בצילום מקרוב. נצבע אחרי העולם ולפני החלקיקים (רק באיכות גבוהה).
       q = { z: מאיזה מרחק מתחיל הטשטוש, k: כמה מהר הוא גדל, max: הרדיוס הכי גדול בחלקי גובה התמונה } */
    var dfC = 'uniform sampler2D t,tD;uniform vec2 P,px;uniform vec3 Z;float co(vec2 u){float z=P.x/(P.y-texture(tD,u).r);return clamp((z-Z.x)/z*Z.y,0.,1.);}', dfU = function () { return { t: { value: null }, tD: { value: null }, P: { value: new T.Vector2() }, px: { value: new T.Vector2() }, Z: { value: new T.Vector3() } }; };
    var dfm = o.dof ? [F.mat(dfC + 'void main(){vec4 s=vec4(0.);float m=0.;for(int i=0;i<4;i++){vec2 u=v+(vec2(i&1,i>>1)-.5)*px;float c=co(u);s+=vec4(min(texture(t,u).rgb,vec3(24.)),1.)*(c+.0005);m=max(m,c);}o=vec4(s.rgb/s.a,m);}', dfU()),
      F.mat(dfC + 'void main(){vec4 c0=texture(t,v);float R=Z.z,r=max(c0.a*R,2.5);vec3 s=c0.rgb*(c0.a+.0005);float w=c0.a+.0005;for(int i=1;i<46;i++){float f=sqrt(float(i)/45.)*r,a=float(i)*2.39996;vec4 c=texture(t,v+vec2(cos(a),sin(a))*f*px);float k=c.a*smoothstep(-1.,1.,c.a*R-f+.6);s+=c.rgb*k;w+=k;}o=vec4(s/w,1.);}', dfU()),
      F.mat(dfC + 'void main(){float r=co(v)*Z.z,a=smoothstep(.45,1.7,r);if(a<.004)discard;vec2 e=px*max(1.2,r*.15),n=vec2(e.x,-e.y);vec3 s=texture(t,v).rgb*4.+(texture(t,v+vec2(e.x,0)).rgb+texture(t,v-vec2(e.x,0)).rgb+texture(t,v+vec2(0,e.y)).rgb+texture(t,v-vec2(0,e.y)).rgb)*2.+texture(t,v+e).rgb+texture(t,v-e).rgb+texture(t,v+n).rgb+texture(t,v-n).rgb;o=vec4(s/16.,a);}', dfU(), { transparent: true, blending: T.NormalBlending })] : null;
    V.focus = function (cam, q) {
      if (!dfA || !q || !(q.max > 0)) return; var n = cam.near, f = cam.far, R1 = q.max * rh;
      dfm.forEach(function (m, i) { var U = m.uniforms; U.t.value = i === 0 ? hdr.texture : i === 1 ? dfA.texture : dfB.texture; U.tD.value = hdr.depthTexture; U.P.value.set(n * f / (f - n), f / (f - n)); U.Z.value.set(q.z, q.k, i === 2 ? R1 : R1 / 2); U.px.value.set(1 / (i === 1 ? dfA.width : rw), 1 / (i === 1 ? dfA.height : rh)); F.run(m, i === 0 ? dfA : i === 1 ? dfB : hdr); });
    };

    /* טשטוש של סיבוב: מה שמסתובב מהר נמרח לאורך הקשת שלו, כמו בצילום אמיתי (רק לגלגל).
       q = { m: מטריצת המישור שמסתובב, r: רדיוס, a: זווית ההמרחה } */
    var spT = null, spH = new T.Matrix3(), spI = new T.Matrix3(), sp4 = new T.Matrix4(), spm = o.spin ? [
      F.mat('uniform sampler2D t;uniform mat3 H,I;uniform vec2 P;void main(){vec3 q=I*vec3(v*2.-1.,1.);vec2 p=q.xy/q.z;float r=length(p);if(r>P.x)discard;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;vec3 s=vec3(0.);' +
        'for(int i=0;i<16;i++){float a=((float(i)+.5+j)/16.-.5)*P.y,c=cos(a),d=sin(a);vec3 h=H*vec3(p.x*c-p.y*d,p.x*d+p.y*c,1.);s+=min(texture(t,h.xy/h.z*.5+.5).rgb,vec3(24.));}o=vec4(s/16.,1.);}', { t: { value: null }, H: { value: spH }, I: { value: spI }, P: { value: new T.Vector2() } }),
      F.mat('uniform sampler2D t;uniform mat3 I;uniform vec2 P;void main(){vec3 q=I*vec3(v*2.-1.,1.);float r=length(q.xy/q.z);if(r>P.x)discard;o=vec4(texture(t,v).rgb,smoothstep(P.x,P.x*.985,r)*P.y);}', { t: { value: null }, I: { value: spI }, P: { value: new T.Vector2() } }, { transparent: true, blending: T.NormalBlending })] : null;
    V.spin = function (cam, q) {
      if (!spm || !(q.a > 0.006)) return; if (!spT || spT.width !== rw || spT.height !== rh) { if (spT) spT.dispose(); spT = rt(rw, rh); }
      var e = sp4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(q.m).elements; spH.set(e[0], e[4], e[12], e[1], e[5], e[13], e[3], e[7], e[15]); spI.copy(spH).invert();
      spm[0].uniforms.t.value = hdr.texture; spm[0].uniforms.P.value.set(q.r, q.a); F.run(spm[0], spT); spm[1].uniforms.t.value = spT.texture; spm[1].uniforms.P.value.set(q.r, Math.min(1, (q.a - 0.006) / 0.012)); F.run(spm[1], hdr);
    };

    /* התמונה הסופית: חשיפה, זוהר, עקומת צבע, גוונים, הבהובים וקצוות */
    var fin = F.mat('uniform sampler2D t,tB,tA;uniform vec4 rc;uniform float exp0,bloom,sat,con,vig,aoK,blur,chr,flash,fade,sharp;uniform vec3 tint,lift,split,flashC;uniform vec2 px;uniform vec4 sunP;uniform vec3 sunC;uniform float uT;' +
      'float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}' +
      // עקומת צבע לכל ערוץ, עם מעט שמירה על הגוון המקורי
      'vec3 gt(vec3 x){const float P=1.,a=1.,m=.22,l=.4,c=1.3;float l0=((P-m)*l)/a;float S0=m+l0,S1=m+a*l0,C2=(a*P)/(P-S1),CP=-C2/P;vec3 w0=1.-smoothstep(vec3(0.),vec3(m),x),w2=step(vec3(m+l0),x),w1=1.-w0-w2;' +
      'vec3 To=m*pow(x/m,vec3(c)),S=P-(P-S1)*exp(CP*(x-S0)),L=m+a*(x-m);return To*w0+L*w1+S*w2;}' +
      'vec3 tone(vec3 c){vec3 a=gt(c);float m=max(c.r,max(c.g,c.b));vec3 b=c/max(m,1e-4)*gt(vec3(m));return mix(b,a,.62);}' +
      'void main(){vec2 u=(v-rc.xy)/rc.zw,c0=u-.5;vec3 c;vec2 lo=rc.xy+px*.5,hi=rc.xy+rc.zw-px*.5;' +
      'if(blur>.002){float r=length(c0*vec2(1.,.8)),am=blur*smoothstep(.14,.75,r);float j=h(gl_FragCoord.xy)-.5;c=vec3(0.);float w=0.;for(int i=0;i<9;i++){float k=(float(i)+j)/8.;float g=1.-k*.55;c+=min(texture(t,clamp(v-c0*rc.zw*am*k,lo,hi)).rgb,vec3(24.))*g;w+=g;}c/=w;}' +
      'else c=texture(t,v).rgb;' +
      'if(sharp>0.){vec3 a=texture(t,clamp(v+vec2(px.x,0),lo,hi)).rgb,b=texture(t,clamp(v-vec2(px.x,0),lo,hi)).rgb,d=texture(t,clamp(v+vec2(0,px.y),lo,hi)).rgb,e=texture(t,clamp(v-vec2(0,px.y),lo,hi)).rgb;vec3 mn=min(c,min(min(a,b),min(d,e))),mx=max(c,max(max(a,b),max(d,e)));c=clamp(c+(c*4.-a-b-d-e)*sharp,mn,mx);}' +
      'if(chr>0.){vec2 q=c0*rc.zw*dot(c0,c0)*chr;c.r=texture(t,clamp(v+q,lo,hi)).r;c.b=texture(t,clamp(v-q,lo,hi)).b;}' +
      'if(aoK>0.){float a=texture(tA,v).r;c*=mix(1.,a,aoK);}' +
      'vec3 b=texture(tB,v).rgb;c=c+b*bloom;' +
      // השמש בעדשה: כתמי אור עדינים שזזים מולה
      'if(sunP.z>0.){vec2 s=sunP.xy-.5;float as=sunP.w;vec3 f=vec3(0.);for(int i=0;i<5;i++){float k=float(i);vec2 g=.5-s*(.35+k*.42);float r=.018+.022*fract(k*1.7)+.012*k;float d=length((u-g)*vec2(as,1.));f+=sunC*(.05+.03*fract(k*.6))*smoothstep(r,r*.55,d)*mix(vec3(1.,.75,.5),vec3(.55,.8,1.),fract(k*.37));}' +
      'float st=exp(-abs(u.y-sunP.y)*90.)*exp(-abs(u.x-sunP.x)*3.2);f+=sunC*st*.16;c+=f*sunP.z;}' +
      'c*=exp0*tint;c=tone(max(c,0.));' +
      'float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=mix(vec3(.42),c,con);c+=lift*(1.-l)*(1.-l)+split*l*(1.-l)*2.;' +
      'c*=1.-vig*smoothstep(.32,1.05,length(c0*vec2(1.12,1.)*1.35));c=mix(c,flashC,flash);c*=fade;' +
      'c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy+fract(uT)*61.)-.5)/255.;o=vec4(c,1.);}',
      { t: { value: null }, tB: { value: null }, tA: { value: null }, rc: { value: new T.Vector4(0, 0, 1, 1) }, exp0: { value: 1 }, bloom: { value: 0.5 }, sat: { value: 1 }, con: { value: 1 }, vig: { value: 0.3 }, aoK: { value: 0 }, blur: { value: 0 }, chr: { value: 0 }, flash: { value: 0 }, fade: { value: 1 }, sharp: { value: 0 },
        tint: { value: new T.Vector3(1, 1, 1) }, lift: { value: new T.Vector3() }, split: { value: new T.Vector3() }, flashC: { value: new T.Color(1, 1, 1) }, px: { value: new T.Vector2() }, sunP: { value: new T.Vector4() }, sunC: { value: new T.Color(1, 0.9, 0.7) }, uT: G.time });

    /* מדידת הזמן האמיתי של הכרטיס (כשהדפדפן מרשה) */
    var tx = C.getExtension('EXT_disjoint_timer_query_webgl2'), tq = [], tOn = false, tAt = 0;
    function tBegin() { if (!tx || tOn || tq.length > 3 || performance.now() - tAt < 60) return; tAt = performance.now(); var k = C.createQuery(); C.beginQuery(tx.TIME_ELAPSED_EXT, k); tq.push(k); tOn = true; }
    function tEnd() { if (tOn) { C.endQuery(tx.TIME_ELAPSED_EXT); tOn = false; } while (tq.length && !tOn && C.getQueryParameter(tq[0], C.QUERY_RESULT_AVAILABLE)) { var k = tq.shift(), bad = C.getParameter(tx.GPU_DISJOINT_EXT), n = C.getQueryParameter(k, C.QUERY_RESULT) / 1e6; C.deleteQuery(k); if (!bad && n > 0 && n < 200) V.gpu = V.gpu ? V.gpu * 0.9 + n * 0.1 : n; } }

    V.begin = function () { R.info.reset(); tBegin(); R.setRenderTarget(hdr); hdr.viewport.set(0, 0, rw, rh); hdr.scissorTest = false; R.setRenderTarget(hdr); R.clear(true, true, true); };
    // מלבן בחלקים של המסך (0 עד 1, y מלמעלה)
    function px(r) { var x = Math.round(r[0] * rw), y = Math.round((1 - r[1] - r[3]) * rh); return [x, y, Math.round((r[0] + r[2]) * rw) - x, Math.round((1 - r[1]) * rh) - y]; }
    V.draw = function (scene, cam, r) {
      if (r) { var q2 = px(r); hdr.viewport.set(q2[0], q2[1], q2[2], q2[3]); hdr.scissor.set(q2[0], q2[1], q2[2], q2[3]); hdr.scissorTest = true; if (r.clear) { R.setRenderTarget(hdr); R.clear(true, true, true); } } else { hdr.viewport.set(0, 0, rw, rh); hdr.scissorTest = false; }
      R.setRenderTarget(hdr); R.render(scene, cam);
    };
    // מכין את כל התוכניות של הכרטיס מראש (במקביל), כדי שלא ייתקע בפעם הראשונה שרואים משהו
    // גם הצללים צריכים תוכניות משלהם, והספרייה יוצרת אותן רק בצל הראשון ועוצרת את הדף. מכינים אותן ברקע: גוף קטן לכל סוג (צד, הרבה עותקים, צבע לעותק)
    function shades(scene, cam) {
      if (!R.shadowMap.enabled) return null; var ds = new T.Scene(), seen = {}, fog = scene.fog, SD = {}, p; SD[T.FrontSide] = T.BackSide; SD[T.BackSide] = T.FrontSide; SD[T.DoubleSide] = T.DoubleSide;
      scene.traverse(function (x) {
        if (!x.isMesh || !x.castShadow || x.customDepthMaterial || x.isSkinnedMesh || x.isBatchedMesh) return;
        [].concat(x.material).forEach(function (n) {
          if (!n || n.alphaTest > 0 || n.displacementMap) return; var sd = n.shadowSide !== null && n.shadowSide !== undefined ? n.shadowSide : SD[n.side], a = x.geometry.attributes, k = [sd, !!x.isInstancedMesh, !!x.instanceColor, !!a.color, a.color && a.color.itemSize, !!a.uv1, !!a.tangent, !!x.geometry.morphAttributes.position].join(); if (seen[k]) return; seen[k] = 1;
          var m = new T.MeshDepthMaterial({ side: sd }), y = x.isInstancedMesh ? new T.InstancedMesh(x.geometry, m, 1) : new T.Mesh(x.geometry, m); if (x.instanceColor) y.instanceColor = x.instanceColor; ds.add(y);
        });
      });
      if (!ds.children.length) return null; scene.fog = null; R.setRenderTarget(hdr); try { p = R.compileAsync(ds, cam, scene); } finally { scene.fog = fog; R.setRenderTarget(null); } return p;
    }
    /* ההכנה עצמה (כתיבת התוכנית לכל חומר) לוקחת עד 15 אלפיות לחומר. עולם שלם בבת אחת היה עוצר את הדף לחצי שנייה, אז עוברים גוף אחרי גוף עם הפסקות */
    function programs(scene, cam) {
      var L = [], mats = new Set(), i = 0; scene.traverse(function (x) { if ((x.isMesh || x.isPoints || x.isLine || x.isSprite) && x.material) L.push(x); });
      return new Promise(function (ok, no) {
        (function go() {
          if (gone) return ok(); var t = performance.now(), one = { traverse: function (f) { f(L[i]); }, traverseVisible: function () {} };
          try { R.setRenderTarget(hdr); while (i < L.length && performance.now() - t < 4) { R.compile(one, cam, scene).forEach(function (m) { mats.add(m); }); i++; } } catch (e) { return no(e); } finally { R.setRenderTarget(null); }
          if (i < L.length) return setTimeout(go, 6);
          mats.forEach(function (m) { var q = R.properties.get(m).currentProgram; if (!q || q.isReady()) mats.delete(m); }); if (mats.size) setTimeout(go, 10); else ok();
        })();
      });
    }
    V.compile = function (scene, cam) { [down, up].concat(V.q.ao ? [aoM, aoBl] : [], dfm && dfA ? dfm : [], spm || []).forEach(function (m) { V.job(m, hdr); }); V.job(fin, null); return programs(scene, cam).then(function () { return gone ? null : shades(scene, cam); }).then(V.ready).then(V.settle); };
    /* הכרטיס באמת מכין כל חומר וכל גוף רק בציור הראשון שלהם. מציירים אותם קבוצה אחרי קבוצה לפינה קטנה שאף אחד לא רואה, במקום עצירה אחת ארוכה בתמונה הראשונה */
    V.touch = function (scene, cam) {
      return new Promise(function (ok) {
        var c = cam.clone(), lit = [], L = [], seen = {}, sets = [], cur = null, i = 0, shd = []; c.layers.set(31);
        scene.traverseVisible(function (x) { if (x.isLight) { lit.push(x); if (x.shadow && x.castShadow) shd.push(x.shadow); } });
        scene.traverse(function (x) { if ((x.isMesh || x.isPoints || x.isLine || x.isSprite) && x.material && x.geometry) L.push(x); });
        L.forEach(function (x) { var k = [].concat(x.material).map(function (m) { return m.uuid; }).join() + (x.isInstancedMesh ? 'i' : ''), p = x.geometry.attributes.position, n = p ? p.count : 0, nw = !seen[k]; seen[k] = 1; if (nw || !cur || cur.n > 30000) { cur = { l: [], n: 0 }; sets.push(cur); } cur.l.push(x); cur.n += n; });
        scene.updateMatrixWorld();
        function one(l) {
          var back = [], auto = scene.matrixWorldAutoUpdate; function put(o, k, v) { if (o[k] !== v) { back.push([o, k, o[k]]); o[k] = v; } }
          lit.forEach(function (x) { put(x.layers, 'mask', x.layers.mask | (1 << 31)); });
          l.forEach(function (x) { put(x.layers, 'mask', 1 << 31); put(x, 'frustumCulled', false); if (x.isInstancedMesh && !x.count) put(x, 'count', 1); for (var q = x; q; q = q.parent) put(q, 'visible', true); });
          scene.matrixWorldAutoUpdate = false; hdr.viewport.set(0, 0, 4, 4); hdr.scissor.set(0, 0, 4, 4); hdr.scissorTest = true; R.shadowMap.needsUpdate = true; R.setRenderTarget(hdr);
          try { R.render(scene, c); } finally { hdr.scissorTest = false; hdr.viewport.set(0, 0, rw, rh); R.setRenderTarget(null); scene.matrixWorldAutoUpdate = auto; for (var j = back.length - 1; j >= 0; j--) back[j][0][back[j][1]] = back[j][2]; }
        }
        // מחכים שהכרטיס יסיים קבוצה לפני הבאה, אחרת כולן מצטברות ועוצרות את הגלגל ביחד
        var fc = null, fAt = 0, tl = store('dbg3d') ? window.__touch = window.__touch || [] : null; (function go() {
          if (gone) return ok(); if (fc) { if (C.getSyncParameter(fc, C.SYNC_STATUS) !== C.SIGNALED && performance.now() - fAt < 200) { setTimeout(go, 4); return; } C.deleteSync(fc); fc = null; if (tl) tl.push([Math.round(performance.now() - fAt), sets[i - 1].l.map(function (x) { var m = [].concat(x.material)[0]; return m.type + ':' + (m.customProgramCacheKey ? String(m.customProgramCacheKey()).slice(0, 26) : ''); })[0], sets[i - 1].l.length, sets[i - 1].n]); }
          if (i < sets.length) { try { one(sets[i++].l); } catch (e) { if (window.console) console.warn('touch', e); i = sets.length; } fc = C.fenceSync(C.SYNC_GPU_COMMANDS_COMPLETE, 0); C.flush(); fAt = performance.now(); setTimeout(go, 5); return; }
          shd.forEach(function (s) { s.needsUpdate = true; }); R.shadowMap.needsUpdate = true; ok();
        })();
      });
    };
    V.clearDepth = function () { R.setRenderTarget(hdr); R.clearDepth(); };
    // views = [{ r: מלבן, cam, blur, chr, flash, flashC, fade, sun: [x, y, כמה] }]
    V.end = function (views) {
      var Q = V.q, L = V.look, i, k, src = hdr.texture, U;
      hdr.scissorTest = false;
      if (Q.ao && L.ao > 0 && views.length === 1 && views[0].cam) {
        var c = views[0].cam, n = c.near, f = c.far, t = Math.tan(c.fov * Math.PI / 360); U = aoM.uniforms;
        U.tD.value = hdr.depthTexture; U.P.value.set(n * f / (f - n), f / (f - n), o.aoFar || 70, L.near || 0); U.S.value.set(t * c.aspect, t); U.rad.value = o.ao || 0.7; U.px.value.set(1 / rw, 1 / rh);
        F.run(aoM, aoT); U = aoBl.uniforms; U.tD.value = hdr.depthTexture; U.P.value.set(n * f / (f - n), f / (f - n));
        U.t.value = aoT.texture; U.d.value.set(2 / rw, 0); F.run(aoBl, aoB); U.t.value = aoB.texture; U.d.value.set(0, 2 / rh); F.run(aoBl, aoT);
      }
      U = down.uniforms; U.thr.value = L.thr;
      for (i = 0; i < chain.length; i++) { k = i ? chain[i - 1] : hdr; U.first.value = i ? 0 : 1; U.t.value = i ? k.texture : src; U.px.value.set(1 / (i ? k.width : rw), 1 / (i ? k.height : rh)); F.run(down, chain[i]); }
      U = up.uniforms;
      for (i = chain.length - 1; i > 0; i--) { U.t.value = chain[i].texture; U.px.value.set(1.2 / chain[i].width, 1.2 / chain[i].height); U.k.value = i > 2 ? 1.05 : 0.85; F.run(up, chain[i - 1]); }
      U = fin.uniforms; U.t.value = src; U.tB.value = chain[0].texture; U.px.value.set(1 / rw, 1 / rh);
      U.exp0.value = L.exp; U.bloom.value = L.bloom; U.sat.value = L.sat; U.con.value = L.con; U.vig.value = L.vig; U.tint.value.fromArray(L.tint); U.lift.value.fromArray(L.lift); U.split.value.fromArray(L.split); U.sharp.value = V.q.scale * V.res < 0.97 ? 0.09 : 0;
      var one = views.length === 1; U.aoK.value = Q.ao && one && views[0].cam ? L.ao : 0; U.tA.value = aoT ? aoT.texture : null;
      R.setRenderTarget(null); if (!one) { R.setScissorTest(true); }
      views.forEach(function (w) {
        var r = w.r || [0, 0, 1, 1]; U.rc.value.set(r[0], 1 - r[1] - r[3], r[2], r[3]); U.blur.value = w.blur || 0; U.chr.value = w.chr || 0; U.flash.value = w.flash || 0; if (w.flashC) U.flashC.value.set(w.flashC); U.fade.value = w.fade === undefined ? 1 : w.fade;
        if (w.sun) U.sunP.value.set(w.sun[0], w.sun[1], w.sun[2], r[2] * w0 / (r[3] * h0)); else U.sunP.value.z = 0;
        if (!one) R.setScissor(Math.round(r[0] * gl.width), Math.round((1 - r[1] - r[3]) * gl.height), Math.ceil(r[2] * gl.width), Math.ceil(r[3] * gl.height));
        F.run(fin, null);
      });
      if (!one) R.setScissorTest(false);
      tEnd(); tune();
    };

    /* ── איכות אוטומטית ── */
    var ds = [], lastT = 0, bad = 0, good = 0, hold = 0, hz = 60, t0 = performance.now();
    V.want = touch ? 60 : 360;
    function tune() {
      var t = performance.now(), d = t - lastT; lastT = t; if (q || o.steady || d > 120 || document.hidden || t - t0 < 1500) { if (d > 120) ds.length = 0; return; }
      ds.push(d); if (ds.length < 40 || ds.reduce(function (a, b) { return a + b; }, 0) < 700) return;
      var s = ds.slice().sort(function (a, b) { return a - b; }), avg = ds.reduce(function (a, b) { return a + b; }, 0) / ds.length; ds.length = 0;
      hz = Math.max(hz, Math.min(400, 1000 / s[Math.floor(s.length * 0.2)]));      // קצב המסך: הפריימים הכי מהירים
      var goal = Math.min(hz, V.want, V.lvl >= 3 ? 360 : V.lvl === 2 ? 144 : 60), fps = 1000 / avg; V.fps = fps;
      if (t < hold) return;
      if (fps < goal * 0.86 && !(V.gpu && V.gpu < 500 / goal)) { good = 0; if (++bad >= 2) { bad = 0; lower(); hold = t + 1800; } } else { bad = 0; good++; }
    }
    function lower() {
      if (V.res > 0.8) { V.res = Math.max(0.75, V.res - 0.12); return; }
      if (V.lvl > 0) { V.setLevel(V.lvl - 1, true); V.res = 0.95; }
      else V.res = Math.max(0.55, V.res - 0.1);
    }
    V.setLevel = function (n, keep) { V.lvl = n; V.q = Object.assign({}, LV[n]); sized = false; if (keep) store('gmGfx', String(n)); if (V.onLevel) V.onLevel(V.q); };
    V.destroy = function (scenes) {
      // היה הרבה מקום פנוי בכרטיס? בפעם הבאה מנסים שלב אחד יותר יפה
      if (!q && !o.steady && !obs && V.lvl < guess(C) && V.gpu && V.gpu * 2.4 < 1000 / Math.min(hz, V.want)) store('gmGfx', String(V.lvl + 1));
      gone = true; mo.disconnect(); var seen = new Set(); if (V.hTmp) V.hTmp.dispose(); if (V.nTmp) V.nTmp.dispose();
      function kill(x) { if (x && x.dispose && !seen.has(x)) { seen.add(x); try { x.dispose(); } catch (e) {} } }
      [].concat(scenes || []).forEach(function (s) { s.traverse(function (n) { kill(n.geometry); if (n.dispose && n.isInstancedMesh) kill(n); if (n.shadow) kill(n.shadow.map); [].concat(n.material || []).forEach(function (m) { Object.keys(m).forEach(function (k) { if (m[k] && m[k].isTexture) kill(m[k]); }); kill(m); }); }); });
      [hdr, aoT, aoB, dfA, dfB, spT].concat(chain).forEach(kill); [down, up, aoM, aoBl, fin, V.nMat].concat(dfm || [], spm || []).forEach(kill); F.free(); if (V.unfog) V.unfog();
      R.dispose(); try { R.forceContextLoss(); } catch (e) {} gl.remove();
    };
    return V;
  };

  /* ═════════ ערפל ואוויר ═════════
     מחליף את הערפל של Three: תלוי במרחק ובגובה, ונצבע חם יותר מול השמש. גם מרכך את הקצה של אזור הצל. */
  G.air = function (V, f) {
    var C = V.T.ShaderChunk, old = {}, v3 = function (a) { return 'vec3(' + a.map(function (x) { return (+x).toFixed(4); }).join(',') + ')'; }, set = function (k, s) { if (!(k in old)) old[k] = C[k]; C[k] = s; };
    set('fog_pars_vertex', '#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif'); set('fog_vertex', '#ifdef USE_FOG\nvFogV=mvPosition.xyz*mat3(viewMatrix);\n#endif');
    G.fogGL = 'vec3 airFog(vec3 c,vec3 fv,vec3 fc,float fn,float ff){float d=length(fv);vec3 r=fv/max(d,1e-4);float a=1.-exp(-pow(max(d-fn,0.)/ff,1.35)*1.9);a*=mix(1.,exp(-max(cameraPosition.y+fv.y,0.)*' + (f.fall || 0).toFixed(5) + '),' + (f.fall ? 0.85 : 0).toFixed(2) + ');' +
      'float s=max(dot(r,' + v3(f.sun) + '),0.);vec3 k=fc+' + v3(f.glow || [0, 0, 0]) + '*(pow(s,7.)*.8+pow(s,40.)*.6);return mix(c,k,a);}';
    set('fog_pars_fragment', '#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogNear;uniform float fogFar;varying vec3 vFogV;\n' + G.fogGL + '\n#endif');
    set('fog_fragment', '#ifdef USE_FOG\ngl_FragColor.rgb=airFog(gl_FragColor.rgb,vFogV,fogColor,fogNear,fogFar);\n#endif');
    set('shadowmap_pars_fragment', C.shadowmap_pars_fragment.replace(/\)\s*\*\s*0\.2;/, ') * 0.2; vec2 sEd = abs( shadowCoord.xy - 0.5 ) * 2.0; shadow = mix( shadow, 1.0, smoothstep( 0.8, 1.0, max( sEd.x, sEd.y ) ) );'));
    V.unfog = function () { Object.keys(old).forEach(function (k) { C[k] = old[k]; }); };
  };

  /* ═════════ שמיים ═════════
     מצוירים פעם אחת לתמונה עגולה גדולה (עננים, כוכבים, זוהר), ומשם גם ההשתקפויות. השמש/הירח מצוירים חיים. */
  G.sky = function (V, s) {
    var T = V.T, R = V.R, F = V.F, v3 = function (a) { return new T.Vector3(a[0], a[1], a[2]); }, col = function (a) { return typeof a === 'string' ? new T.Color(a) : new T.Color(a[0], a[1], a[2]); };
    var wq = V.lvl >= 3 ? 4096 : V.lvl >= 2 ? 3072 : 2048, eq = new T.WebGLRenderTarget(wq, wq / 2, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, generateMipmaps: false });
    var sun = v3(s.sun).normalize();
    var U = { top: { value: col(s.top) }, mid: { value: col(s.mid) }, hor: { value: col(s.hor) }, gnd: { value: col(s.gnd) }, sun: { value: sun }, sunC: { value: col(s.sunC) }, cl: { value: new T.Vector4(s.cover || 0, s.cscale || 1, s.cdens === undefined ? 1 : s.cdens, s.stars || 0) }, clL: { value: col(s.cLit || '#ffffff') }, clD: { value: col(s.cDark || '#8090a0') }, glow: { value: s.glow === undefined ? 1 : s.glow }, midH: { value: s.midH || 0.25 } };
    // חלל: ערפילית, שביל החלב וכוכבים, על כל הכדור (גם מתחת לאופק)
    // o6 = 6, אבל הכרטיס לא יודע את זה מראש: אחרת הוא פורש 42 פעמים את אותו רעש, וההכנה עוצרת את הדף לרבע שנייה
    var SPACE = '\n#define o6 (gl_FragCoord.x>-9.?6:5)\nfloat h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}' +
      'float f3(vec3 p){float s=0.,a=.5;int k=o6;for(int i=0;i<k;i++){s+=a*n3(p);p=p*2.03+vec3(11.7,5.3,8.1);a*=.5;}return s;}' +
      '\nvoid main(){float az=(v.x-.5)*6.2831853,el=(v.y-.5)*3.14159265;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));vec3 q=d*1.6+vec3(4.,9.,2.),w=vec3(f3(q+1.7),f3(q*1.1+8.3),f3(q*.9+3.1));float n=f3(q*1.5+w*2.),n2=f3(q*3.6+w*2.8);' +
      'float bd=exp(-pow(dot(d,normalize(vec3(.42,.80,.43)))*1.9,2.));float nb=smoothstep(.40,.74,n*.72+bd*.26)*(.25+1.1*n2);vec3 c=top*(.35+.9*f3(d*1.3+2.));c+=mix(clD,clL,smoothstep(.34,.66,n2))*nb*cl.z;c+=hor*nb*nb*smoothstep(.46,.68,w.x)*1.5;c+=mid*bd*(.25+.5*n2);c*=1.-.72*smoothstep(.50,.70,f3(q*2.7+w*3.2+5.))*bd;' +
      'vec3 p=d*190.;float r=h31(floor(p));c+=smoothstep(.42,.0,length(fract(p)-.5))*step(.982,r)*cl.w*(.25+2.2*pow(fract(r*917.),5.));float sd=max(dot(d,sun),0.);c+=sunC*glow*(pow(sd,60.)*.10+pow(sd,900.)*.8);o=vec4(max(c,0.),1.);}';
    var m = F.mat('uniform vec3 top,mid,hor,gnd,sun,sunC,clL,clD;uniform vec4 cl;uniform float glow,midH;\n' + G.NOISE + (s.space ? SPACE :
      '\nvoid main(){float az=(v.x-.5)*6.2831853,el=(v.y-.5)*3.14159265;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));float y=d.y;' +
      'vec3 c=mix(hor,mid,smoothstep(0.,midH,y));c=mix(c,top,smoothstep(midH*.7,.95,y));c=mix(c,gnd,smoothstep(0.,-.06,y));' +
      'float sd=max(dot(d,sun),0.);c+=sunC*glow*(pow(sd,6.)*.16+pow(sd,28.)*.3+pow(sd,180.)*.55)*smoothstep(-.12,.05,y);' +
      'if(cl.w>0.&&y>0.){vec2 q=vec2(az*140.,el*140.);vec2 i=floor(q);vec2 r=h22(i);float st=smoothstep(.12,.0,length(fract(q)-.2-r*.6))*step(.972,h21(i+7.));c+=st*cl.w*(.35+1.6*r.x*r.x)*smoothstep(.02,.35,y);}' +
      // עננים: שכבה שטוחה גבוהה, מוארת מהצד של השמש
      'if(cl.x>0.&&y>.012){vec2 p=d.xz/(y+.13)*cl.y;float n=fbm(p*1.7+vec2(3.1,7.7),4096.),n2=fbm(p*5.3+n*2.,4096.);float a=smoothstep(1.-cl.x,1.-cl.x+.32,n*.72+n2*.28);vec2 sp=sun.xz*.09;float ns=fbm((p+sp)*1.7+vec2(3.1,7.7),4096.);float li=clamp(.5+(n-ns)*4.5,0.,1.);' +
      'vec3 cc=mix(clD,clL,li)+sunC*pow(sd,12.)*(1.-a*.6)*.7;a*=smoothstep(.012,.16,y)*cl.z;c=mix(c,cc,a);}' +
      'o=vec4(max(c,0.),1.);}'), U);
    var pm = G.pmrem(V, eq), out = { env: null }, env = null;
    out.ready = V.job(m, eq, function () { return Promise.all([V.paint(m, eq), pm.gm]).then(function () { if (out.off) return; m.dispose(); env = pm.fromEquirectangular(eq.texture); pm.dispose(); V.R.setRenderTarget(null); out.env = env.texture; }); });
    var mat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { t: { value: eq.texture }, sun: { value: sun }, sunC: { value: col(s.sunC) }, disc: { value: new T.Vector4(s.disc || 0, s.discK || 1, s.moon ? 1 : 0, 0) }, k: { value: 1 }, uT: G.time, aur: { value: s.aurora || 0 } },
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: 'varying vec3 d;uniform sampler2D t;uniform vec3 sun,sunC;uniform vec4 disc;uniform float k,uT,aur;\n' + G.NOISE +
        '\nvoid main(){vec3 n=normalize(d);vec2 u=vec2(atan(n.z,n.x)/6.2831853+.5,asin(clamp(n.y,-1.,1.))/3.14159265+.5);vec3 c=textureLod(t,u,0.).rgb*k;' +
        'if(disc.x>0.){float a=acos(clamp(dot(n,sun),-1.,1.))/disc.x;if(disc.z>.5){float m=smoothstep(1.,.96,a);vec3 x=normalize(cross(sun,vec3(0,1,0)));vec3 y=cross(x,sun);vec2 q=vec2(dot(n,x),dot(n,y))/disc.x;float cr=fbm3(q*2.6+9.,512.);c=mix(c,sunC*disc.y*(.62+.6*cr)*(1.-.25*dot(q,q)),m);}else c+=sunC*disc.y*smoothstep(1.,.82,a);}' +
        'if(aur>0.&&n.y>.02){vec2 q=n.xz/(n.y+.25);float w=0.;for(int i=0;i<3;i++){float f=float(i);float b=q.y*1.2+f*.9+sin(q.x*1.1+uT*.07+f*2.)*.55+vn(q*1.6+uT*.03,512.)*.7-1.2;w+=exp(-b*b*9.)*(.5+.5*vn(vec2(q.x*7.+f*9.,uT*.25),512.));}c+=mix(vec3(.1,.95,.55),vec3(.55,.25,.95),smoothstep(.15,.7,n.y))*w*aur*smoothstep(.03,.25,n.y)*smoothstep(1.,.45,n.y);}' +
        'gl_FragColor=vec4(c,1.);}' });
    var mesh = new T.Mesh(new T.SphereGeometry(1, 48, 24), mat); mesh.frustumCulled = false; mesh.renderOrder = 50;
    return Object.assign(out, { mesh: mesh, tex: eq, sun: sun, free: function () { if (env) env.dispose(); eq.dispose(); } });
  };

  /* ═════════ חומרים שנוצרים בכרטיס המסך ═════════
     surf כותב: col (צבע ליניארי), h (גובה 0..1), ro (חספוס), me (מתכת), ao, em (זוהר). הכול חוזר על עצמו בלי תפר (W = כמה תאים בכל כיוון). */
  G.bake = function (V, code, p) {
    p = p || {}; var T = V.T, F = V.F, n = p.size || V.q.tex, out = {}, an = Math.min(p.aniso || 16, V.R.capabilities.getMaxAnisotropy());
    // תוכנית אחת לכל החומר (md בוחר מה לצייר): צבע, אחר כך תכונות, ואז גובה, שממנו מחשבים את הבליטות
    var m = F.mat(G.NOISE + '\nuniform int md;\nvoid surf(vec2 u,out vec3 col,out float h,out float ro,out float me,out float ao,out float em){col=vec3(.5);h=.5;ro=.8;me=0.;ao=1.;em=0.;\n' + code + '\n}\nvoid main(){vec3 c;float h,r,m,a,e;surf(v,c,h,r,m,a,e);o=md==0?vec4(c,h):md==1?vec4(a,r,m,e):vec4(h);}', { md: { value: 0 } });
    ['map', 'normalMap', 'orm'].forEach(function (k) {
      if (p.only && p.only.indexOf(k) < 0) return;
      var t = new T.WebGLRenderTarget(n, n, { type: T.UnsignedByteType, format: T.RGBAFormat, colorSpace: k === 'map' ? T.SRGBColorSpace : T.NoColorSpace, depthBuffer: false, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: an });
      out[k] = t.texture; out[k].userData = { rt: t }; var kill = t.texture.dispose.bind(t.texture); t.texture.dispose = function () { kill(); t.dispose(); };
    });
    if (!V.nMat) { V.nMat = F.mat('uniform sampler2D t;uniform float bump;uniform vec2 px;void main(){float x=textureLod(t,v+vec2(px.x,0),0.).r-textureLod(t,v-vec2(px.x,0),0.).r,y=textureLod(t,v+vec2(0,px.y),0.).r-textureLod(t,v-vec2(0,px.y),0.).r;o=vec4(normalize(vec3(-x*bump,-y*bump,1.))*.5+.5,1.);}', { t: { value: null }, bump: { value: 1 }, px: { value: new T.Vector2() } }); V.nJob = V.job(V.nMat, out.map.userData.rt); }
    V.job(m, out.map.userData.rt, function () {
      if (out.map) { m.uniforms.md.value = 0; F.run(m, out.map.userData.rt); } if (out.orm) { m.uniforms.md.value = 1; F.run(m, out.orm.userData.rt); }
      if (out.normalMap) { if (!V.hTmp || V.hTmp.width !== n) { if (V.hTmp) V.hTmp.dispose(); V.hTmp = new T.WebGLRenderTarget(n, n, { type: T.HalfFloatType, format: T.RedFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping }); }
        m.uniforms.md.value = 2; F.run(m, V.hTmp); var U = V.nMat.uniforms; U.t.value = V.hTmp.texture; U.bump.value = (p.bump === undefined ? 1 : p.bump) * n / 256; U.px.value.set(1 / n, 1 / n); F.run(V.nMat, out.normalMap.userData.rt); }
      m.dispose(); V.R.setRenderTarget(null);
    });
    return out;
  };

  /* ═════════ הרחבת החומרים של Three ═════════
     p = { key, u: משתנים, vp/v: בקודקוד, fp: פונקציות, map / rough / metal / normal / emis / out: קטעים שנוספים אחרי השלב המתאים }.
     תמיד יש: vWP (מיקום בעולם), vOP (מיקום בדגם), uT (זמן). */
  var pid = 0;
  G.patch = function (m, p) {
    var key = p.key || 'p' + (++pid);
    m.onBeforeCompile = function (s) {
      Object.keys(p.u || {}).forEach(function (k) { s.uniforms[k] = p.u[k]; }); s.uniforms.uT = G.time;
      var pars = '\nvarying vec3 vWP;varying vec3 vOP;uniform float uT;\n';
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + pars + (p.vp || ''))
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (p.vn || ''))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (p.v || ''))
        .replace('#include <project_vertex>', '{vec4 gW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ngW=instanceMatrix*gW;\n#endif\nvWP=(modelMatrix*gW).xyz;vOP=position;}\n#include <project_vertex>\n' + (p.v2 || ''));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + pars + (p.fp || ''))
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + (p.map || ''))
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (p.rough || ''))
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (p.metal || ''))
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (p.normal || ''))
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (p.emis || ''))
        .replace('#include <opaque_fragment>', (p.out || '') + '\n#include <opaque_fragment>');
      if (p.done) p.done(s);
    };
    m.customProgramCacheKey = function () { return key; };
    return m;
  };
  /* חומר לדגמים שנבנו בקוד: צבע, חספוס, מתכת וזוהר לכל חלק (המאפיין aM), ומעט לכלוך עדין כדי שלא ייראה פלסטיק */
  G.propMat = function (V, o) {
    o = o || {}; var T = V.T, M = new (o.phys ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)(Object.assign({ vertexColors: true, roughness: 1, metalness: 0 }, o.mat || {}));
    if (!V.grunge) V.grunge = G.bake(V, 'float a=fbm(u*8.,8.),b=fbm(u*24.+3.,24.);vec4 k=vor(u*10.,10.);col=vec3(a,b,smoothstep(.0,.05,k.y));h=a*.6+b*.4;ro=b;', { size: 512, only: ['map'] }).map;
    var gk = o.grime === undefined ? 0.18 : o.grime;
    return G.patch(M, { key: 'prop' + (o.key || '') + gk.toFixed(2) + (o.phys ? 'P' : ''), u: Object.assign({ tGr: { value: V.grunge } }, o.u || {}),
      vp: 'attribute vec3 aM;varying vec3 vM;' + (o.vp || ''), v: 'vM=aM;' + (o.v || ''), vn: o.vn, v2: o.v2,
      fp: 'varying vec3 vM;uniform sampler2D tGr;float gGr;' + (o.fp || ''),
      map: 'vec3 gN=abs(normalize(cross(dFdx(vWP),dFdy(vWP))));vec2 gP=gN.y>.6?vWP.xz:gN.x>gN.z?vWP.zy:vWP.xy;vec3 g3=texture2D(tGr,gP*.21).rgb;gGr=(g3.r-.5)*1.1+(g3.g-.5)*.7;diffuseColor.rgb*=1.+gGr*' + gk.toFixed(3) + '*(1.-step(.001,vM.z));' + (o.map || ''),
      rough: 'roughnessFactor=clamp(vM.x+gGr*' + (gk * 0.9).toFixed(3) + ',.04,1.);' + (o.rough || ''), metal: 'metalnessFactor=vM.y;', normal: o.normal, emis: 'totalEmissiveRadiance+=vColor.rgb*vM.z;' + (o.emis || ''), out: o.out, done: o.done });
  };

  /* ═════════ בניית דגמים ═════════ */
  G.kit = function (T) {
    var K = {};
    function geo(pos, nor, idx, uv) { var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos instanceof Float32Array ? pos : new Float32Array(pos), 3)); if (nor) g.setAttribute('normal', new T.BufferAttribute(nor instanceof Float32Array ? nor : new Float32Array(nor), 3)); if (uv) g.setAttribute('uv', new T.BufferAttribute(uv instanceof Float32Array ? uv : new Float32Array(uv), 2)); if (idx) g.setIndex(idx.length && pos.length / 3 > 65535 ? new T.BufferAttribute(new Uint32Array(idx), 1) : new T.BufferAttribute(new Uint16Array(idx), 1)); if (!nor) g.computeVertexNormals(); return g; }
    K.geo = geo;
    // קופסה עם פינות מעוגלות: הקצוות תופסים אור, וזה מה שהופך "קוביות" לחפצים
    K.box = function (w, h, d, r, s) {
      r = Math.min(r === undefined ? 0.03 : r, w / 2, h / 2, d / 2); s = s || 1; var P = [], N = [], I = [], U = [], hx = w / 2, hy = h / 2, hz = d / 2;
      function line(half) { var a = [], i; for (i = 0; i <= s; i++) a.push(-half + r * i / s); for (i = 0; i <= s; i++) a.push(half - r + r * i / s); return a; }
      var X = line(hx), Y = line(hy), Z = line(hz), v = [0, 0, 0];
      [[0, 1, 2, 1], [0, 1, 2, -1], [2, 1, 0, 1], [2, 1, 0, -1], [0, 2, 1, 1], [0, 2, 1, -1]].forEach(function (f) {
        var A = f[0] === 0 ? X : Z, B = f[1] === 1 ? Y : Z, H = [hx, hy, hz], b = P.length / 3, na = A.length, nb = B.length;
        for (var j = 0; j < nb; j++) for (var i = 0; i < na; i++) {
          v[f[0]] = A[i]; v[f[1]] = B[j]; v[f[2]] = H[f[2]] * f[3];
          var c = [clamp(v[0], -hx + r, hx - r), clamp(v[1], -hy + r, hy - r), clamp(v[2], -hz + r, hz - r)], n = [v[0] - c[0], v[1] - c[1], v[2] - c[2]], l = Math.hypot(n[0], n[1], n[2]) || 1;
          if (r <= 0) { n = [0, 0, 0]; n[f[2]] = f[3]; l = 1; }
          P.push(c[0] + n[0] / l * r, c[1] + n[1] / l * r, c[2] + n[2] / l * r); N.push(n[0] / l, n[1] / l, n[2] / l); U.push(A[i], B[j]);
        }
        // סדר הקודקודים לפי כיוון הפאה, כדי שהפנים יפנו החוצה
        var fl = (f[0] === 0 && f[1] === 1 ? 1 : f[0] === 2 && f[1] === 1 ? -1 : -1) * f[3];
        for (j = 0; j < nb - 1; j++) for (i = 0; i < na - 1; i++) { var a = b + j * na + i; if (fl > 0) I.push(a, a + 1, a + na + 1, a, a + na + 1, a + na); else I.push(a, a + na + 1, a + 1, a, a + na, a + na + 1); }
      });
      return geo(P, N, I, U);
    };
    // גוף סיבובי מפרופיל [[רדיוס, y], ...]. פינות חדות נשארות חדות
    K.lathe = function (pts, n, o) {
      o = o || {}; n = n || 24; var P = [], N = [], I = [], U = [], a0 = o.a0 || 0, a1 = o.a1 === undefined ? TAU : o.a1, seg = [], i, j;
      for (i = 0; i < pts.length - 1; i++) { var dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dy) || 1; seg.push([dy / l, -dx / l]); }
      for (i = 0; i < seg.length; i++) {
        var s = seg[i], p = seg[i - 1], q = seg[i + 1], n0 = p && p[0] * s[0] + p[1] * s[1] > 0.6 ? [p[0] + s[0], p[1] + s[1]] : s, n1 = q && q[0] * s[0] + q[1] * s[1] > 0.6 ? [q[0] + s[0], q[1] + s[1]] : s, b = P.length / 3;
        [[pts[i], n0], [pts[i + 1], n1]].forEach(function (e, k) { var L = Math.hypot(e[1][0], e[1][1]) || 1; for (j = 0; j <= n; j++) { var t = a0 + (a1 - a0) * j / n, c = Math.cos(t), z = Math.sin(t); P.push(e[0][0] * c, e[0][1], e[0][0] * z); N.push(e[1][0] / L * c, e[1][1] / L, e[1][0] / L * z); U.push(j / n, k); } });
        for (j = 0; j < n; j++) { var x = b + j, y = b + n + 1 + j; I.push(x, y, x + 1, y, y + 1, x + 1); }
      }
      return geo(P, N, I, U);
    };
    K.cyl = function (r0, r1, h, n, bev) { bev = bev === undefined ? Math.min(r0, r1, h / 2) * 0.12 : bev; var a = -h / 2, b = h / 2; return K.lathe(bev ? [[0, a], [Math.max(0, r0 - bev), a], [r0, a + bev], [r1, b - bev], [Math.max(0, r1 - bev), b], [0, b]] : [[0, a], [r0, a], [r1, b], [0, b]], n || 18); };
    K.sph = function (r, n) { return new T.SphereGeometry(r, n || 18, Math.max(6, Math.round((n || 18) * 0.66))); };
    K.tor = function (r, t, a, b, arc) { return new T.TorusGeometry(r, t, a || 8, b || 28, arc || TAU); };
    K.cone = function (r, h, n) { return K.lathe([[0, -h / 2], [r, -h / 2], [0, h / 2]], n || 14); };
    // משטח חלק דרך רשת נקודות: rows[i][j] = [x, y, z]
    K.grid = function (rows, o) {
      o = o || {}; var P = [], I = [], U = [], n = rows.length, m = rows[0].length, i, j;
      for (i = 0; i < n; i++) for (j = 0; j < m; j++) { P.push(rows[i][j][0], rows[i][j][1], rows[i][j][2]); U.push(j / (m - 1), i / (n - 1)); }
      for (i = 0; i < n - 1; i++) for (j = 0; j < m - 1; j++) { var a = i * m + j, b = a + 1, c = a + m, d = c + 1; if (o.flip) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d); }
      var g = geo(P, null, I, U);
      if (o.wrap) { var N = g.attributes.normal; for (i = 0; i < n; i++) { var p = i * m, q = p + m - 1, x = N.getX(p) + N.getX(q), y = N.getY(p) + N.getY(q), z = N.getZ(p) + N.getZ(q), l = Math.hypot(x, y, z) || 1; N.setXYZ(p, x / l, y / l, z / l); N.setXYZ(q, x / l, y / l, z / l); } }
      return g;
    };
    // עקומה חלקה דרך נקודות (קטמול-רום), n נקודות
    K.curve = function (P, n, closed) {
      var out = [], L = P.length, S = closed ? L : L - 1, d = P[0].length;
      for (var i = 0; i < n; i++) {
        var u = i / (closed ? n : n - 1) * S, k = Math.min(S - 1, Math.floor(u)), t = u - k, g = function (q) { return P[closed ? (q % L + L) % L : clamp(q, 0, L - 1)]; }, a = g(k - 1), b = g(k), c = g(k + 1), e = g(k + 2), r = [];
        for (var j = 0; j < d; j++) r.push(0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t * t * t));
        out.push(r);
      }
      return out;
    };
    // צינור לאורך נקודות. r = רדיוס או פונקציה של 0..1
    K.tube = function (pts, r, seg, cap) {
      seg = seg || 8; var rows = [], up = [0, 1, 0], n = pts.length, prev = null;
      for (var i = 0; i < n; i++) {
        var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(t[0], t[1], t[2]) || 1; t = [t[0] / l, t[1] / l, t[2] / l];
        var u = prev || (Math.abs(t[1]) > 0.9 ? [1, 0, 0] : up), dt = u[0] * t[0] + u[1] * t[1] + u[2] * t[2]; u = [u[0] - t[0] * dt, u[1] - t[1] * dt, u[2] - t[2] * dt]; l = Math.hypot(u[0], u[1], u[2]) || 1; u = [u[0] / l, u[1] / l, u[2] / l]; prev = u;
        var w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], rf = typeof r === 'function' && r.length > 1, R = rf ? 0 : typeof r === 'function' ? r(i / (n - 1)) : r, row = [];      // r(t) או r(t, זווית)
        for (var j = 0; j <= seg; j++) { var an = j / seg * TAU; if (rf) R = r(i / (n - 1), an); var c = Math.cos(an) * R, s = Math.sin(an) * R; row.push([pts[i][0] + u[0] * c + w[0] * s, pts[i][1] + u[1] * c + w[1] * s, pts[i][2] + u[2] * c + w[2] * s]); }
        rows.push(row);
      }
      if (cap !== false) { var f = function (k) { var p = pts[k]; return rows[k ? rows.length - 1 : 0].map(function () { return p.slice(); }); }; rows = [f(0)].concat(rows, [f(n - 1)]); }
      return K.grid(rows, { wrap: true, flip: true });
    };
    // צורה שטוחה (נקודות x,y) עם עובי ופאה משופעת
    K.extrude = function (pts, d, bev, holes) {
      var sh = new T.Shape(pts.map(function (p) { return new T.Vector2(p[0], p[1]); })); (holes || []).forEach(function (h) { sh.holes.push(new T.Path(h.map(function (p) { return new T.Vector2(p[0], p[1]); }))); });
      var g = new T.ExtrudeGeometry(sh, { depth: d - (bev || 0) * 2, bevelEnabled: !!bev, bevelThickness: bev || 0, bevelSize: bev || 0, bevelOffset: -(bev || 0), bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -(d - (bev || 0) * 2) / 2); return g;
    };
    // אותיות תלת-ממד מהגופן של האתר. h = גובה האות
    K.text = function (str, h, d) {
      var FT = window.GM3D && window.GM3D.FONT, parts = [], x = 0, k = h / 64; if (!FT) return null;
      String(str).split('').forEach(function (ch) {
        if (ch === ' ') { x += 26; return; } var f = FT[ch]; if (!f) return;
        f[1].forEach(function (piece) { var loops = piece[0].map(function (c) { var o = []; for (var i = 0; i < c.length; i += 2) o.push([(c[i] + x) * k, (64 - c[i + 1]) * k]); return o; }); parts.push(K.extrude(loops[0], d, Math.min(d * 0.18, h * 0.03), loops.slice(1))); });
        x += f[0] + 7;
      });
      var w = (x - 7) * k; parts.forEach(function (g) { g.translate(-w / 2, -h / 2, 0); }); return { parts: parts, w: w };
    };
    /* חלק אחד בדגם. o: rx ry rz סיבוב, s מתיחה, r חספוס, m מתכת, e זוהר (פי כמה), g צבע שני למטה (מעבר), mv מטריצה */
    K.P = function (g, col, x, y, z, o) {
      o = o || {}; g = g.clone(); if (o.s) g.scale(o.s[0], o.s[1], o.s[2]); if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry); g.translate(x || 0, y || 0, z || 0);
      if (o.s && o.s[0] * o.s[1] * o.s[2] < 0 && g.index) { var ix = g.index.array; for (var q = 0; q < ix.length; q += 3) { var t = ix[q]; ix[q] = ix[q + 1]; ix[q + 1] = t; } }
      var c = new T.Color(col), n = g.attributes.position.count, C = new Float32Array(n * 3), M = new Float32Array(n * 3), p = g.attributes.position, c2 = o.g ? new T.Color(o.g) : null, y0 = 1e9, y1 = -1e9, i;
      if (c2) for (i = 0; i < n; i++) { y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); }
      for (i = 0; i < n; i++) { var k = c2 ? 1 - (p.getY(i) - y0) / (y1 - y0 || 1) : 0; C[i * 3] = c2 ? mix(c.r, c2.r, k) : c.r; C[i * 3 + 1] = c2 ? mix(c.g, c2.g, k) : c.g; C[i * 3 + 2] = c2 ? mix(c.b, c2.b, k) : c.b; M[i * 3] = o.r === undefined ? 0.7 : o.r; M[i * 3 + 1] = o.m || 0; M[i * 3 + 2] = o.e || 0; }
      g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('aM', new T.BufferAttribute(M, 3)); return g;
    };
    // מחבר חלקים לדגם אחד (ציור אחד)
    K.merge = function (list, uv) {
      var nv = 0, ni = 0; list = list.filter(Boolean); list.forEach(function (g) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
      var P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), M = new Float32Array(nv * 3), U = uv ? new Float32Array(nv * 2) : null, I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), v = 0, k = 0;
      list.forEach(function (g) {
        var a = g.attributes, n = a.position.count, i; P.set(a.position.array.subarray(0, n * 3), v * 3); N.set(a.normal.array.subarray(0, n * 3), v * 3); if (a.color) C.set(a.color.array, v * 3); else C.fill(1, v * 3, (v + n) * 3); if (a.aM) M.set(a.aM.array, v * 3); else for (i = 0; i < n; i++) M[(v + i) * 3] = 0.7; if (U && a.uv) U.set(a.uv.array, v * 2);
        if (g.index) for (i = 0; i < g.index.count; i++) I[k++] = g.index.array[i] + v; else for (i = 0; i < n; i++) I[k++] = v + i; v += n; g.dispose();
      });
      var o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(P, 3)); o.setAttribute('normal', new T.BufferAttribute(N, 3)); o.setAttribute('color', new T.BufferAttribute(C, 3)); o.setAttribute('aM', new T.BufferAttribute(M, 3)); if (U) o.setAttribute('uv', new T.BufferAttribute(U, 2)); o.setIndex(new T.BufferAttribute(I, 1)); return o;
    };
    // הרבה עותקים: [x, y, z, סיבוב, גודל, גובה, הטיה]. cols = צבע לכל עותק (לא חובה)
    K.inst = function (g, mat, list, o) {
      o = o || {}; var m = new T.InstancedMesh(g, mat, Math.max(1, list.length)), d = new T.Object3D(), c = new T.Color(); m.count = list.length; d.rotation.order = 'YXZ';
      list.forEach(function (p, i) { d.position.set(p[0], p[1], p[2]); d.rotation.set(p[6] || 0, p[3] || 0, p[7] || 0); d.scale.set(p[4] || 1, p[5] || p[4] || 1, p[4] || 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (o.cols) m.setColorAt(i, c.set(o.cols[i % o.cols.length])); });
      m.castShadow = o.cast !== false; m.receiveShadow = o.recv !== false; m.frustumCulled = false; return m;
    };
    return K;
  };

  /* ═════════ חלקיקים ═════════
     הכרטיס מחשב את התנועה, כאן רק יורים אותם. kind: 0 זוהר רך · 1 עשן · 2 ניצוץ מתוח · 3 שבר · 4 טבעת · 5 קונפטי · 6 כוכב · 7 טבעת ששוכבת על הרצפה */
  G.particles = function (V, max, add) {
    var T = V.T, g = new T.InstancedBufferGeometry(), at = 0, dirty = [1e9, -1], arr = {}, wrap = false; max = Math.round(max * V.q.parts);
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = max;
    ['aP', 'aV', 'aC', 'aS', 'aK'].forEach(function (k) { arr[k] = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); arr[k].setUsage(T.DynamicDrawUsage); g.setAttribute(k, arr[k]); }); arr.aP.array.fill(-1e6);
    var mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: add ? T.AdditiveBlending : T.NormalBlending, side: T.DoubleSide, uniforms: { uT: G.time, lit: { value: new T.Color(1, 1, 1) }, amb: { value: new T.Color(0.5, 0.5, 0.55) }, tN: { value: V.grunge || null }, uSm: { value: new T.Vector3(0.8, 3, 0.5) } },      // uSm: ממתי עשן נמוג ליד המצלמה, וכמה גבוה מהרצפה
      vertexShader: 'attribute vec4 aP,aV,aC,aS,aK;varying vec2 q;varying vec4 c;varying vec4 k;varying float wy;uniform float uT;uniform vec3 uSm;void main(){float t=uT-aP.w,l=t/aV.w;wy=1.;q=position.xy;c=aC;k=vec4(aK.x,l,aK.y,aK.w);if(l<0.||l>1.||aV.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}' +
        'float dr=max(aS.w,.001),e=(1.-exp(-dr*t))/dr;vec3 p=aP.xyz+aV.xyz*e;p.y-=.5*aS.z*t*t*(dr>.5?e/max(t,1e-3):1.);vec3 vel=aV.xyz*exp(-dr*t)-vec3(0.,aS.z*t,0.);if(aK.z>-900.){p.y=max(p.y,aK.z);}' +
        'float s=mix(aS.x,aS.y,1.-pow(1.-l,2.));vec4 mv=viewMatrix*vec4(p,1.);if(aK.x>1.5&&aK.x<2.5){vec3 vv=(viewMatrix*vec4(vel,0.)).xyz;vec2 d=vv.xy;float L=length(d);d=L>1e-3?d/L:vec2(0.,1.);mv.xy+=d*q.y*s*(1.+min(L*aK.y,14.))+vec2(-d.y,d.x)*q.x*s;}' +
        'else if(aK.x>4.5&&aK.x<5.5){float a=aK.y+t*5.,b=aK.y*3.+t*7.;vec3 X=vec3(cos(a),0.,sin(a)),Y=vec3(-sin(a)*sin(b),cos(b),cos(a)*sin(b));mv=viewMatrix*vec4(p+(X*q.x+Y*q.y*.6)*s,1.);k.z=abs(cos(b))*.6+.4;}' +
        'else if(aK.x>6.5)mv=viewMatrix*vec4(p+vec3(q.x,0.,q.y)*s,1.);else{float a=aK.y+aK.w*t;mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a));vec2 od=r*q*s;mv.xy+=od;' +
        // עשן נמוג ליד הרצפה (לא נחתך בקו ישר) וליד המצלמה (לא מכסה את כל המסך)
        'if(aK.x>.5&&aK.x<1.5){wy=p.y+viewMatrix[1][0]*od.x+viewMatrix[1][1]*od.y-min(0.,aP.y-.28);c.a*=smoothstep(uSm.x,uSm.y,-mv.z);}}gl_Position=projectionMatrix*mv;if(aK.x>.2&&aK.x<.3){vec4 hq=projectionMatrix*vec4(mv.xy,mv.z+min(s,-mv.z*.5),1.);gl_Position.z=max(hq.z/hq.w,-.999)*gl_Position.w;}}',      // 0.25: זוהר גדול שלא נחתך בקו ישר ברצפה
      fragmentShader: 'varying vec2 q;varying vec4 c;varying vec4 k;varying float wy;uniform vec3 lit,amb,uSm;uniform sampler2D tN;void main(){float r=length(q),a=0.;vec3 col=c.rgb;float l=k.y;' +
        'if(k.x<.5){a=pow(max(0.,1.-r),2.2)*(1.-l*l);}else if(k.x<1.5){vec3 n=texture2D(tN,q*.22+k.z*.37+vec2(l*.05)).rgb;float d=max(0.,1.-r);a=smoothstep(.0,.7,d*1.25-(n.g*.85+n.r*.3)*.75+.12)*smoothstep(0.,.08,l)*pow(1.-l,1.4)*smoothstep(-.02,uSm.z,wy);col*=amb+lit*(.55+.45*clamp(q.y*.6-q.x*.3+n.r,0.,1.));}' +
        'else if(k.x<2.5){float w=max(0.,1.-abs(q.x));a=w*w*smoothstep(1.,.1,abs(q.y))*(1.-l);}else if(k.x<3.5){if(max(abs(q.x)*(1.+.4*sin(k.z*9.)),abs(q.y))>.8)discard;a=1.-smoothstep(.8,1.,l);col*=amb+lit*(.6+.4*q.y);}' +
        'else if(k.x<4.5||k.x>6.5){a=smoothstep(1.,.9,r)*smoothstep(k.x>6.5?.76:.62,.9,r)*(1.-l);}else if(k.x<5.5){a=1.-smoothstep(.85,1.,l);col*=(amb+lit)*k.z;}else{float s=max(0.,1.-abs(q.x*q.y)*26.)*max(0.,1.-r);a=(pow(s,3.)+pow(max(0.,1.-r*2.),3.))*sin(3.14159*l);}' +
        'a*=c.a;if(a<.002)discard;gl_FragColor=vec4(col,a);}' });
    var m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = add ? 62 : 60;
    var tc = new T.Color(), cache = {};
    function col(c) { if (typeof c !== 'string') return c; if (!cache[c]) { tc.set(c); cache[c] = [tc.r, tc.g, tc.b]; } return cache[c]; }
    return {
      mesh: m, mat: mat,
      // o: x y z vx vy vz life c a glow s0 s1 g drag kind rot floor spin
      emit: function (o) {
        var i = at * 4, c = col(o.c || '#ffffff'), gl2 = o.glow || 1, A = arr; at = (at + 1) % max; if (!at) wrap = true;
        A.aP.array[i] = o.x; A.aP.array[i + 1] = o.y; A.aP.array[i + 2] = o.z; A.aP.array[i + 3] = G.time.value + (o.wait || 0);
        A.aV.array[i] = o.vx || 0; A.aV.array[i + 1] = o.vy || 0; A.aV.array[i + 2] = o.vz || 0; A.aV.array[i + 3] = o.life || 0.5;
        A.aC.array[i] = c[0] * gl2; A.aC.array[i + 1] = c[1] * gl2; A.aC.array[i + 2] = c[2] * gl2; A.aC.array[i + 3] = o.a === undefined ? 1 : o.a;
        A.aS.array[i] = o.s0 || 0.3; A.aS.array[i + 1] = o.s1 === undefined ? (o.s0 || 0.3) : o.s1; A.aS.array[i + 2] = o.g || 0; A.aS.array[i + 3] = o.drag || 0;
        A.aK.array[i] = o.kind || 0; A.aK.array[i + 1] = o.rot === undefined ? Math.random() * TAU : o.rot; A.aK.array[i + 2] = o.floor === undefined ? -1000 : o.floor; A.aK.array[i + 3] = o.spin || 0;
        dirty[0] = Math.min(dirty[0], i / 4); dirty[1] = Math.max(dirty[1], i / 4);
      },
      flush: function () {
        if (dirty[1] < 0) return; Object.keys(arr).forEach(function (k) { var a = arr[k]; a.clearUpdateRanges(); a.addUpdateRange(wrap ? 0 : dirty[0] * 4, wrap ? max * 4 : (dirty[1] - dirty[0] + 1) * 4); a.needsUpdate = true; }); dirty = [1e9, -1]; wrap = false;
      },
      n: max,
    };
  };

  /* ═════════ כיתובים מעל המשחק ═════════ הגופנים של האתר (עברית ב-Heebo, מספרים ואנגלית ב-Unbounded) ולוחות כהים עם פינות עגולות. d = צפיפות הפיקסלים */
  G.ui = {
    ink: '#f6f5ff', gold: '#ffd23f',
    font: function (s, px) { return /[\u0590-\u05ff]/.test(s) ? '900 ' + px.toFixed(1) + 'px Heebo, Arial' : '800 ' + (px * 0.82).toFixed(1) + 'px Unbounded, Heebo, Arial'; },      // Unbounded רחב, אז קצת קטן יותר
    gm: function (g, s, x, y, px, col, al) { g.font = G.ui.font(String(s), px); g.textAlign = al || 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y); },
    sm: function (g, s, x, y, px, col, al, w) { g.font = (w || 700) + ' ' + px.toFixed(1) + 'px Heebo, Arial'; g.textAlign = al || 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y); },
    cut: function (g, x, y, w, h, q) { g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(q * 1.25, w / 2, h / 2))); },
    plate: function (g, x, y, w, h, q, d, edge) { G.ui.cut(g, x, y, w, h, q); g.fillStyle = 'rgba(10,9,16,0.7)'; g.fill(); g.lineWidth = 1.5 * d; g.strokeStyle = edge || 'rgba(255,255,255,0.13)'; g.stroke(); },
    banner: function (g, s, x, y, px, col, d, k) { k = k === undefined ? 1 : k; g.save(); g.globalAlpha *= clamp(k * 1.6, 0, 1); g.translate(x, y); g.font = G.ui.font(String(s), px); var w = (g.measureText(s).width + px * 1.5) * smooth(0, 1, k); g.beginPath(); g.roundRect(-w / 2, -px * 0.82, w, px * 1.64, Math.min(w / 2, px * 0.82)); g.fillStyle = 'rgba(10,9,16,0.8)'; g.fill(); g.lineWidth = 2.5 * d; g.strokeStyle = col; g.stroke(); var z = 1 + 0.35 * Math.pow(1 - k, 2); g.scale(z, z); G.ui.gm(g, s, 0, px * 0.05, px, col); g.restore(); },
    // שם מעל שחקן, עם חץ קטן למטה
    tag: function (g, s, x, y, px, col, d) { g.font = '700 ' + px + 'px Heebo, Arial'; var w = g.measureText(s).width + px * 1.5, b = y + px * 0.84; g.fillStyle = 'rgba(10,9,16,0.74)'; G.ui.cut(g, x - w / 2, y - px * 0.88, w, px * 1.72, px); g.fill(); g.fillStyle = col; g.beginPath(); g.roundRect(x - w * 0.3, b - 1.5 * d, w * 0.6, 3 * d, 1.5 * d); g.fill(); g.beginPath(); g.moveTo(x - 6 * d, b + 1 * d); g.lineTo(x + 6 * d, b + 1 * d); g.lineTo(x, b + 8 * d); g.fill(); G.ui.sm(g, s, x, y, px, '#fff'); },
  };

  /* ═════════ טעינה בחלקים ═════════ בונים עולם בלי לתקוע את הגלגל שמסתובב: כל שלב בתור, עם הפסקה לציור ביניהם */
  /* מפת ההשתקפויות של עולם. הספרייה מכינה את התוכניות שלה באמצע העבודה ועוצרת את הדף לחצי שנייה, אז מבקשים אותן קודם ברקע (pm.gm = מתי מוכן) */
  G.pmrem = function (V, tg, cube) {
    var pm = new V.T.PMREMGenerator(V.R), R = V.R; if (cube) pm.compileCubemapShader(); else pm.compileEquirectangularShader(); try { pm._applyPMREM({ texture: { mipmaps: [] } }); } catch (e) {}
    pm.gm = Promise.resolve(); if (pm._boxMesh && pm._cubeCamera && pm._ggxMaterial) { R.setRenderTarget(tg); try { pm.gm = Promise.all([pm._ggxMaterial, pm._integrationMaterial].map(function (m) { pm._boxMesh.material = m; return R.compileAsync(pm._boxMesh, pm._cubeCamera.children[0]); })); } catch (e) {} finally { R.setRenderTarget(null); } }
    return pm;
  };
  /* מעירים את כרטיס המסך בזמן ההמתנה לקרב: התוכניות של ההשתקפויות נבנות פעם אחת בקנבס קטן ונסתר, והדפדפן שומר אותן. כך העולם של המשחק עולה בלי תקיעה באמצע הגלגל */
  var woke = false;
  G.wake = function () {
    if (woke) return; woke = true;
    X3.load().then(function (T) {
      var cv = document.createElement('canvas'); cv.width = cv.height = 16; var R = new T.WebGLRenderer({ canvas: cv, antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance' }); R.toneMapping = T.NoToneMapping; R.autoClear = false;
      var eq = new T.WebGLRenderTarget(768, 384, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, generateMipmaps: false }), pm = G.pmrem({ T: T, R: R }, eq);
      return pm.gm.then(function () { var env = pm.fromEquirectangular(eq.texture); setTimeout(function () { env.dispose(); pm.dispose(); eq.dispose(); R.dispose(); R.forceContextLoss(); }, 600); });
    }).catch(function () {});
  };
  G.steps = function (list, done, fail) {
    var i = 0, ch = new MessageChannel(), stop = false, log = null, t00 = performance.now(); try { if (localStorage.getItem('dbg3d')) log = window.__steps = []; } catch (e) {}
    ch.port1.onmessage = function () {
      if (stop) return; var t = performance.now();
      try { while (i < list.length && performance.now() - t < 5) { var f = list[i++], t1 = performance.now(); f(); if (log) log.push([Math.round(performance.now() - t1), i - 1, String(f).replace(/\s+/g, ' ').slice(12, 90)]); } } catch (e) { stop = true; ch.port1.close(); fail(e); return; }
      if (i < list.length) setTimeout(function () { ch.port2.postMessage(0); }, 6); else { if (log) log.total = Math.round(performance.now() - t00); ch.port1.close(); done(); }
    };
    ch.port2.postMessage(0); return { stop: function () { stop = true; } };
  };
  /* ═════════ המעטפת של כל משחק ═════════ */
  /* עוטף משחק תלת-ממד: טוען את הספרייה, בונה את העולם בחלקים, ואם משהו נכשל (גם באמצע) חוזר למשחק השטוח */
  G.game = function (name, make) {
    var Flat = D.games[name], H = D.h;
    D.games[name] = function (ctx) {
      var inner = null, gone = false, lastS = null, lastN = 0, flat = false, drop = null, again = false, box = ctx.canvas.closest ? ctx.canvas.closest('.dg') : null;
      if (box) box.classList.add('is-3d');      // המסך שמעל המשחק (ספירה, המתנה) נעשה שקוף יותר, כדי שיראו את הפתיחה
      function clean() { if (drop) try { drop(); } catch (e) {} drop = null; [].slice.call(ctx.canvas.parentNode.children).forEach(function (x) { if (x.classList.contains('dg-gl')) x.remove(); }); }      // רק של המשחק, לא של הגלגל
      function load() {
        D.three.load().then(function (T) {
          if (gone) return;
          try { drop = make(ctx, T, function (g) { if (gone) { g.destroy(); return; } drop = null; inner = g; if (lastS) inner.state(lastS, lastN); }, fall); } catch (e) { fall(e); }
        }, fall);
      }
      function fall(e) {
        if (window.console) console.warn(name + ': 3d off', e && e.stack || e); if (gone || flat) return; flat = true;
        if (box) box.classList.remove('is-3d'); clean(); inner = Flat(ctx); if (lastS) inner.state(lastS, lastN);
      }
      load();
      return {
        state: function (s, n) { lastS = s; lastN = n; if (inner) inner.state(s, n); },      // n = מתי השרת שלח (לפי השעון שלו)
        status: function () { return inner && inner.status ? inner.status() : ''; },
        frame: function (dt) {
          if (!inner) { var f = H.fitCanvas(ctx.canvas), g = ctx.canvas.getContext('2d'); g.clearRect(0, 0, f.w, f.h); g.font = '800 ' + 18 * f.dpr + 'px Heebo, Arial'; g.fillStyle = 'rgba(255,255,255,0.7)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('טוען…', f.w / 2, f.h / 2); return; }
          if (flat) { inner.frame(dt); return; }
          // הכרטיס נפל באמצע (קורה לפעמים בווינדוס): בונים את העולם מחדש פעם אחת, ורק אם זה חוזר עוברים למשחק השטוח
          if (inner.lost && inner.lost()) { drop = inner.destroy; inner = null; if (again) fall(new Error('context lost')); else { again = true; clean(); setTimeout(function () { if (!gone) load(); }, 300); } return; }
          try { inner.frame(dt); } catch (e) { drop = inner.destroy; inner = null; fall(e); }
        },
        idle: function () { if (inner && !flat && inner.idle) inner.idle(); },      // רגע שקט (הגלגל עוד על המסך): ציור נסתר אחד, בגודל הנכון
        destroy: function () { gone = true; if (inner) inner.destroy(); else if (drop) drop(); },
      };
    };
  };
  G.kick = X3;
})();
