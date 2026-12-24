/* ============================================================
   1v1: הכלים המשותפים של ההוקי, הפונג, האופנועים, הבלוקים וארבע בשורה (מעל duel-gfx.js).
   מצלמה עם פתיחה וניצחון, חדר אורות להשתקפויות, מראה לרצפה, אור צבוע על הרצפה, קונפטי וזיקוקים.
   החוקים והשליטה לא כאן.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.gfx || !D.gfx.game) return;
  var G = D.gfx, H = D.h, TAU = Math.PI * 2, PI = Math.PI, clamp = G.clamp, mix = G.mix, sin = Math.sin, cos = Math.cos, exp = Math.exp, hypot = Math.hypot;
  function R(a, b) { return a + Math.random() * (b - a); }
  function ease(t) { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }
  function out(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  G.R = R; G.ease = ease; G.out = out;

  /* חדר של לוחות אור: ממנו מגיעות ההשתקפויות על כל מה שמבריק.
     s = { top, mid, bot: צבעי הרקע, panels: [[כיוון x, y, z], חצי רוחב, חצי גובה, רכות, צבע, עוצמה, סיבוב] } */
  G.studio = function (V, s) {
    var T = V.T, n = s.panels.length, F = V.F, col = function (c) { return new T.Color(c); };
    var eq = new T.WebGLRenderTarget(768, 384, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, generateMipmaps: false });
    var m = F.mat('uniform vec3 cT,cM,cB;uniform vec4 pd[' + n + '],ps[' + n + '];uniform vec3 pc[' + n + '];void main(){float az=(v.x-.5)*6.2831853,el=(v.y-.5)*3.14159265;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));' +
      'vec3 c=d.y>0.?mix(cM,cT,smoothstep(0.,.8,d.y)):mix(cM,cB,smoothstep(0.,.5,-d.y));for(int i=0;i<' + n + ';i++){vec3 z=normalize(pd[i].xyz);float k=dot(d,z);if(k<=.02)continue;vec3 X=normalize(abs(z.y)>.95?cross(vec3(0.,0.,1.),z):cross(vec3(0.,1.,0.),z)),Y=cross(z,X);' +
      'vec2 q=vec2(dot(d,X),dot(d,Y))/k;float a=ps[i].w;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;vec2 e=abs(q)-ps[i].xy;c+=pc[i]*pd[i].w*smoothstep(ps[i].z,0.,max(e.x,e.y));}o=vec4(c,1.);}',
      { cT: { value: col(s.top) }, cM: { value: col(s.mid) }, cB: { value: col(s.bot) }, pd: { value: s.panels.map(function (p) { return new T.Vector4(p[0][0], p[0][1], p[0][2], p[5]); }) },
        ps: { value: s.panels.map(function (p) { return new T.Vector4(p[1], p[2], p[3], p[6] || 0); }) }, pc: { value: s.panels.map(function (p) { return col(p[4]); }) } });
    var pm = G.pmrem(V, eq), o = { env: null }, env = null, off = false;
    o.ready = V.job(m, eq, function () { return pm.gm.then(function () { if (off) return; F.run(m, eq); m.dispose(); env = pm.fromEquirectangular(eq.texture); pm.dispose(); V.R.setRenderTarget(null); o.env = env.texture; }); });
    o.free = function () { off = true; if (env) env.dispose(); eq.dispose(); }; return o;
  };

  /* חדר שלם שמצולם פעם אחת ומיטשטש כמו רקע בצילום: נראה אמיתי, ולא עולה כלום בזמן המשחק. ממנו גם ההשתקפויות על כל מה שמבריק.
     q = { make(סצנה): בונה אותו, eye: מאיפה מצלמים, box: [x0, y0, z0, x1, y1, z1] הקירות (כדי שיזוז נכון כשהמצלמה זזה), blur: רדיוס במעלות } */
  G.room = function (V, q) {
    var T = V.T, F = V.F, R0 = V.R, hi = V.lvl > 2, n = hi ? 1024 : V.lvl > 1 ? 768 : 512, ew = hi ? 3072 : V.lvl > 1 ? 2048 : 1280, sc = new T.Scene(), env = null, b = q.box;
    var cube = new T.WebGLCubeRenderTarget(n, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }), cc = new T.CubeCamera(0.1, 400, cube), vc = new T.PerspectiveCamera(90, 1, 0.1, 400); cc.position.set(q.eye[0], q.eye[1], q.eye[2]); sc.add(cc); q.make(sc);
    var eq = new T.WebGLRenderTarget(ew, ew / 2, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, generateMipmaps: false }), tr = (q.blur || 1.2) * PI / 180, N = hi ? 110 : 64;
    var m = F.mat('precision highp samplerCube;uniform samplerCube t;uniform vec2 rd;void main(){float az=(v.x-.5)*6.2831853,el=(v.y-.5)*3.14159265;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el)),X=normalize(abs(d.y)>.95?cross(vec3(0.,0.,1.),d):cross(vec3(0.,1.,0.),d)),Y=cross(d,X),s=vec3(0.);float w=0.;' +
      'for(int i=0;i<' + N + ';i++){float f=sqrt((float(i)+.5)/' + N + '.),a=float(i)*2.39996323,e=.86+.3*smoothstep(.72,1.,f);s+=min(textureLod(t,d+(X*cos(a)+Y*sin(a))*f*rd.x,rd.y).rgb,vec3(600.))*e;w+=e;}o=vec4(s/w,1.);}', { t: { value: null }, rd: { value: new T.Vector2(Math.tan(tr), Math.max(0, Math.log2(tr / (PI / 2 / n) * 1.77 / Math.sqrt(N)) + 0.35)) } });
    var pm = G.pmrem(V, eq, true), gone = false, o = { env: null };
    R0.setRenderTarget(cube); var p; try { p = R0.compileAsync(sc, vc); } finally { R0.setRenderTarget(null); }
    o.ready = V.wait(Promise.all([p, F.prep(m, eq), pm.gm]).then(function () { if (gone) return; cc.update(R0, sc); R0.setRenderTarget(null); m.uniforms.t.value = cube.texture; return V.paint(m, eq); }).then(function () {
      if (gone) return; m.dispose(); env = pm.fromCubemap(cube.texture); pm.dispose(); R0.setRenderTarget(null); o.env = env.texture; cube.dispose();
      sc.traverse(function (x) { if (x.geometry) x.geometry.dispose(); if (x.material) { if (x.material.map) x.material.map.dispose(); x.material.dispose(); } }); sc = null;
    }));
    o.mesh = new T.Mesh(new T.BoxGeometry(2, 2, 2), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false, uniforms: { t: { value: eq.texture }, E: { value: new T.Vector3(q.eye[0], q.eye[1], q.eye[2]) }, a: { value: new T.Vector3(b[0], b[1], b[2]) }, b: { value: new T.Vector3(b[3], b[4], b[5]) }, k: { value: q.k || 1 } },
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position*60.,1.);}',
      fragmentShader: 'varying vec3 d;uniform sampler2D t;uniform vec3 E,a,b;uniform float k;void main(){vec3 r=normalize(d),m=max((a-cameraPosition)/r,(b-cameraPosition)/r);vec3 q=normalize(cameraPosition+r*min(min(m.x,m.y),m.z)-E);gl_FragColor=vec4(textureLod(t,vec2(atan(q.z,q.x)*.15915494+.5,asin(clamp(q.y,-1.,1.))*.31830989+.5),0.).rgb*k,1.);}' })); o.mesh.frustumCulled = false; o.mesh.renderOrder = -100;
    o.free = function () { gone = true; if (env) env.dispose(); eq.dispose(); cube.dispose(); }; return o;
  };

  /* מראה שטוחה בגובה y: מציירים את מה שסומן (שכבה 1) ממצלמה הפוכה. החומר שולף ממנה עם rfl(הזזה, טשטוש) */
  G.mirror = function (V, scene, y) {
    var T = V.T, vc = new T.PerspectiveCamera(), rt = null, fw = new T.Vector3(), up = new T.Vector3(), bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    var M = { U: { tRf: { value: null }, uRM: { value: new T.Matrix4() }, uRk: { value: 0 } } }; vc.__sh = true; vc.layers.set(1);
    M.GL = 'uniform sampler2D tRf;uniform mat4 uRM;uniform float uRk;vec4 rfl4(vec2 d,float l){if(uRk<.5)return vec4(0.);vec4 p=uRM*vec4(vWP,1.);vec4 c=textureLod(tRf,p.xy/p.w+d,l);return vec4(min(c.rgb,vec3(14.)),c.a);}vec3 rfl(vec2 d,float l){return rfl4(d,l).rgb;}';
    M.draw = function (cam, k) {
      if (!V.q.refl) { M.U.uRk.value = 0; return; }
      k = Math.max(V.q.refl, k || 0); var w = Math.max(64, Math.round(V.pw() * k)), h = Math.max(64, Math.round(V.ph() * k));
      if (!rt || rt.width !== w || rt.height !== h) { if (rt) rt.dispose(); rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); }
      vc.fov = cam.fov * 1.05; vc.aspect = cam.aspect; vc.near = cam.near; vc.far = cam.far; vc.position.set(cam.position.x, 2 * y - cam.position.y, cam.position.z);
      cam.getWorldDirection(fw); fw.y = -fw.y; up.set(0, 1, 0).applyQuaternion(cam.quaternion); up.y = -up.y; vc.up.copy(up).multiplyScalar(-1); vc.lookAt(fw.add(vc.position)); vc.updateProjectionMatrix(); vc.updateMatrixWorld();
      var a = V.R.shadowMap.needsUpdate, bg = scene.background; V.R.shadowMap.needsUpdate = false; M.U.uRk.value = 0; scene.background = null; V.R.setClearColor(0, 0); V.R.setRenderTarget(rt); V.R.clear(true, true, false); V.R.render(scene, vc); V.R.setClearColor(0, 1); scene.background = bg; V.R.shadowMap.needsUpdate = a;
      M.U.tRf.value = rt.texture; M.U.uRk.value = 1; M.U.uRM.value.copy(bias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    };
    M.free = function () { if (rt) rt.dispose(); }; return M;
  };

  /* הזירה: כל מה שחוזר בכל אחד מהמשחקים.
     o = { fov, near, far, ao, aoFar, look, fit(w, h): המבט הרגיל, idle(t): המבט לפני המשחק, win(k, t): המבט בסוף, parts: [זוהרים, רגילים] }
     מבט = [x, y, z של הנקודה שמסתכלים עליה, סיבוב, גובה (זווית), מרחק, זווית עדשה] */
  G.arena = function (ctx, T, o) {
    var cv = ctx.canvas, V = G.view(T, cv, { ao: o.ao, aoFar: o.aoFar, look: o.look, dof: o.dof, steady: o.steady, spin: o.spin }), scene = new T.Scene(), over = o.dof || o.spin ? new T.Scene() : scene, cam = new T.PerspectiveCamera(o.fov || 40, 1, o.near || 0.1, o.far || 600), K = G.kit(T), c = H.colors(), dead = false, build = null, t0 = performance.now(), free = [];
    var A = { ctx: ctx, T: T, V: V, K: K, scene: scene, over: over, cam: cam, cv: cv, c: c, cols: [c.host, c.guest], col: [new T.Color(c.host), new T.Color(c.guest)], spec: ctx.role === 'spec', me: ctx.role === 'guest' ? 1 : 0, sgn: ctx.role === 'guest' ? -1 : 1, steps: [], lo: V.lvl < 2, mid: V.lvl < 3, t: 0 };
    V.R.shadowMap.autoUpdate = false;
    A.free = function (f) { free.push(f); }; A.dim = [];          // dim: חומרים שמקבלים השתקפות חדר בעוצמה משלהם
    A.add = function (g, mat, q) { q = q || {}; var m = g.isObject3D ? g : new T.Mesh(g, mat); m.castShadow = q.cast !== false; m.receiveShadow = q.recv !== false; if (q.order) m.renderOrder = q.order; if (q.refl) m.traverse(function (x) { x.layers.enable(1); }); if (q.wide) m.frustumCulled = false; (q.to || scene).add(m); return m; };
    A.drop = function () { if (dead) return; dead = true; if (build) build.stop(); free.forEach(function (f) { try { f(); } catch (e) {} }); V.destroy(over === scene ? scene : [scene, over]); };
    /* בונים בחלקים, מכינים את הכרטיס, ורק אז מתחילים */
    A.run = function (start, ready, fail) {
      A.parts(); V.size();
      build = G.steps(A.steps, function () {
        V.ready().then(function () { if (dead) return; if (A.studio) scene.environment = A.studio.env; if (A.sky) scene.environment = A.sky.env; A.dim.forEach(function (q) { q[0].envMap = scene.environment; q[0].envMapIntensity = q[1]; }); return prep(); })
          .then(function () { if (dead) return; if (V.vEnv) V.vEnv(); var g; try { g = start(); g = shell(g); } catch (e) { fail(e); return; } return prep().then(function () { return dead ? null : V.touch(scene, cam); }).then(function () { return dead || over === scene ? null : V.touch(over, cam); }).then(function () { return dead || !A.LS ? null : V.touch(A.LS, A.LC); }).then(A.words).then(function () { if (!dead) ready(g); }); }).catch(fail);
      }, fail);
      return A.drop;
    };
    // האורות נמצאים גם בציור המראה, אחרת לכל חומר יש שתי גרסאות והכרטיס מחליף ביניהן בכל תמונה
    function prep() { if (A.mirror) scene.traverse(function (x) { if (x.isLight) x.layers.enable(1); }); return V.compile(scene, cam).then(function () { return dead || over === scene ? null : V.compile(over, cam); }).then(function () { return dead || !A.LS ? null : V.compile(A.LS, A.LC); }); }
    function shell(g) {
      var d = g.destroy, fr = g.frame; g.destroy = function () { if (d) d(); A.drop(); }; g.lost = function () { return V.R.getContext().isContextLost(); };
      g.frame = function (dt) { dt = Math.min(0.05, dt || 0.016); var t = performance.now(); A.t = t; G.time.value = (t - t0) / 1000 + 5; V.size(); fr(dt, t); drawn = true; };
      var drawn = false; g.idle = function () { if (V.size() || !drawn) g.frame(0.001); };
      if (localStorage.getItem('dbg3d')) { window.__dbg3d = { T: T, scene: scene, cam: cam, V: V, A: A, C: g.C }; window.__info = function () { return { tri: V.R.info.render.triangles, calls: V.R.info.render.calls, gpu: +V.gpu.toFixed(2), lvl: V.lvl, res: V.res, fps: V.fps }; }; window.__up = true; }
      return g;
    }

    /* ── המצלמה ── */
    var shK = 0, cur = null, from = null, fromT = 0, wasPh = '', key = '', home = null, sh = 0, kv = [0, 0, 0], kp = [0, 0, 0], pickCam = new T.PerspectiveCamera(), rt = new T.Vector3(), upv = new T.Vector3(); A.off = [0, 0, 0, 0, 0, 0, 0]; pickCam.__sh = true;
    function place(cm, p) { var q = cos(p[4]); cm.position.set(p[0] + sin(p[3]) * q * p[5], p[1] + sin(p[4]) * p[5], p[2] + cos(p[3]) * q * p[5]); cm.up.set(0, 1, 0); cm.lookAt(p[0], p[1], p[2]); if (cm.fov !== p[6]) cm.fov = p[6]; cm.updateProjectionMatrix(); cm.updateMatrixWorld(); }
    A.blend = function (a, b, k) { var r = []; for (var i = 0; i < 7; i++) r.push(i === 3 ? a[3] + Math.atan2(sin(b[3] - a[3]), cos(b[3] - a[3])) * k : mix(a[i], b[i], k)); return r; };
    // המבט של לוח שטוח: כל הלוח בתמונה, מאותה זווית ובאותו גודל כמו תמיד
    A.board = function (cx, cz, w, h, tilt, pad) { var p = new T.Vector3(); cam.fov = o.fov; cam.updateProjectionMatrix(); D.three.fitBoard(T, cam, cx, cz, w, h, A.sgn, tilt, pad, p); var tz = cz + A.sgn * h * 0.03; return [cx, 0, tz, A.sgn > 0 ? 0 : PI, tilt, hypot(p.x - cx, p.y, p.z - tz), o.fov]; };
    A.bump = function (k) { sh = Math.max(sh, k); };
    A.kick = function (x, y, z) { kv[0] += x; kv[1] += y; kv[2] += z; };
    A.home = function () { return home || o.fit(V.w() || 1600, V.h() || 900); };      // נפתח כשהקרב כבר נגמר: עוד אין מצלמה
    A.look = function (dt, t) {
      var w = V.w(), h = V.h(), k2 = w + 'x' + h, ph = ctx.phase(), p; if (k2 !== key) { key = k2; cam.aspect = w / h; home = o.fit(w, h); place(pickCam, home); pickCam.aspect = w / h; pickCam.updateProjectionMatrix(); } else if (o.live) { home = o.fit(w, h); }
      if (ph !== wasPh) { from = cur ? cur.slice() : null; fromT = t; wasPh = ph; A.phaseAt = t; }
      if (ph === 'wait' || ph === 'ask') p = o.idle ? o.idle(t / 1000) : home;
      else if (ph === 'count') p = from ? A.blend(from, home, ease((3000 - ctx.left()) / 2650)) : home;
      else if (ph === 'over') { var W = o.win ? o.win((t - fromT) / 1000, t / 1000) : home; p = from && !o.cut ? A.blend(from, W, ease((t - fromT) / 1500)) : W; }
      else p = from && t - fromT < 500 ? A.blend(from, home, ease((t - fromT) / 500)) : home;
      cur = p; var q = p.slice(); for (var i = 0; i < 7; i++) q[i] += A.off[i]; place(cam, q);
      // פס פנוי למטה (כפתורים בטלפון): כל התמונה עולה בחצי ממנו, רק בזמן המשחק
      if (o.shift) { var sf = o.shift(w, h), on = ph === 'count' ? ease((3000 - ctx.left()) / 2650) : ph === 'play' ? 1 : 0; shK = ph === 'over' ? shK * exp(-6 * dt) : on; pickCam.setViewOffset(w, h, 0, sf, w, h); cam.setViewOffset(w, h, 0, sf * shK, w, h); cam.updateMatrixWorld(); }
      // רעידה ודחיפה: רק בציור. העכבר נמדד תמיד מהמבט היציב
      sh *= exp(-7.5 * dt); for (i = 0; i < 3; i++) { kv[i] += (-240 * kp[i] - 17 * kv[i]) * dt; kp[i] += kv[i] * dt; }
      if (sh > 0.002) { var s = t / 1000; rt.setFromMatrixColumn(cam.matrixWorld, 0); upv.setFromMatrixColumn(cam.matrixWorld, 1); cam.position.addScaledVector(rt, sh * (sin(s * 71) + sin(s * 113 + 1)) * 0.5).addScaledVector(upv, sh * (sin(s * 83 + 2) + sin(s * 127)) * 0.5); }
      cam.position.x += kp[0]; cam.position.y += kp[1]; cam.position.z += kp[2]; cam.updateMatrixWorld();
    };
    var ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3(), ndc = new T.Vector2(), pj = new T.Vector3();
    A.pick = function (e, y) { var r = V.el.getBoundingClientRect(); if (!r.width || !home) return null; ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, pickCam); plane.constant = -(y || 0); return ray.ray.intersectPlane(plane, hit) ? [hit.x, hit.z] : null; };
    A.pickZ = function (e, z) { var r = V.el.getBoundingClientRect(); if (!r.width || !home) return null; ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, pickCam); plane.normal.set(0, 0, 1); plane.constant = -z; var ok = ray.ray.intersectPlane(plane, hit); plane.normal.set(0, 1, 0); return ok ? [hit.x, hit.y] : null; };      // לוח עומד
    A.px0 = function (x, y, z, f) { pj.set(x, y, z).project(pickCam); return [(pj.x * 0.5 + 0.5) * f.w, (0.5 - pj.y * 0.5) * f.h]; };      // מהמבט היציב (בלי רעידות)
    A.px = function (x, y, z, f) { pj.set(x, y, z).project(cam); return [(pj.x * 0.5 + 0.5) * f.w, (0.5 - pj.y * 0.5) * f.h, pj.z]; };

    /* ── ספרות GM לשימוש בתוך חומרים (התוצאה על הרצפה): dg(מקום, ספרה, גובה), וריצוף משושים hexc(מקום) = מרחק מהשפה, מרכז התא ── */
    A.digits = function () { var g = H2(768, 128); g.fillStyle = '#000'; g.fillRect(0, 0, 768, 128); g.fillStyle = '#fff'; g.font = '900 112px GM, Arial Black'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (var i = 0; i < 6; i++) g.fillText(String(i), i * 128 + 64, 68); return A.tex(g, { data: true }); };
    A.DG = 'uniform sampler2D tDg;float dg(vec2 p,float n,float s){p=p/s;if(abs(p.x)>.5||abs(p.y)>.5)return 0.;return texture2D(tDg,vec2((clamp(n,0.,5.)+.5+p.x)/6.,.5+p.y)).r;}';
    A.HEX = 'vec3 hexc(vec2 p){vec2 r=vec2(1.,1.7320508),h=r*.5,a=mod(p,r)-h,b=mod(p-h,r)-h,g=dot(a,a)<dot(b,b)?a:b,q=abs(g);return vec3(.5-max(dot(q,vec2(.5,.8660254)),q.x),p-g);}float h21a(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}';
    /* ── אלומת אור (קרן שקופה) ── */
    A.beam = function (r0, r1, h, cc) { var m = new T.Mesh(new T.CylinderGeometry(r0, r1, h, 40, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(cc || '#ffffff') }, k: { value: 0 } }, vertexShader: 'varying float y;varying vec3 n,w;void main(){y=uv.y;n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);w=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform vec3 c;uniform float k;varying float y;varying vec3 n,w;void main(){float f=abs(dot(normalize(n),normalize(w)));gl_FragColor=vec4(c*k*(.1+y*.5)*f*f,1.);}' })); m.renderOrder = 40; return m; };

    /* ── קריאה גדולה על המסך: אותיות עבות עם צד כהה, קופצות פנימה. k = 0 עד 1 (כל החיים שלה), sub = שורה קטנה מתחת ── */
    /* המילה מצוירת פעם אחת לתמונה מוכנה. אותיות ענק שמצוירות מחדש בכל תמונה תקעו את המסך ל-60 אלפיות, בדיוק ברגע הנקודה */
    var words = {}, said = null, saidK = '', saidN = 0;
    function word(s, cc, px) {
      var key = s + cc + Math.round(px), w0 = words[key]; if (w0) return w0;
      var b = new T.Color(cc), h = { h: 0, s: 0, l: 0 }; b.getHSL(h); var dk = '#' + new T.Color().setHSL(h.h, Math.min(1, h.s), h.l * 0.38).getHexString(), lt = '#' + b.clone().lerp(new T.Color('#ffffff'), 0.62).getHexString(), font = '900 ' + px.toFixed(1) + 'px Unbounded, Heebo, Arial', g = H2(8, 8), i, rtl = /[\u0590-\u05ff]/.test(s) ? 'rtl' : 'ltr'; g.direction = rtl; g.font = font; var w = Math.ceil(g.measureText(s).width + px * 0.8), hh = Math.ceil(px * 1.8);
      // ציור במעבד ולא בכרטיס: פעם אחת בלבד, וכך הגלגל והמשחק לא נעצרים
      g = document.createElement('canvas'); g.width = w; g.height = hh; g = g.getContext('2d', { willReadFrequently: true }); g.translate(w / 2, hh / 2); g.transform(1, 0, -0.12, 1, 0, 0); g.direction = rtl; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2;
      g.strokeStyle = '#0b0817'; g.lineWidth = px * 0.13; g.strokeText(s, px * 0.035, px * 0.055); g.fillStyle = dk; for (i = 6; i > 0; i--) g.fillText(s, i * px * 0.0085, i * px * 0.0135); g.strokeStyle = '#fff'; g.lineWidth = px * 0.045; g.strokeText(s, 0, 0); var gr = g.createLinearGradient(0, -px * 0.4, 0, px * 0.42); gr.addColorStop(0, lt); gr.addColorStop(0.55, cc); gr.addColorStop(1, cc); g.fillStyle = gr; g.fillText(s, 0, 0);
      var q = words[key] = { c: g.canvas, w: w, h: hh, px: Math.round(px) }; if (window.createImageBitmap) createImageBitmap(g.canvas).then(function (m) { if (dead) m.close(); else q.c = m; }, function () {}); return q;
    }
    free.push(function () { Object.keys(words).forEach(function (k) { if (words[k].c.close) words[k].c.close(); }); words = {}; });
    // A.say(מילים וצבעים, גודל): מה שעתיד להופיע במשחק, כדי שהכול יהיה מוכן לפני שמתחילים
    A.say = function (list, size) { said = { l: list, s: size || 0.2 }; };
    // מילה אחת בכל פעם: כמה מילים ביחד עצרו את התמונה לשישית שנייה
    function oneWord(px) { return said.l.some(function (q) { if (words[q[0] + q[1] + Math.round(px)]) return false; word(q[0], q[1], px); return true; }); }
    A.words = function () { return new Promise(function (ok) { (function go() { if (dead || !said) return ok(); var r = (cv.hidden && cv.parentNode ? cv.parentNode : cv).getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), px = Math.min(Math.round(r.width * d), Math.round(r.height * d)) * said.s; if (px > 8 && oneWord(px)) setTimeout(go, 45); else ok(); })(); }); };
    var wAt = 0;
    function rehearse() {
      if (!said || !cv.width) return; var k = cv.width + 'x' + cv.height, px = Math.min(cv.width, cv.height) * said.s; if (k !== saidK) { saidK = k; saidN = 14; Object.keys(words).forEach(function (n) { if (words[n].px !== Math.round(px)) { if (words[n].c.close) words[n].c.close(); delete words[n]; } }); } if (saidN <= 0) return; if (A.t - wAt < 45) return; if (oneWord(px)) { wAt = A.t; return; } saidN--;
      var g = cv.getContext('2d'); g.save(); g.globalAlpha = 0.004; said.l.forEach(function (q, i) { var w = word(q[0], q[1], px), z = 0.7 + (saidN % 3) * 0.2; g.save(); g.translate(cv.width / 2, cv.height / 2); g.rotate(-0.055); g.scale(z, z); g.drawImage(w.c, -w.w / 2, -w.h / 2); g.restore(); if (i < 2) G.ui.gm(g, '012345:', cv.width / 2, cv.height / 2, px * 0.42, q[1]); }); g.restore();
    }
    A.shout = function (g, f, s, cc, k, o2) {
      if (k <= 0 || k >= 1) return; o2 = o2 || {}; var d = f.dpr, px = Math.min(f.w, f.h) * (o2.size || 0.2), y = f.h * (o2.y || 0.44), z = k < 0.1 ? 2.1 - 1.2 * out(k / 0.1) : 0.9 + 0.1 * Math.min(1, (k - 0.1) / 0.06) + (k - 0.1) * 0.05, a = k > 0.8 ? (1 - k) / 0.2 : Math.min(1, k / 0.05), q = word(s, cc, px);
      g.save(); g.translate(f.w / 2, y); g.globalAlpha = a; var W2 = f.w * 1.1 * out(k / 0.16); g.save(); g.rotate(-0.055); g.fillStyle = cc; g.globalAlpha = a * 0.85; g.fillRect(-W2 / 2, px * 0.5, W2, px * 0.055); g.fillRect(-W2 / 2, -px * 0.62, W2, px * 0.03); g.fillStyle = 'rgba(8,6,18,.55)'; g.globalAlpha = a; g.fillRect(-W2 / 2, -px * 0.56, W2, px * 1.04); g.restore();
      g.rotate(-0.055); g.scale(z, z); g.drawImage(q.c, -q.w / 2, -q.h / 2); g.restore();
      if (o2.score && k > 0.1) { var p2 = px * 0.42, y2 = y + px * 0.86; g.save(); g.globalAlpha = a * G.smooth(0.1, 0.17, k); G.ui.cut(g, f.w / 2 - p2 * 2.1, y2, p2 * 4.2, p2 * 1.5, p2 * 0.3); g.fillStyle = 'rgba(8,6,18,.82)'; g.fill(); G.ui.gm(g, String(o2.score[0]), f.w / 2 - p2 * 1.1, y2 + p2 * 0.79, p2, A.cols[0]); G.ui.gm(g, ':', f.w / 2, y2 + p2 * 0.74, p2 * 0.9, '#fff'); G.ui.gm(g, String(o2.score[1]), f.w / 2 + p2 * 1.1, y2 + p2 * 0.79, p2, A.cols[1]);      /* אותו סדר כמו בפס שלמעלה */ g.restore(); }
      else if (o2.sub && k > 0.1) { g.save(); g.globalAlpha = a * G.smooth(0.1, 0.17, k); var p3 = px * 0.26; g.font = '700 ' + p3 + 'px Heebo, Arial'; var w3 = g.measureText(o2.sub).width + p3 * 1.8, y3 = y + px * 0.92; G.ui.cut(g, f.w / 2 - w3 / 2, y3, w3, p3 * 1.9, p3 * 0.45); g.fillStyle = 'rgba(8,6,18,.82)'; g.fill(); G.ui.sm(g, o2.sub, f.w / 2, y3 + p3, p3, '#fff'); g.restore(); }
    };

    /* ── התמונה ── */
    var fl = 0, flC = '#ffffff', chr = 0, blur = 0; A.flash = function (cc, k) { flC = cc; fl = Math.max(fl, k); }; A.jolt = function (k) { chr = Math.max(chr, k); }; A.speed = function (k) { blur = k; };
    A.draw = function (dt, x) {
      rehearse(); fl *= exp(-8 * dt); chr *= exp(-9 * dt); if (A.P1) { A.P1.flush(); A.P2.flush(); } V.begin(); V.R.shadowMap.needsUpdate = true; if (A.mirror) A.mirror.draw(cam);
      V.draw(scene, cam); if (over !== scene) { V.focus(cam, A.dof); if (A.spin) V.spin(cam, A.spin); V.draw(over, cam); } V.end([Object.assign({ cam: cam, blur: blur, chr: chr > 0.004 ? chr : 0, flash: fl > 0.004 ? fl : 0, flashC: flC }, x || {})]);
    };

    /* ── חלקיקים ── */
    A.parts = function () { var n = o.parts || [900, 500]; A.steps.push(function () { if (!V.grunge) G.propMat(V, {}); A.P1 = G.particles(V, n[0], true); A.P2 = G.particles(V, n[1], false); over.add(A.P1.mesh, A.P2.mesh); if (o.partsRefl) A.P1.mesh.layers.enable(1); }); };
    // ניצוצות מנקודה. o2: n, v, up, c (צבע או רשימה), s, life, g, dir [x, z] (לאן), wide
    A.sparks = function (x, y, z, q) { for (var i = 0; i < Math.round(q.n * Math.min(1, V.q.parts + 0.2)); i++) { var a = q.dir ? Math.atan2(q.dir[1], q.dir[0]) + R(-1, 1) * (q.wide || 0.7) : R(0, TAU), v = q.v * R(0.3, 1), cc = Array.isArray(q.c) ? q.c[i % q.c.length] : q.c; A.P1.emit({ x: x, y: y, z: z, vx: cos(a) * v, vy: q.v * (q.up === undefined ? 0.5 : q.up) * R(0.1, 1), vz: sin(a) * v, life: (q.life || 0.45) * R(0.5, 1.2), c: cc, glow: q.glow || 4, kind: 2, s0: (q.s || 0.05), s1: 0.01, rot: q.len || 0.12, g: q.g === undefined ? 14 : q.g, drag: 1.6, floor: q.floor === undefined ? 0.03 : q.floor }); } };
    A.puff = function (x, y, z, cc, s0, s1, life, glow) { A.P1.emit({ x: x, y: y, z: z, life: life || 0.2, c: cc, glow: glow || 3, kind: 0.25, s0: s0, s1: s1 === undefined ? s0 * 0.4 : s1 }); };
    A.confetti = function (x, y, z, dx, dy, dz, n, q) { q = q || {}; var CF = q.c || [A.cols[0], A.cols[1], '#ffffff', '#ffd23f'], s = q.s || 1; A.puff(x, y, z, '#ffffff', 1.6 * s, 0.4 * s, 0.16, 3); for (var i = 0; i < n * Math.min(1, V.q.parts + 0.2); i++) { var v = R(0.35, 1) * (q.v || 14), w = q.w || 0.35; A.P2.emit({ x: x, y: y, z: z, vx: (dx + R(-w, w)) * v, vy: (dy + R(-w, w)) * v, vz: (dz + R(-w, w)) * v, life: R(2, 3.8), c: CF[i % CF.length], kind: 5, s0: R(0.09, 0.19) * s, g: q.g || 4.5, drag: 2.1, floor: q.floor === undefined ? 0.03 : q.floor }); } };
    A.firework = function (x, y, z, cc, k) { k = k || 1; var n = Math.round(54 * Math.min(1, V.q.parts + 0.2)); for (var i = 0; i < n; i++) { var u = R(-1, 1), q = R(0, TAU), s = Math.sqrt(1 - u * u), v = R(6, 9) * k; A.P1.emit({ x: x, y: y, z: z, vx: cos(q) * s * v, vy: u * v, vz: sin(q) * s * v, life: R(0.8, 1.5), c: i % 5 ? cc : '#ffffff', glow: 3.6, kind: 2, s0: 0.09 * k, s1: 0.03, rot: 0.1, g: 3.5 * k, drag: 1.7 }); } A.P1.emit({ x: x, y: y, z: z, life: 0.3, c: cc, glow: Math.min(2.6, 2.6 * k), kind: 0, s0: 3.8 * k * Math.min(1, k * 1.3), s1: 1.4 * k * Math.min(1, k * 1.3) }); };
    A.drizzle = function (dt, x, y, z, w, d, q) { q = q || {}; var CF = q.c || [A.cols[0], A.cols[1], '#ffffff', '#ffd23f'], n = Math.floor(dt * (q.n || 60) * V.q.parts + Math.random()); while (n-- > 0) A.P2.emit({ x: x + R(-w, w), y: y, z: z + R(-d, d), vx: R(-1, 1), vy: R(-2, 0), vz: R(-1, 1), life: R(2.6, 4), c: CF[Math.floor(R(0, CF.length))], kind: 5, s0: R(0.08, 0.17) * (q.s || 1), g: 3.4, drag: 1.4, floor: q.floor === undefined ? 0.03 : q.floor }); };

    /* ── אור צבוע על הרצפה והחפצים: כתמים שמצוירים פעם אחת לתמונה. list = [x, z, רדיוס, צבע, עוצמה] ── */
    A.lmU = { tLM: { value: null }, uLM: { value: new T.Vector4(0, 0, 1, 0) } };
    A.lmGL = 'uniform sampler2D tLM;uniform vec4 uLM;vec3 ltAt(vec3 w){vec3 c=texture2D(tLM,(w.xz-uLM.xy)*uLM.z).rgb;return c*c*uLM.w;}';
    A.lights = function (list, cx, cz, size, k, n) {
      n = n || 512; var g = H2(n, n), x0 = cx - size / 2, y0 = cz - size / 2; g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'lighter';
      list.forEach(function (q) { var x = (q[0] - x0) / size * n, y = (q[1] - y0) / size * n, r = q[2] / size * n, gr = g.createRadialGradient(x, y, 0, x, y, r), i; for (i = 0; i <= 8; i++) { var u = i / 8, cc = new T.Color(q[3]).convertLinearToSRGB(); gr.addColorStop(u, 'rgba(' + [cc.r, cc.g, cc.b].map(function (v) { return Math.round(clamp(v, 0, 1) * 255); }).join(',') + ',' + clamp(Math.pow(1 - u, 1.5) * q[4], 0, 1).toFixed(3) + ')'); } g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); });
      var t = new T.CanvasTexture(g.canvas); t.flipY = false; t.colorSpace = T.SRGBColorSpace; A.lmU.tLM.value = t; A.lmU.uLM.value.set(x0, y0, 1 / size, k || 4); A.free(function () { t.dispose(); });
    };
    // תמונות שמצוירות פעם אחת בשביל מרקם: במעבד. בכרטיס כל אחת כזאת עצרה את כל הדף (עד 280 אלפיות)
    function H2(w, h) { var c2 = document.createElement('canvas'); c2.width = w; c2.height = h; return c2.getContext('2d', { willReadFrequently: true }); }
    A.canvas = H2;
    A.tex = function (g, q) { q = q || {}; var t = new T.CanvasTexture(g.canvas); if (!q.data) t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(q.an || 16, V.R.capabilities.getMaxAnisotropy()); if (q.rep) t.wrapS = t.wrapT = T.RepeatWrapping; if (q.noFlip) t.flipY = false; A.free(function () { t.dispose(); }); return t; };

    /* ── גלי אור: כל מכה שולחת טבעת צבע על הרצפה, ומה שבדרך נדלק. add(x, z, צבע, עוצמה, מהירות) ── */
    A.waves = function (n, life) {
      n = n || 6; life = life || 1.5; var at = 0, W = { U: { uW: { value: [] }, uWc: { value: [] } } }, i; for (i = 0; i < n; i++) { W.U.uW.value.push(new T.Vector4(0, 0, -99, 0)); W.U.uWc.value.push(new T.Vector4(0, 0, 0, 1)); }
      W.GL = 'uniform vec4 uW[' + n + '],uWc[' + n + '];vec4 waveAt(vec2 p){vec4 o=vec4(0.);for(int i=0;i<' + n + ';i++){float t=uT-uW[i].z;if(t<0.||t>' + life.toFixed(2) + ')continue;float d=distance(p,uW[i].xy),r=uWc[i].w*t*(1.-t*.2),w=.28+t*1.5,q=(d-r)/w;' +
        'float k=(exp(-q*q)+smoothstep(r,0.,d)*.16)*pow(1.-t/' + life.toFixed(2) + ',1.7)+exp(-d*1.3)*exp(-t*9.);k*=uW[i].w;o+=vec4(uWc[i].rgb*k,k);}return o;}';
      W.add = function (x, z, cc, k, v) { var c2 = new T.Color(cc); W.U.uW.value[at].set(x, z, G.time.value, k); W.U.uWc.value[at].set(c2.r, c2.g, c2.b, v || 12); at = (at + 1) % n; }; return W;
    };
    /* ── פסי אור (LED): צבע מהדגם, עוצמה ב-aM.z, נדלקים כשגל עובר, ואפשר לצבוע את כולם יחד (A.led.value = צבע וכמה) ── */
    A.led = { value: new T.Vector4(1, 1, 1, 0) };
    A.ledMat = function (W, q) {
      q = q || {}; return G.patch(new T.MeshBasicMaterial(Object.assign({ vertexColors: true, toneMapped: false }, q.mat || {})), { key: 'led' + (q.key || ''), u: Object.assign({ uLd: A.led }, W ? W.U : {}, q.u || {}), vp: 'attribute vec3 aM;varying vec3 vM;' + (q.vp || ''), v: 'vM=aM;' + (q.v || ''), fp: 'varying vec3 vM;uniform vec4 uLd;' + (W ? W.GL : '') + (q.fp || ''),
        map: 'float lk=vM.z;vec3 lc=mix(diffuseColor.rgb,uLd.rgb,uLd.a);' + (q.chase || '') + 'diffuseColor.rgb=lc*lk' + (W ? '+waveAt(vWP.xz).rgb*vM.z*' + (q.wave || 2.2).toFixed(2) : '') + ';' + (q.map || '') });
    };
    /* ── שובל רציף אחרי משהו שזז ── */
    A.ribbon = function (n, q) {
      q = q || {}; var pos = new Float32Array(n * 6), al = new Float32Array(n * 4), ix = [], i, pts = [], g = new T.BufferGeometry(), U = { uC: { value: new T.Color() }, uH: { value: new T.Color() }, uK: { value: 1 } }, lastT = 0;
      for (i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aA', new T.BufferAttribute(al, 2)); g.setIndex(ix);
      var m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false, blending: q.add ? T.AdditiveBlending : T.NormalBlending, uniforms: U, vertexShader: 'attribute vec2 aA;varying vec2 q;void main(){q=aA;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec2 q;uniform vec3 uC,uH;uniform float uK;void main(){float e=1.-q.y*q.y;float a=pow(q.x,1.45)*e*uK;if(a<.003)discard;gl_FragColor=vec4(mix(uC,uH,smoothstep(.6,1.,q.x)*e*.85),min(a,' + (q.add ? '3.' : '1.') + '));}' })); m.frustumCulled = false; m.renderOrder = q.order || 20; if (q.refl) m.layers.enable(1); scene.add(m);
      return { mesh: m, U: U, clear: function () { pts = []; },
        step: function (x, y, z, w, cc, head, k, life, wy) {
          var now = performance.now(), i; if (!pts.length || now - lastT > 9) { pts.unshift([x, y, z, now]); lastT = now; } else { pts[0][0] = x; pts[0][1] = y; pts[0][2] = z; } while (pts.length > n || (pts.length > 2 && now - pts[pts.length - 1][3] > life)) pts.pop(); U.uC.value.set(cc); U.uH.value.set(head); U.uK.value = k;
          for (i = 0; i < n; i++) { var L = pts.length, p = pts[Math.min(i, L - 1)], a = pts[Math.max(0, Math.min(i, L - 1) - 1)], b = pts[Math.min(i + 1, L - 1)], dx = a[0] - b[0], dz = a[2] - b[2], l = hypot(dx, dz) || 1, v = i < L ? Math.max(0, 1 - (now - p[3]) / life) : 0, h2 = w * (0.2 + 0.8 * v); if (wy) pos.set([p[0], p[1] - h2, p[2], p[0], p[1] + h2, p[2]], i * 6); else pos.set([p[0] - dz / l * h2, p[1], p[2] + dx / l * h2, p[0] + dz / l * h2, p[1], p[2] - dx / l * h2], i * 6); al.set([v, -1, v, 1], i * 4); }
          g.attributes.position.needsUpdate = g.attributes.aA.needsUpdate = true;
        } };
    };

    /* ── צורה שנמשכת לאורך קו: path = [[x, z, החוצה x, החוצה z, אורך]], prof = [[החוצה, גובה]], faces = לכל פאה { c, r, m, e } או null ── */
    A.sweep = function (path, prof, faces, q) {
      q = q || {}; var P = [], N = [], C = [], M = [], S = [], I = [], tc = new T.Color(), flip = q.flip;
      for (var f = 0; f < prof.length - 1; f++) {
        var F = faces[Math.min(f, faces.length - 1)]; if (!F) continue; var a = prof[f], b = prof[f + 1], dn = b[0] - a[0], dy = b[1] - a[1], l = hypot(dn, dy) || 1, no = -dy / l, ny = dn / l, fl2 = F.flip ? -1 : 1;
        for (var k = 0; k < path.length; k++) { var u = path[k], base = P.length / 3; tc.set(typeof F.c === 'function' ? F.c(u, k) : F.c); [a, b].forEach(function (z) { P.push(u[0] + u[2] * z[0], z[1], u[1] + u[3] * z[0]); N.push(u[2] * no * fl2, ny * fl2, u[3] * no * fl2); C.push(tc.r, tc.g, tc.b); M.push(F.r === undefined ? 0.6 : F.r, F.m || 0, typeof F.e === 'function' ? F.e(u, k) : F.e || 0); S.push(u[4] || 0, z === b ? 1 : 0); });
          if (k < path.length - 1) { if (flip) I.push(base, base + 1, base + 2, base + 1, base + 3, base + 2); else I.push(base, base + 2, base + 1, base + 1, base + 2, base + 3); } }
      }
      var g = K.geo(P, N, I, S); g.setAttribute('color', new T.BufferAttribute(new Float32Array(C), 3)); g.setAttribute('aM', new T.BufferAttribute(new Float32Array(M), 3)); return g;
    };
    // קו מנקודות [x, z]: מחשב את הכיוון החוצה (שמאלה מכיוון ההליכה, או ימינה עם rev) ואת האורך
    A.path = function (pts, closed, rev) {
      var n = pts.length, o2 = [], s = 0; for (var i = 0; i < n; i++) { var a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = hypot(dx, dz) || 1; if (i) s += hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); o2.push([pts[i][0], pts[i][1], (rev ? -dz : dz) / l, (rev ? dx : -dx) / l, s]); }
      if (closed) { s += hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]); var z = o2[0].slice(); z[4] = s; o2.push(z); } return o2;
    };
    // מלבן עם פינות עגולות, נגד כיוון השעון במבט מלמעלה
    A.rrect = function (w, h, r, n) { var p = [], x = w / 2 - r, z = h / 2 - r; n = n || 10; [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(function (q) { for (var i = 0; i <= n; i++) { var a = (q[2] + i / n) * PI / 2; p.push([q[0] * x + cos(a) * r, q[1] * z + sin(a) * r]); } }); return p; };
    /* סימן לכל שחקן: GM יש רק ל-GalGM, ורק על הדיסקיות של ארבע בשורה. כל אחד אחר מקבל צורה לפי השם שלו (תמיד אותה צורה), ושני שחקנים אף פעם לא מקבלים אותה צורה */
    var NM = ctx.names || {}, SYM = [
      function () { var p = []; for (var i = 0; i < 10; i++) { var a = i * PI / 5 + PI / 2, k = i % 2 ? 0.45 : 1; p.push([cos(a) * k, sin(a) * k]); } return p; },                                        // כוכב
      function () { return [[0.3, 1.05], [-0.64, -0.16], [-0.06, -0.16], [-0.3, -1.05], [0.64, 0.24], [0.06, 0.24]]; },                                                                              // ברק
      function () { return [[-0.84, -0.66], [0.84, -0.66], [1, 0.5], [0.46, 0.02], [0, 0.82], [-0.46, 0.02], [-1, 0.5]]; },                                                                          // כתר
      function () { var p = []; for (var i = 0; i < 40; i++) { var a = i / 40 * TAU, s = sin(a); p.push([s * s * s * 0.98, (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) / 16.5 + 0.1]); } return p; },  // לב
      function () { var p = [], i, a; for (i = 0; i <= 26; i++) { a = (56 + 248 * i / 26) * PI / 180; p.push([cos(a), sin(a)]); } for (i = 1; i < 20; i++) { a = (276 - 192 * i / 20) * PI / 180; p.push([0.47 + cos(a) * 0.834, sin(a) * 0.834]); } return p.map(function (q) { return [q[0] + 0.12, q[1]]; }); },   // ירח
      function () { return [[0, -0.96], [0.96, 0.22], [0.54, 0.78], [-0.54, 0.78], [-0.96, 0.22]]; },                                                                                               // יהלום
      function () { var p = []; for (var i = 0; i < 40; i++) { var a = i / 40 * TAU; p.push([sin(a) * Math.pow(Math.abs(sin(a / 2)), 1.4) * 0.86, cos(a)]); } return p; }];                            // טיפה
    A.isGM = function (p) { var n = p ? NM.guest : NM.host; return !p && !n ? true : /^galgm$/i.test(String(n || '')); };
    function symN(p) { var n = String((p ? NM.guest : NM.host) || ''), h = 0, i; for (i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0; h %= SYM.length; return p && !A.isGM(0) && !A.isGM(1) && symN(0) === h ? (h + 1) % SYM.length : h; }
    A.symbol = function (p, r) { return SYM[symN(p)]().map(function (q) { return [q[0] * r, q[1] * r]; }); };
    // הסימן כחלקים לדגם. h = הגובה של האותיות GM באותו מקום
    A.emblem = function (p, h, d, cc, x, y, z, q) { return A.isGM(p) ? A.letters('GM', h, d, cc, x, y, z, q) : [K.P(K.extrude(A.symbol(p, h * 0.9), d, Math.min(0.012, d * 0.24)), cc, x, y, z, q)]; };
    // אותיות GM כחלקים לדגם: x, y, z של האמצע, סיבובים, צבע
    A.letters = function (s, h, d, cc, x, y, z, q) { var L = K.text(s, h, d); return L ? L.parts.map(function (g) { return K.P(g, cc, x, y, z, q); }) : []; };
    return A;
  };
})();
