/* Al Burhan Construction — a 40-floor tower that rises with the scroll while the sun sets.
   Three.js r128 (vendored, global THREE). No build step, no dependencies. */
(function(){
  'use strict';
  var AB = window.AB = window.AB || {};
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var small = !!(window.matchMedia && (matchMedia('(max-width: 760px)').matches || matchMedia('(pointer: coarse)').matches));
  var FLOORS = 40, FH = .9, BASE = .3, W = 7.4;

  function clamp(v,a,b){ return v < a ? a : v > b ? b : v; }
  function lerp(a,b,t){ return a + (b - a) * t; }
  function sm(t){ t = clamp(t,0,1); return t * t * (3 - 2 * t); }
  function ease(t){ t = clamp(t,0,1); return 1 - Math.pow(1 - t, 3); }
  function rng(seed){ var s = seed; return function(){ s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function col(hex){ return new THREE.Color(hex).convertSRGBToLinear(); }
  function lerpCol(out, a, b, t){ return out.copy(a).lerp(b, t); }
  function floorW(i){ return i < 3 ? W + 1.4 : i >= 33 ? W - 1.4 : W; }

  function hasWebGL(){
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }

  // ---------- geometry helpers ----------
  function box(w,h,d,x,y,z){ var g = new THREE.BoxGeometry(w,h,d); g.translate(x||0, y||0, z||0); return g; }
  function merge(list){
    var pos = [], nor = [], uv = [], n = 0;
    list.forEach(function(g){
      var ng = g.index ? g.toNonIndexed() : g;
      pos.push(ng.attributes.position.array); nor.push(ng.attributes.normal.array);
      uv.push(ng.attributes.uv ? ng.attributes.uv.array : new Float32Array(ng.attributes.position.count * 2));
      n += ng.attributes.position.count;
    });
    function cat(arrs, size){ var out = new Float32Array(n * size), o = 0; arrs.forEach(function(a){ out.set(a, o); o += a.length; }); return out; }
    var m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.BufferAttribute(cat(pos,3),3));
    m.setAttribute('normal', new THREE.BufferAttribute(cat(nor,3),3));
    m.setAttribute('uv', new THREE.BufferAttribute(cat(uv,2),2));
    return m;
  }

  // ---------- canvas textures ----------
  function canvasTex(w, h, draw, srgb){
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var ctx = c.getContext('2d'); draw(ctx, w, h);
    var t = new THREE.CanvasTexture(c);
    if (srgb !== false) t.encoding = THREE.sRGBEncoding;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.userData = {draw: draw, ctx: ctx};
    return t;
  }
  function redraw(t){ var c = t.image; t.userData.ctx.clearRect(0,0,c.width,c.height); t.userData.draw(t.userData.ctx, c.width, c.height); t.needsUpdate = true; }

  function glassTextures(){
    var R = rng(42), BAYS = 6, SIDES = 4, ROW = 32;
    var lit = [];
    for (var f = 0; f < FLOORS; f++){ var row = []; var dense = R(); for (var b = 0; b < BAYS * SIDES; b++) row.push(R() < (dense > .7 ? .7 : dense < .2 ? .12 : .38) ? .55 + R() * .45 : 0); lit.push(row); }
    var bw = 512 / (BAYS * SIDES);
    var map = canvasTex(512, FLOORS * ROW, function(ctx, w, h){
      for (var f = 0; f < FLOORS; f++){
        var y = h - (f + 1) * ROW;
        var g = ctx.createLinearGradient(0, y, 0, y + ROW); g.addColorStop(0, '#8C97AE'); g.addColorStop(.6, '#56607A'); g.addColorStop(1, '#3E4559');
        ctx.fillStyle = g; ctx.fillRect(0, y, w, ROW);
        ctx.fillStyle = '#2B2F3A'; ctx.fillRect(0, y + ROW - 5, w, 5);   // spandrel
        ctx.fillStyle = '#9C9286';
        for (var b = 0; b <= BAYS * SIDES; b++) ctx.fillRect(b * bw - 1, y, 2, ROW);
        ctx.fillRect(0, y + 11, w, 1);
      }
    });
    var em = canvasTex(512, FLOORS * ROW, function(ctx, w, h){
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
      for (var f = 0; f < FLOORS; f++){
        var y = h - (f + 1) * ROW;
        for (var b = 0; b < BAYS * SIDES; b++){
          var v = lit[f][b]; if (!v) continue;
          ctx.fillStyle = 'rgba(255,' + Math.round(170 + v * 50) + ',' + Math.round(90 + v * 60) + ',' + v + ')';
          ctx.fillRect(b * bw + 2, y + 2, bw - 4, ROW - 8);
        }
      }
    });
    map.wrapS = map.wrapT = em.wrapS = em.wrapT = THREE.ClampToEdgeWrapping;
    return {map: map, em: em};
  }

  function latticeTex(){
    return canvasTex(128, 128, function(ctx){
      ctx.clearRect(0,0,128,128); ctx.strokeStyle = '#fff'; ctx.lineCap = 'square';
      ctx.lineWidth = 14; ctx.strokeRect(7, 7, 114, 114);
      ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(8, 120); ctx.lineTo(120, 8); ctx.stroke();
    });
  }
  function glowTex(){
    return canvasTex(128, 128, function(ctx){
      var g = ctx.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.18,'rgba(255,255,255,.6)'); g.addColorStop(.5,'rgba(255,255,255,.12)'); g.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0,0,128,128);
    });
  }
  function brandTex(vertical){
    return canvasTex(512, 128, function(ctx, w, h){
      ctx.fillStyle = '#8C2F39'; ctx.fillRect(0,0,w,h);
      ctx.fillStyle = '#F28F3B'; ctx.fillRect(0, h - 16, w, 16);
      ctx.fillStyle = '#FFC857'; ctx.fillRect(0, h - 22, w, 4);
      ctx.fillStyle = '#F2E3C9'; ctx.font = '800 64px "Big Shoulders Display", "Arial Narrow", Arial, sans-serif'; ctx.textBaseline = 'middle';
      ctx.fillText('AL BURHAN', 26, h / 2 - 8);
      ctx.fillStyle = '#FFC857'; ctx.font = '700 26px "Public Sans", Arial, sans-serif';
      ctx.fillText('CONSTRUCTION', 330, h / 2 - 6);
    });
  }
  function groundTex(){
    var R = rng(9);
    return canvasTex(512, 512, function(ctx, w, h){
      ctx.fillStyle = '#7A5648'; ctx.fillRect(0,0,w,h);
      for (var i = 0; i < 1600; i++){ ctx.fillStyle = R() > .5 ? 'rgba(255,220,180,.05)' : 'rgba(40,20,20,.07)'; ctx.fillRect(R()*w, R()*h, 2 + R()*6, 2 + R()*6); }
      ctx.fillStyle = '#3B2C33'; ctx.fillRect(0, 0, w, 44); ctx.fillRect(0, 0, 44, h);   // roads on the tile edges
      ctx.fillStyle = 'rgba(255,214,150,.55)';
      for (var x = 8; x < w; x += 40){ ctx.fillRect(x, 21, 20, 2); ctx.fillRect(21, x, 2, 20); }
      ctx.fillStyle = '#9A7666'; ctx.fillRect(44, 44, 6, h); ctx.fillRect(44, 44, w, 6);
    });
  }
  function facadeTex(emissive){
    var R = rng(emissive ? 5 : 6);
    return canvasTex(64, 128, function(ctx, w, h){
      ctx.fillStyle = emissive ? '#000' : '#6A5866'; ctx.fillRect(0,0,w,h);
      for (var y = 4; y < h - 4; y += 8) for (var x = 4; x < w - 4; x += 8){
        if (emissive){ if (R() < .32){ ctx.fillStyle = R() < .8 ? '#FFC98A' : '#CFE4FF'; ctx.fillRect(x, y, 5, 5); } }
        else { ctx.fillStyle = '#3E3346'; ctx.fillRect(x, y, 5, 5); }
      }
    });
  }

  // ---------- sky ----------
  var SKY_V = 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }';
  var SKY_F = [
    'uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cHor; uniform vec3 cSun; uniform vec3 sunDir; uniform float night;',
    'varying vec3 vDir;',
    'float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
    'void main(){',
    '  vec3 d = normalize(vDir); float h = d.y;',
    '  vec3 c = mix(cHor, cMid, smoothstep(-.02, .2, h));',
    '  c = mix(c, cTop, smoothstep(.16, .7, h));',
    '  c = mix(c, cHor * .35, smoothstep(.0, -.15, h));',
    '  float sd = max(dot(d, normalize(sunDir)), 0.0);',
    '  c += cSun * (pow(sd, 5.0) * .35 + pow(sd, 60.0) * .7) * smoothstep(-.12, .02, h);',
    '  c = mix(c, vec3(1.0, .8, .52), smoothstep(.99925, .9997, sd) * smoothstep(-.01, .01, h));',
    '  float st = step(.9965, hash(floor(d * 900.0))) * smoothstep(.12, .5, h) * night;',
    '  c += vec3(st) * .8;',
    '  gl_FragColor = vec4(c, 1.0);',
    '  #include <encodings_fragment>',
    '}'].join('\n');

  var POST_F = [
    'uniform sampler2D tDiffuse; uniform vec2 res; uniform float time; varying vec2 vUv;',
    'float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
    'void main(){',
    '  vec2 d = vUv - .5; float r2 = dot(d, d);',
    '  vec3 c; c.r = texture2D(tDiffuse, vUv - d * r2 * .012).r; c.g = texture2D(tDiffuse, vUv).g; c.b = texture2D(tDiffuse, vUv + d * r2 * .012).b;',
    '  vec2 px = 4.0 / res; vec3 b = vec3(0.0);',
    '  b += texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb; b += texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb;',
    '  b += texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb; b += texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb;',
    '  b += texture2D(tDiffuse, vUv + px * 1.8).rgb; b += texture2D(tDiffuse, vUv - px * 1.8).rgb;',
    '  b += texture2D(tDiffuse, vUv + vec2(px.x, -px.y) * 1.8).rgb; b += texture2D(tDiffuse, vUv + vec2(-px.x, px.y) * 1.8).rgb;',
    '  b /= 8.0; c += max(b - .62, 0.0) * vec3(1.0, .8, .55) * .9;',
    '  c *= mix(1.0, smoothstep(.95, .2, length(d * vec2(1.0, .85))), .42);',
    '  c += (rnd(vUv * res + time) - .5) * .03;',
    '  gl_FragColor = vec4(c, 1.0);',
    '}'].join('\n');

  // ---------- views for the inner page headers ----------
  var VIEWS = {
    about:    {frame:40, glass:40, night:.95, xray:0, gx:0, yaw:.95, dist:84, cy:5, ty:20, spin:.025},
    services: {frame:30, glass:21, night:.5,  xray:1, gx:0, yaw:2.3, dist:58, cy:17, ty:13, spin:.035},
    projects: {frame:22, glass:12, night:.1,  xray:0, gx:0, yaw:1.45, dist:40, cy:22, ty:15, spin:.03},
    contact:  {frame:34, glass:28, night:.32, xray:0, gx:0, yaw:.55, dist:66, cy:54, ty:6, spin:.02},
    '404':    {frame:12, glass:8,  night:.55, xray:0, gx:0, yaw:1.1, dist:40, cy:9, ty:11, spin:.03, hang:true}
  };
  // home: camera keyframes per story stage (cy / ty are a + b * topY)
  var KEYS = [
    {yaw:.62, dist:44, cy:[2.5,.25], ty:[2,.62], fov:38},
    {yaw:1.05, dist:33, cy:[13,0], ty:[-5.5,0], fov:42},
    {yaw:1.85, dist:50, cy:[2,.72], ty:[0,.62], fov:38},
    {yaw:2.55, dist:25, cy:[-1,1], ty:[-5,1],   fov:40},
    {yaw:3.35, dist:50, cy:[2,.55], ty:[0,.47], fov:38},
    {yaw:4.15, dist:96, cy:[3,0], ty:[22.5,0], fov:36}
  ];

  function Tower(canvas){
    var stage = canvas.parentElement;
    var hero = canvas.getAttribute('data-scene') === 'hero';
    var V = hero ? null : (VIEWS[canvas.getAttribute('data-view')] || VIEWS.about);
    var lite = small;

    var renderer = new THREE.WebGLRenderer({canvas: canvas, antialias: true, powerPreference: 'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = !lite;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(36, 1, .5, 1400);
    scene.fog = new THREE.Fog(0xC7704F, 60, 430);

    // ----- sky + palettes -----
    var P = {
      top: [col(0x3A2550), col(0x241A40), col(0x0C0E20)],
      mid: [col(0xB4483F), col(0x6E2A4A), col(0x2B1E3F)],
      hor: [col(0xFFB36B), col(0xF07F45), col(0x8C2F39)],
      sun: [col(0xFFB06A), col(0xFF7A3D), col(0x7A2030)],
      fog: [new THREE.Color(0xC4704F), new THREE.Color(0x8A3F45), new THREE.Color(0x24182E)]
    };
    var skyU = {cTop:{value:P.top[0].clone()}, cMid:{value:P.mid[0].clone()}, cHor:{value:P.hor[0].clone()}, cSun:{value:P.sun[0].clone()}, sunDir:{value:new THREE.Vector3(0,.1,-1)}, night:{value:0}};
    var skyMat = new THREE.ShaderMaterial({uniforms: skyU, vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false});
    var sky = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 20), skyMat); sky.frustumCulled = false; sky.renderOrder = -10;
    scene.add(sky);
    var SUN_AZ = .62 + Math.PI + .36;
    function sunVec(el, out){ return out.set(Math.cos(el) * Math.sin(SUN_AZ), Math.sin(el), Math.cos(el) * Math.cos(SUN_AZ)); }
    sunVec(.1, skyU.sunDir.value);

    // environment for glass reflections (one-off)
    var envMap = null;
    try {
      var pm = new THREE.PMREMGenerator(renderer);
      var envScene = new THREE.Scene();
      var envSky = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), skyMat); envScene.add(envSky);
      envMap = pm.fromScene(envScene, .02).texture;
      pm.dispose();
    } catch (e) { envMap = null; }

    // ----- lights -----
    var hemi = new THREE.HemisphereLight(0xFFC9A0, 0x3A2A30, .7); scene.add(hemi);
    var sunL = new THREE.DirectionalLight(0xFFB070, 2.4); scene.add(sunL); scene.add(sunL.target);
    sunL.target.position.set(0, 14, 0);
    if (!lite){
      sunL.castShadow = true;
      sunL.shadow.mapSize.set(2048, 2048);
      var sc = sunL.shadow.camera; sc.left = -46; sc.right = 46; sc.top = 46; sc.bottom = -46; sc.near = 10; sc.far = 300;
      sunL.shadow.bias = -.0004; sunL.shadow.normalBias = .03;
    }
    var moon = new THREE.DirectionalLight(0x8C9BFF, .1); moon.position.set(60, 50, 70); scene.add(moon);
    var C = {sunA: col(0xFFB270), sunB: col(0xFF6A3D), hsA: col(0xFFC9A0), hsB: col(0x4B4A8A), hgA: col(0x3A2A30), hgB: col(0x16121E)};

    // ----- materials -----
    var gt = glassTextures();
    var lat = latticeTex(), latJib = latticeTex(), latHoist = latticeTex();
    var glow = glowTex();
    var brand = brandTex();
    var concrete = new THREE.MeshStandardMaterial({color: col(0xCFC4B6), roughness: .88});
    var coreMat = new THREE.MeshStandardMaterial({color: col(0xA89C90), roughness: .92, transparent: true});
    var glassMat = new THREE.MeshStandardMaterial({color: 0xffffff, map: gt.map, emissiveMap: gt.em, emissive: 0xffffff, emissiveIntensity: .3, metalness: .55, roughness: .16, envMap: envMap, envMapIntensity: 1.1, transparent: true});
    var finMat = new THREE.MeshStandardMaterial({color: col(0xE3D8CA), metalness: .5, roughness: .35, envMap: envMap, envMapIntensity: .6});
    var yellow = new THREE.MeshStandardMaterial({color: col(0xF2B134), map: lat, alphaTest: .5, side: THREE.DoubleSide, roughness: .55, metalness: .25});
    var yellowJib = yellow.clone(); yellowJib.map = latJib;
    var hoistMat = yellow.clone(); hoistMat.map = latHoist; hoistMat.color = col(0xC9CED6);
    var solidYellow = new THREE.MeshStandardMaterial({color: col(0xF2B134), roughness: .5, metalness: .2});
    var darkSteel = new THREE.MeshStandardMaterial({color: col(0x3A3F48), roughness: .6, metalness: .4});
    var white = new THREE.MeshStandardMaterial({color: col(0xEDE6DC), roughness: .7});
    var screenMat = new THREE.MeshStandardMaterial({color: 0xffffff, map: brand, roughness: .8, side: THREE.DoubleSide});
    var gold = new THREE.MeshStandardMaterial({color: col(0xFFC857), metalness: .8, roughness: .3, emissive: col(0xFFC857), emissiveIntensity: 0, envMap: envMap});
    var mepMats = [0x4FC3F7, 0xF28F3B, 0xFFC857, 0x9CE37D].map(function(c){ return new THREE.MeshBasicMaterial({color: col(c), transparent: true, opacity: 0, depthWrite: false, fog: false}); });
    var liftMat = new THREE.MeshBasicMaterial({color: col(0xFFD780), transparent: true, opacity: 0, fog: false});
    var spriteMat = function(c, o){ return new THREE.SpriteMaterial({map: glow, color: c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: o == null ? 1 : o, fog: false}); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ redraw(brand); }).catch(function(){});

    function shadow(m, cast, recv){ m.castShadow = !!cast; m.receiveShadow = !!recv; return m; }

    // ----- ground: textured ring around an open plot -----
    var gTex = groundTex(); gTex.repeat.set(1/90, 1/90);
    var shape = new THREE.Shape(); shape.moveTo(-700,-700); shape.lineTo(700,-700); shape.lineTo(700,700); shape.lineTo(-700,700); shape.lineTo(-700,-700);
    var hole = new THREE.Path(); hole.moveTo(-14,-14); hole.lineTo(-14,14); hole.lineTo(14,14); hole.lineTo(14,-14); hole.lineTo(-14,-14); shape.holes.push(hole);
    var ground = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({map: gTex, roughness: 1, color: col(0xE8D2C2)}));
    gTex.offset.set(.5, .5);
    ground.rotation.x = -Math.PI / 2; shadow(ground, false, true); scene.add(ground);
    var plotMat = new THREE.MeshStandardMaterial({color: col(0x9C7A66), roughness: 1});
    var plot = shadow(new THREE.Mesh(new THREE.PlaneGeometry(28, 28), plotMat), false, true);
    plot.rotation.x = -Math.PI / 2; plot.position.y = .01; scene.add(plot);

    // below ground: excavation, raft, basement, piles (revealed by the ground x-ray)
    var below = new THREE.Group(); below.visible = false; scene.add(below);
    var earth = new THREE.Mesh(new THREE.BoxGeometry(24, 10, 24), new THREE.MeshStandardMaterial({color: col(0x4A3030), roughness: 1, side: THREE.BackSide}));
    earth.position.y = -5; below.add(earth);
    var raftMat = new THREE.MeshStandardMaterial({color: col(0xD9CFC2), roughness: .8, emissive: col(0xF28F3B), emissiveIntensity: .12});
    below.add(new THREE.Mesh(box(W + 4, 1.1, W + 4, 0, -3.6, 0), raftMat));
    below.add(new THREE.Mesh(merge([box(W + 3.6, 3, .3, 0, -1.5, (W + 3.6) / 2), box(W + 3.6, 3, .3, 0, -1.5, -(W + 3.6) / 2), box(.3, 3, W + 3.6, (W + 3.6) / 2, -1.5, 0), box(.3, 3, W + 3.6, -(W + 3.6) / 2, -1.5, 0), box(W + 3.6, .2, W + 3.6, 0, -.6, 0)]), raftMat));
    var pileGeo = [];
    for (var px = 0; px < 5; px++) for (var pz = 0; pz < 5; pz++){
      var cg = new THREE.CylinderGeometry(.28, .28, 6, 10); cg.translate(-4.4 + px * 2.2, -7.2, -4.4 + pz * 2.2); pileGeo.push(cg);
    }
    var pileMat = new THREE.MeshStandardMaterial({color: col(0xF2E3C9), roughness: .7, emissive: col(0xFFC857), emissiveIntensity: .7});
    below.add(new THREE.Mesh(merge(pileGeo), pileMat));
    var edgeMat = new THREE.LineBasicMaterial({color: col(0xFFC857), transparent: true, opacity: 0, fog: false});
    var edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(24, 10, 24)), edgeMat); edges.position.y = -5; below.add(edges);

    // ----- tower -----
    var tower = new THREE.Group(); scene.add(tower);
    var floors = [];
    var colPos = function(h){ return [[-h,-h],[h,-h],[-h,h],[h,h],[0,-h],[0,h],[-h,0],[h,0]]; };
    var FHc = FH - .16;
    for (var f = 0; f < FLOORS; f++){
      var wf = floorW(f), hw = wf / 2 - .25;
      var g = new THREE.Group(); g.position.y = BASE + f * FH; tower.add(g);
      var parts = [box(wf + .3, .16, wf + .3, 0, .08, 0)];
      colPos(hw).forEach(function(p){ parts.push(box(.34, FHc, .34, p[0], .16 + FHc / 2, p[1])); });
      var frameM = shadow(new THREE.Mesh(merge(parts), concrete), true, true);
      g.add(frameM);
      // glass with its own band of the facade texture
      var gg = new THREE.BoxGeometry(wf - .16, FHc, wf - .16);
      var uv = gg.attributes.uv;
      for (var v = 0; v < uv.count; v++){
        var face = Math.floor(v / 4), side = face === 0 ? 0 : face === 1 ? 2 : face === 4 ? 1 : face === 5 ? 3 : -1;
        if (side < 0){ uv.setXY(v, .01, (f + .1) / FLOORS); continue; }
        uv.setXY(v, side * .25 + uv.getX(v) * .25, (f + uv.getY(v)) / FLOORS);
      }
      gg.translate(0, .16 + FHc / 2, 0);
      var glass = shadow(new THREE.Mesh(gg, glassMat), true, false);
      g.add(glass);
      // vertical fins on all four faces
      var fp = [], nF = f < 3 ? 7 : 5;
      for (var k = 0; k < nF; k++){
        var o = -wf / 2 + .6 + k * (wf - 1.2) / (nF - 1);
        fp.push(box(.07, FHc, .32, o, .16 + FHc / 2, wf / 2 - .02), box(.07, FHc, .32, o, .16 + FHc / 2, -wf / 2 + .02));
        fp.push(box(.32, FHc, .07, wf / 2 - .02, .16 + FHc / 2, o), box(.32, FHc, .07, -wf / 2 + .02, .16 + FHc / 2, o));
      }
      var fins = shadow(new THREE.Mesh(merge(fp), finMat), true, false);
      g.add(fins);
      // MEP ducts (x-ray only)
      var ducts = new THREE.Mesh(merge([box(wf - 2.6, .1, .1, 0, FH - .3, wf / 2 - 1.3), box(wf - 2.6, .1, .1, 0, FH - .3, -wf / 2 + 1.3), box(.1, .1, wf - 2.6, wf / 2 - 1.3, FH - .3, 0), box(.1, .1, wf - 2.6, -wf / 2 + 1.3, FH - .3, 0), box(.08, .08, 2.2, 0, FH - .45, 2.4)]), mepMats[f % 2 ? 0 : 1]);
      ducts.visible = false; g.add(ducts);
      var pick = new THREE.Mesh(new THREE.BoxGeometry(wf + .4, FH, wf + .4), new THREE.MeshBasicMaterial()); pick.position.y = FH / 2; pick.visible = false; pick.userData.floor = f; g.add(pick);
      frameM.visible = glass.visible = fins.visible = false;
      floors.push({g: g, frame: frameM, glass: glass, fins: fins, ducts: ducts, pick: pick, fs: 0, gs: 0, w: wf, interior: null});
    }
    // core + jump-form
    var core = shadow(new THREE.Mesh(box(3.2, 1, 3.2, 0, .5, 0), coreMat), true, true); core.position.y = BASE; tower.add(core);
    var jump = new THREE.Group(); tower.add(jump);
    jump.add(shadow(new THREE.Mesh(merge([box(4, 1.4, .08, 0, .7, 2), box(4, 1.4, .08, 0, .7, -2), box(.08, 1.4, 4, 2, .7, 0), box(.08, 1.4, 4, -2, .7, 0)]), screenMat), true, false));
    // risers + lifts inside the core (x-ray)
    var risers = new THREE.Group(); tower.add(risers);
    [[-1.1,-1.1,0],[1.1,-1.1,1],[-1.1,1.1,2],[1.1,1.1,3]].forEach(function(r){
      var m = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 1, 8), mepMats[r[2]]); m.geometry.translate(0, .5, 0); m.position.set(r[0], BASE, r[1]); risers.add(m);
    });
    var lifts = [0, 1].map(function(i){ var m = new THREE.Mesh(new THREE.BoxGeometry(.9, .8, .9), liftMat); m.position.set(i ? .5 : -.5, 2, 0); tower.add(m); return m; });
    // climbing safety screen in brand colours
    var screen = new THREE.Group(); tower.add(screen);
    var scrPanels = [];
    for (var sI = 0; sI < 4; sI++){
      var sp = shadow(new THREE.Mesh(new THREE.PlaneGeometry(1, 2.4), screenMat), true, false);
      sp.rotation.y = sI * Math.PI / 2; screen.add(sp); scrPanels.push(sp);
    }
    // crown (appears at top-out)
    var crown = new THREE.Group(); tower.add(crown);
    var cw = W - 1.4;
    var cfins = [];
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(p){ cfins.push(box(.3, 4.2, .3, p[0] * (cw / 2 - .1), 2.1, p[1] * (cw / 2 - .1))); });
    cfins.push(box(cw, .2, cw, 0, 4.2, 0), box(cw - 1, .2, cw - 1, 0, 2.6, 0));
    crown.add(shadow(new THREE.Mesh(merge(cfins), gold), true, false));
    var lantern = new THREE.Mesh(box(cw - 1.6, 2.4, cw - 1.6, 0, 1.4, 0), new THREE.MeshStandardMaterial({color: col(0x2B2F3A), emissive: col(0xFFC857), emissiveIntensity: .2, roughness: .3, metalness: .5}));
    crown.add(lantern);
    var spire = new THREE.Mesh(new THREE.CylinderGeometry(.05, .16, 6, 8), gold); spire.position.y = 7.2; crown.add(spire);
    var crownBeacon = new THREE.Sprite(spriteMat(0xFF3B30)); crownBeacon.scale.set(1.6, 1.6, 1); crownBeacon.position.y = 10.3; crown.add(crownBeacon);
    var crownGlow = new THREE.Sprite(spriteMat(0xFFC857, 0)); crownGlow.scale.set(16, 10, 1); crownGlow.position.y = 2; crown.add(crownGlow);
    crown.scale.y = .001; crown.visible = false;

    // highlight for the hovered floor
    var hiMat = new THREE.LineBasicMaterial({color: col(0xFFC857), fog: false, depthTest: false, transparent: true});
    var hi = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), hiMat); hi.visible = false; hi.renderOrder = 5; tower.add(hi);
    var hiFill = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({color: col(0xFFC857), transparent: true, opacity: .14, depthWrite: false, fog: false}));
    hiFill.visible = false; tower.add(hiFill);

    // ----- tower crane -----
    var M = new THREE.Vector3(W / 2 + 2.6, 0, -1.6);
    var crane = new THREE.Group(); crane.position.copy(M); scene.add(crane);
    var mast = shadow(new THREE.Mesh(box(1.1, 1, 1.1, 0, .5, 0), yellow), true, false); crane.add(mast);
    var head = new THREE.Group(); crane.add(head);
    head.add(shadow(new THREE.Mesh(box(1.8, .7, 1.8, 0, .35, 0), solidYellow), true, false));
    head.add(shadow(new THREE.Mesh(box(1.1, 1.1, 1.2, .2, 1.1, 1.3), white), true, false));
    var apexG = new THREE.ConeGeometry(.9, 3.4, 4, 1, true); apexG.rotateY(Math.PI / 4); apexG.translate(0, 2.4, 0);
    head.add(shadow(new THREE.Mesh(apexG, yellowJib), true, false));
    var JL = 19;
    var jib = shadow(new THREE.Mesh(box(JL, .9, .9, JL / 2, 1.15, 0), yellowJib), true, false); head.add(jib);
    head.add(shadow(new THREE.Mesh(box(6.5, .7, .9, -3.25, 1.05, 0), yellowJib), true, false));
    head.add(shadow(new THREE.Mesh(box(1.6, 1.8, 1.2, -5.8, .7, 0), concrete), true, false));
    var pend = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 4.1, 0), new THREE.Vector3(13, 1.6, 0), new THREE.Vector3(0, 4.1, 0), new THREE.Vector3(-6.2, 1.4, 0)]);
    head.add(new THREE.LineSegments(pend, new THREE.LineBasicMaterial({color: col(0x2B2F3A)})));
    var trolley = new THREE.Group(); head.add(trolley);
    trolley.add(new THREE.Mesh(box(.9, .3, 1, 0, .55, 0), darkSteel));
    var cable = new THREE.Mesh(box(.035, 1, .035, 0, -.5, 0), new THREE.MeshBasicMaterial({color: 0x1a1a1a})); trolley.add(cable);
    var hook = new THREE.Group(); trolley.add(hook);
    hook.add(new THREE.Mesh(box(.4, .5, .3, 0, .25, 0), solidYellow));
    var loads = {
      glass: shadow(new THREE.Mesh(box(2.6, 1.6, .12, 0, -.9, 0), glassMat), true, false),
      rebar: (function(){ var a = []; for (var i = 0; i < 7; i++){ var c = new THREE.CylinderGeometry(.05, .05, 3.4, 5); c.rotateZ(Math.PI / 2); c.translate(0, -.45 - (i % 2) * .1, -.3 + i * .1); a.push(c); } return shadow(new THREE.Mesh(merge(a), new THREE.MeshStandardMaterial({color: col(0x8A4B32), roughness: .6, metalness: .5})), true, false); })(),
      form: shadow(new THREE.Mesh(box(2.4, .12, 1.6, 0, -.5, 0), new THREE.MeshStandardMaterial({color: col(0xC98B4A), roughness: .8})), true, false),
      slab: shadow(new THREE.Mesh(box(W + .3, .16, W + .3, 0, -.9, 0), concrete), true, false)
    };
    var slings = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0), new THREE.Vector3(-1.1,-.45,0), new THREE.Vector3(0,0,0), new THREE.Vector3(1.1,-.45,0)]), new THREE.LineBasicMaterial({color: 0x1a1a1a}));
    hook.add(slings);
    Object.keys(loads).forEach(function(k){ loads[k].visible = false; hook.add(loads[k]); });
    var LOADS = ['form', 'rebar', 'glass'];
    var tipBeacon = new THREE.Sprite(spriteMat(0xFF3B30)); tipBeacon.scale.set(1.4, 1.4, 1); tipBeacon.position.set(JL, 1.7, 0); head.add(tipBeacon);
    var apexBeacon = new THREE.Sprite(spriteMat(0xFF3B30)); apexBeacon.scale.set(1.2, 1.2, 1); apexBeacon.position.set(0, 4.3, 0); head.add(apexBeacon);
    var flood = new THREE.Sprite(spriteMat(0xFFD9A0, 0)); flood.scale.set(5, 5, 1); flood.position.set(.6, .2, .9); head.add(flood);

    // construction hoist on the west face
    var hoist = new THREE.Group(); hoist.position.set(-W / 2 - .75, 0, 1.6); scene.add(hoist);
    var hMast = shadow(new THREE.Mesh(box(.55, 1, .55, 0, .5, 0), hoistMat), true, false); hoist.add(hMast);
    var cage = shadow(new THREE.Mesh(box(.9, 1.3, 1.2, -.75, .65, 0), solidYellow), true, false); hoist.add(cage);

    // ----- site -----
    var site = new THREE.Group(); scene.add(site);
    var hoardTex = brandTex(); hoardTex.repeat.set(9, 1);
    var hoardMat = new THREE.MeshStandardMaterial({map: hoardTex, roughness: .9});
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ redraw(hoardTex); }).catch(function(){});
    [[0, -13.6, 27.2, Math.PI], [-13.6, 0, 27.2, -Math.PI / 2], [13.6, 0, 27.2, Math.PI / 2], [-8.6, 13.6, 10, 0], [8.6, 13.6, 10, 0]].forEach(function(h){
      var m = shadow(new THREE.Mesh(new THREE.PlaneGeometry(h[2], .9), hoardMat), true, true);
      m.position.set(h[0], .45, h[1]); m.rotation.y = h[3]; m.material.side = THREE.DoubleSide; site.add(m);
    });
    site.add(shadow(new THREE.Mesh(merge([box(5, 1.5, 2.2, -9.8, .75, 9.6), box(5, 1.5, 2.2, -9.8, .75, 6.9), box(5, 1.5, 2.2, -9.8, 2.25, 8.25)]), white), true, true));
    site.add(new THREE.Mesh(merge([box(4.2, .5, .05, -9.8, 1, 10.72), box(4.2, .5, .05, -9.8, 2.5, 9.37)]), new THREE.MeshStandardMaterial({color: col(0x2B2F3A), emissive: col(0xFFC98A), emissiveIntensity: .4})));
    var LAY = new THREE.Vector3(9.5, 0, 8.5);
    site.add(shadow(new THREE.Mesh(merge([box(2.4, .4, 1.6, LAY.x - 1.6, .2, LAY.z + 1.4), box(2.4, .8, 1.6, LAY.x + 1.4, .4, LAY.z + 1.2), box(3.4, .3, 1, LAY.x, .15, LAY.z - 1.6)]), new THREE.MeshStandardMaterial({color: col(0xB98E5E), roughness: .9})), true, true));
    var truck = new THREE.Group(); truck.position.set(3, 0, 11.6); truck.scale.setScalar(.6); site.add(truck);
    truck.add(shadow(new THREE.Mesh(box(1.8, 1.5, 2, 2.6, .95, 0), white), true, false));
    truck.add(shadow(new THREE.Mesh(box(5.4, .5, 2, -.4, .45, 0), darkSteel), true, false));
    var drum = new THREE.CylinderGeometry(.85, 1.05, 3.2, 14); drum.rotateZ(Math.PI / 2 - .2); drum.translate(-.6, 1.65, 0);
    truck.add(shadow(new THREE.Mesh(drum, new THREE.MeshStandardMaterial({color: col(0xF28F3B), roughness: .5})), true, false));
    var floodSprites = [];
    [[-12.5,-12.5],[12.5,-12.5],[-12.5,12.5],[12.5,12.5]].forEach(function(p){
      site.add(shadow(new THREE.Mesh(box(.15, 7, .15, p[0], 3.5, p[1]), darkSteel), true, false));
      var s = new THREE.Sprite(spriteMat(0xFFE2B0, 0)); s.position.set(p[0], 7.1, p[1]); s.scale.set(4, 4, 1); site.add(s); floodSprites.push(s);
    });

    // ----- city: Al Quoz warehouses nearby, towers on the horizon -----
    var R = rng(3);
    var unit = new THREE.BoxGeometry(1, 1, 1); unit.translate(0, .5, 0);
    var nW = lite ? 40 : 80, nT = lite ? 70 : 150;
    var whMat = new THREE.MeshStandardMaterial({color: col(0x8E7372), roughness: .95});
    var wh = new THREE.InstancedMesh(unit, whMat, nW); shadow(wh, !lite, true);
    var dummy = new THREE.Object3D(), tint = new THREE.Color();
    for (var i = 0; i < nW; i++){
      var a = R() * Math.PI * 2, d = 32 + R() * 95;
      dummy.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); dummy.rotation.y = Math.round(R() * 2) * Math.PI / 2;
      dummy.scale.set(6 + R() * 8, .9 + R() * 1.5, 5 + R() * 7); dummy.updateMatrix(); wh.setMatrixAt(i, dummy.matrix);
      wh.setColorAt(i, tint.setHSL(.02 + R() * .05, .12 + R() * .1, .42 + R() * .14));
    }
    scene.add(wh);
    var cityMat = new THREE.MeshStandardMaterial({map: facadeTex(false), emissiveMap: facadeTex(true), emissive: 0xffffff, emissiveIntensity: .2, roughness: .7, metalness: .2});
    var city = new THREE.InstancedMesh(unit, cityMat, nT);
    for (var j = 0; j < nT; j++){
      var a2 = R() * Math.PI * 2, d2 = 170 + R() * 260, hh = 8 + Math.pow(R(), 2.4) * 85, ww = 6 + R() * 9;
      dummy.position.set(Math.cos(a2) * d2, 0, Math.sin(a2) * d2); dummy.rotation.y = R() * Math.PI;
      dummy.scale.set(ww, hh, ww * (.7 + R() * .6)); dummy.updateMatrix(); city.setMatrixAt(j, dummy.matrix);
      city.setColorAt(j, tint.setHSL(.7 + R() * .2, .1, .55 + R() * .3));
    }
    scene.add(city);

    // ----- floor-tag DOM -----
    var tag = document.createElement('div'); tag.className = 'floor-tag'; tag.setAttribute('aria-hidden', 'true');
    tag.innerHTML = '<b></b><small></small>'; stage.appendChild(tag);
    stage.classList.add('is-grab');

    // ----- post-processing (desktop, WebGL2, home hero only) -----
    var post = null;
    if (hero && !lite && renderer.capabilities.isWebGL2 && THREE.WebGLMultisampleRenderTarget){
      var rt = new THREE.WebGLMultisampleRenderTarget(4, 4, {format: THREE.RGBAFormat, encoding: THREE.sRGBEncoding});
      rt.samples = 4;
      var pmat = new THREE.ShaderMaterial({
        uniforms: {tDiffuse: {value: rt.texture}, res: {value: new THREE.Vector2(1, 1)}, time: {value: 0}},
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: POST_F, depthTest: false, depthWrite: false, toneMapped: false
      });
      var pscene = new THREE.Scene(), pquad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pmat); pquad.frustumCulled = false; pscene.add(pquad);
      post = {rt: rt, mat: pmat, scene: pscene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)};
    }

    // ----- sizing -----
    var cw0 = 1, ch0 = 1;
    function size(){
      var w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
      cw0 = w; ch0 = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      if (w / h > 1.05) camera.setViewOffset(w, h, -w * (hero ? .2 : .17), 0, w, h);
      else camera.setViewOffset(w, h, 0, h * (hero ? .16 : .12), w, h);
      camera.updateProjectionMatrix();
      if (post){ var pr = renderer.getPixelRatio(); post.rt.setSize(Math.round(w * pr), Math.round(h * pr)); post.mat.uniforms.res.value.set(w * pr, h * pr); }
      wake();
    }

    // ----- interaction: drag to turn, hover/click a floor to pull it out -----
    var userYaw = 0, userYawT = 0, down = null, dragging = false, hover = -1, pulled = -1, pullT = 0, pullDir = new THREE.Vector3(1, 0, 0), lastPointer = null;
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    var builtFrame = 0, builtGlass = 0;
    function pickAt(cx, cy){
      var r = canvas.getBoundingClientRect();
      ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      var list = [];
      for (var i = 0; i < Math.floor(builtFrame + .3); i++) list.push(floors[i].pick);
      var hit = ray.intersectObjects(list, false);
      return hit.length ? hit[0].object.userData.floor : -1;
    }
    function setPull(i){
      if (i === pulled) i = -1;
      if (i >= 0){
        var dx = camera.position.x, dz = camera.position.z;
        pullDir.set(Math.abs(dx) > Math.abs(dz) ? Math.sign(dx) : 0, 0, Math.abs(dx) > Math.abs(dz) ? 0 : Math.sign(dz));
        ensureInterior(i);
      }
      pulled = i; pullT = reduce ? (i >= 0 ? 1 : 0) : pullT;
      document.dispatchEvent(new CustomEvent('ab:pull', {detail: {on: i >= 0, floor: i}}));
      wake();
    }
    AB.pullFloor = function(){
      if (pulled >= 0) return setPull(pulled);
      var top = Math.max(1, Math.floor(Math.min(builtFrame, builtGlass > 4 ? builtGlass : builtFrame) - 1));
      setPull(Math.max(1, Math.floor(top * .62)));
    };
    canvas.addEventListener('pointerdown', function(e){
      if (e.button !== 0) return;
      down = {x: e.clientX, y: e.clientY, yaw: userYawT, id: e.pointerId, type: e.pointerType}; dragging = false;
    });
    canvas.addEventListener('pointermove', function(e){
      if (down && down.id === e.pointerId){
        var dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!dragging && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) * 1.2){ dragging = true; stage.classList.add('is-dragging'); try { canvas.setPointerCapture(e.pointerId); } catch (err) {} }
        if (dragging){ userYawT = down.yaw - dx * .0075; wake(); }
      } else if (e.pointerType === 'mouse'){ lastPointer = {x: e.clientX, y: e.clientY}; wake(); }
    });
    function endPointer(e, cancel){
      if (!down || down.id !== e.pointerId) return;
      var moved = Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y);
      if (!cancel && !dragging && moved < 8){ var i = pickAt(e.clientX, e.clientY); if (i >= 0 || pulled >= 0) setPull(i >= 0 ? i : pulled); if (e.pointerType !== 'mouse'){ hover = i; showTag(i, true); } }
      down = null; dragging = false; stage.classList.remove('is-dragging');
    }
    canvas.addEventListener('pointerup', function(e){ endPointer(e, false); });
    canvas.addEventListener('pointercancel', function(e){ endPointer(e, true); });
    canvas.addEventListener('pointerleave', function(e){ if (e.pointerType === 'mouse'){ lastPointer = null; hover = -1; } });

    var tagState = '';
    function levelName(i){ return i === 0 ? 'Ground floor' : 'Level ' + i; }
    function showTag(i){
      if (i < 0){ tag.classList.remove('on'); return; }
      var sub = i === pulled ? 'Pulled out · click to slide back' : i < 3 ? 'Podium · ' + (i < builtGlass ? 'glazed' : 'frame') : i < Math.floor(builtGlass) ? 'Glazed · click to look inside' : 'Frame and slab · click to pull out';
      var key = i + sub;
      if (key !== tagState){ tag.firstChild.textContent = levelName(i); tag.lastChild.textContent = sub; tagState = key; }
      tag.classList.add('on');
    }
    var tmpV = new THREE.Vector3();
    function placeTag(i){
      var F = floors[i]; if (!F) return;
      tmpV.set(F.w / 2 + .4, FH, F.w / 2 + .4).applyMatrix4(F.g.matrixWorld).project(camera);
      var x = (tmpV.x + 1) / 2 * cw0, y = (1 - tmpV.y) / 2 * ch0;
      x = clamp(x + 14, 8, cw0 - 230); y = clamp(y - 30, 70, ch0 - 60);
      tag.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    }

    // interior fit-out shown when a floor is pulled out
    var intMat = new THREE.MeshStandardMaterial({color: col(0xF4ECE0), roughness: .8});
    var woodMat = new THREE.MeshStandardMaterial({color: col(0xB98A5E), roughness: .7});
    function ensureInterior(i){
      var F = floors[i]; if (F.interior) return;
      var w = F.w - .5, h = FH - .3, y = .16 + h / 2, q = w / 2;
      var walls = [box(w, h, .08, 0, y, 1.8), box(w, h, .08, 0, y, -1.8), box(.08, h, w, 1.8, y, 0), box(.08, h, w, -1.8, y, 0), box(3.2, h, 3.2, 0, y, 0)];
      var furn = [box(1.4, .25, .7, -q + 1, .3, q - .8), box(.9, .3, 1.6, q - .9, .31, q - 1.2), box(1.2, .35, .6, -q + .9, .33, -q + .7), box(.7, .4, .7, q - .7, .36, -q + .8)];
      var gI = new THREE.Group();
      gI.add(new THREE.Mesh(merge(walls), intMat));
      gI.add(new THREE.Mesh(box(w, .02, w, 0, .17, 0), woodMat));
      gI.add(new THREE.Mesh(merge(furn), new THREE.MeshStandardMaterial({color: col(0x8C2F39), roughness: .6})));
      gI.visible = false; F.g.add(gI); F.interior = gI;
    }

    // ----- state -----
    var t0 = performance.now(), last = t0, sS = hero ? (AB.storyS || 0) : 0, intro = (hero && !reduce) ? 0 : 1;
    var visible = true, running = false;
    var cNow = {hs: new THREE.Color(), hg: new THREE.Color(), sun: new THREE.Color(), tmp: new THREE.Color()};
    var sunTmp = new THREE.Vector3();
    var camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(), first = true;
    var frameAvg = 16, frameN = 0, quality = 2;

    function storyLevels(s){
      var L = AB.levels ? AB.levels(s) : {frame: 4 + s * 7.2, glass: Math.max(0, s * 8 - 4)};
      return {
        frame: L.frame, glass: L.glass,
        xray: sm((s - 3.45) / .45) * (1 - sm((s - 4.45) / .4)),
        gx: sm((s - .45) / .45) * (1 - sm((s - 1.5) / .4)),
        night: sm((s - .4) / 4.6),
        craneDown: sm((s - 4.35) / .5)
      };
    }

    function frame(now){
      running = false;
      if (!visible || document.hidden) return;
      var dt = Math.min((now - last) / 1000, .1); last = now;
      var t = (now - t0) / 1000;
      // adaptive quality: drop post, then shadows, if frames are slow
      if (frameN < 400 && dt > 0){ frameN++; frameAvg = frameAvg * .95 + dt * 1000 * .05;
        if (frameN > 90 && frameAvg > 26 && quality === 2){ quality = 1; post = null; }
        else if (frameN > 200 && frameAvg > 30 && quality === 1){ quality = 0; renderer.shadowMap.enabled = false; scene.traverse(function(o){ if (o.material) o.material.needsUpdate = true; }); renderer.setPixelRatio(1); size(); }
      }
      var k = reduce ? 1 : 1 - Math.exp(-dt * 4.5);
      var S;
      if (hero){
        sS += ((AB.storyS || 0) - sS) * k; if (Math.abs((AB.storyS || 0) - sS) < .003) sS = AB.storyS || 0;
        if (!reduce) intro = Math.min(1, intro + dt / 1.8);
        S = storyLevels(sS);
        S.frame *= ease(intro); S.glass *= ease(intro);
      } else {
        S = {frame: V.frame, glass: V.glass, xray: V.xray, gx: V.gx, night: V.night, craneDown: 0};
      }
      builtFrame = S.frame; builtGlass = Math.min(S.glass, S.frame);
      var topped = S.frame > 39.6;

      // floors
      var top = 0, fk = reduce ? 1 : 1 - Math.exp(-dt * 9);
      for (var i = 0; i < FLOORS; i++){
        var F = floors[i];
        var wantF = clamp(S.frame - i, 0, 1), wantG = clamp(builtGlass - i, 0, 1);
        F.fs += (wantF - F.fs) * fk; F.gs += (wantG - F.gs) * fk;
        if (Math.abs(F.fs - wantF) < .002) F.fs = wantF;
        if (Math.abs(F.gs - wantG) < .002) F.gs = wantG;
        F.frame.visible = F.fs > .01; F.frame.scale.y = Math.max(F.fs, .001);
        var gOn = F.gs > .01;
        F.glass.visible = gOn && !(i === pulled && pullT > .25); F.glass.scale.y = Math.max(F.gs, .001);
        F.fins.visible = gOn; F.fins.scale.y = Math.max(F.gs, .001);
        F.ducts.visible = S.xray > .02 && F.fs > .9;
        if (F.fs > .5) top = i + 1;
        var off = i === pulled ? ease(pullT) * F.w * .62 : 0;
        F.g.position.x = pullDir.x * off; F.g.position.z = pullDir.z * off;
        if (F.interior) F.interior.visible = i === pulled && pullT > .05;
      }
      pullT = clamp(pullT + (pulled >= 0 ? dt : -dt) * 2.4, 0, 1);
      if (reduce) pullT = pulled >= 0 ? 1 : 0;
      var topY = BASE + S.frame * FH;
      var coreH = Math.min(S.frame + (topped ? 0 : 2.2), FLOORS + .5) * FH;
      core.scale.y = Math.max(coreH, .01);
      jump.position.y = BASE + coreH - .5; jump.visible = !topped && S.frame > 2;
      risers.children.forEach(function(r){ r.scale.y = Math.max(coreH, .01); });
      var sw = floorW(Math.max(0, Math.floor(S.frame) - 1)) + .9;
      screen.visible = !topped && S.frame > 3;
      scrPanels.forEach(function(p, n){ p.scale.x = sw; var a = n * Math.PI / 2; p.position.set(Math.sin(a) * sw / 2, topY - .9, Math.cos(a) * sw / 2); });
      if (screen.visible) brand.repeat.set(sw / 3.2, 1);
      crown.visible = topped || crown.scale.y > .01;
      crown.scale.y += ((topped ? 1 : .001) - crown.scale.y) * (reduce ? 1 : 1 - Math.exp(-dt * 3));
      crown.position.y = BASE + FLOORS * FH;

      // x-ray (services) and ground x-ray (foundations)
      var x = S.xray;
      glassMat.opacity = 1 - x * .86; glassMat.depthWrite = x < .05;
      coreMat.opacity = 1 - x * .7; coreMat.depthWrite = x < .05;
      finMat.transparent = x > .01; finMat.opacity = 1 - x * .7;
      concrete.transparent = x > .01; concrete.opacity = 1 - x * .45;
      mepMats.forEach(function(m){ m.opacity = x * .95; });
      liftMat.opacity = x;
      risers.visible = x > .02;
      lifts.forEach(function(l, n){ l.visible = x > .02; var span = Math.max(coreH - 1.4, 1); var ph = reduce ? .4 + n * .3 : (Math.sin(t * (.32 + n * .11) + n * 2) * .5 + .5); l.position.y = BASE + .5 + ph * span; });
      var gx = S.gx;
      below.visible = gx > .01;
      plotMat.transparent = gx > .01; plotMat.opacity = 1 - gx * .78; plotMat.depthWrite = gx < .02;
      edgeMat.opacity = gx;
      raftMat.emissiveIntensity = .12 + gx * .3; raftMat.transparent = gx > .01; raftMat.opacity = 1 - gx * .55; raftMat.depthWrite = gx < .5;

      // crane: climbs with the frame, works a pick-and-place cycle, comes down at top-out
      var H = topY + 7.2;
      var down2 = S.craneDown;
      crane.visible = down2 < .999 && !(topped && !hero);
      crane.position.y = -down2 * (H + 3);
      mast.scale.y = H; lat.repeat.set(1, H / 1.1); head.position.y = H;
      hoist.visible = !topped;
      hMast.scale.y = Math.max(topY - .2, .5); latHoist.repeat.set(1, Math.max(topY, 1) / .55);
      cage.position.y = reduce ? topY * .4 : (Math.sin(t * .3) * .5 + .5) * Math.max(topY - 1.6, 0);
      latJib.repeat.set(JL / .9, 1);
      var drop = new THREE.Vector3(-.8, topY + .25, 1.4).sub(M), pick = LAY.clone().setY(1.0).sub(M);
      var aD = Math.atan2(drop.z, drop.x), rD = Math.hypot(drop.x, drop.z), aP = Math.atan2(pick.z, pick.x), rP = Math.hypot(pick.x, pick.z);
      var hookTop = H - 1.2, ang, rad, hy, loadOn, cyc = 11;
      if (V && V.hang){
        ang = aD + Math.sin(t * .5) * .05; rad = rD; hy = topY + 2.6 + Math.sin(t * 1.1) * .15; loadOn = 'slab';
      } else if (reduce){
        ang = aD; rad = rD; hy = topY + 2.2; loadOn = 'form';
      } else {
        var ph2 = (t % cyc) / cyc, cnum = Math.floor(t / cyc);
        loadOn = LOADS[cnum % 3];
        if (ph2 < .14){ ang = aP; rad = rP; hy = lerp(hookTop, 1.2, sm(ph2 / .14)); }
        else if (ph2 < .28){ ang = aP; rad = rP; hy = lerp(1.2, H - 2.4, sm((ph2 - .14) / .14)); }
        else if (ph2 < .55){ var u = sm((ph2 - .28) / .27); ang = lerp(aP, aD, u); rad = lerp(rP, rD, u); hy = H - 2.4; }
        else if (ph2 < .68){ ang = aD; rad = rD; hy = lerp(H - 2.4, topY + 1.15, sm((ph2 - .55) / .13)); }
        else if (ph2 < .78){ ang = aD; rad = rD; hy = topY + 1.15; }
        else { var u2 = sm((ph2 - .78) / .22); ang = lerp(aD, aP, u2); rad = lerp(rD, rP, u2); hy = lerp(topY + 1.15, hookTop, u2); }
        if (ph2 > .74 || ph2 < .1) loadOn = null;
      }
      head.rotation.y = -ang;
      trolley.position.x = clamp(rad, 2, JL - .6);
      var hookLocal = hy - H; hook.position.y = hookLocal; cable.scale.y = Math.max(-hookLocal + .55, .1);
      Object.keys(loads).forEach(function(kk){ loads[kk].visible = kk === loadOn; });
      slings.visible = !!loadOn;
      var blink = reduce ? 1 : (Math.sin(t * 4) > 0 ? 1 : .15);
      tipBeacon.material.opacity = apexBeacon.material.opacity = blink * (.5 + S.night * .5);
      crownBeacon.material.opacity = blink;

      // time of day
      var n = S.night, a1 = clamp(n / .55, 0, 1), a2 = clamp((n - .55) / .45, 0, 1);
      function tri(arr, out){ return n < .55 ? lerpCol(out, arr[0], arr[1], a1) : lerpCol(out, arr[1], arr[2], a2); }
      tri(P.top, skyU.cTop.value); tri(P.mid, skyU.cMid.value); tri(P.hor, skyU.cHor.value); tri(P.sun, skyU.cSun.value);
      tri(P.fog, scene.fog.color); scene.fog.far = lerp(430, 950, sm((n - .3) / .6)); scene.fog.near = lerp(60, 140, n);
      skyU.night.value = sm((n - .5) / .5);
      sunVec(lerp(.105, -.14, n), skyU.sunDir.value);
      sunVec(Math.max(lerp(.2, .05, n), .05), sunTmp);
      sunL.position.copy(sunL.target.position).addScaledVector(sunTmp, 150);
      sunL.color.copy(lerpCol(cNow.sun, C.sunA, C.sunB, n)); sunL.intensity = 2.5 * Math.pow(1 - n, 1.6) + .08;
      hemi.color.copy(lerpCol(cNow.hs, C.hsA, C.hsB, n)); hemi.groundColor.copy(lerpCol(cNow.hg, C.hgA, C.hgB, n)); hemi.intensity = lerp(.75, .5, n);
      moon.intensity = lerp(.08, .55, n);
      glassMat.emissiveIntensity = lerp(.18, 1.7, sm(n * 1.2)) + x * .6;
      glassMat.envMapIntensity = lerp(1.2, .35, n);
      cityMat.emissiveIntensity = lerp(.05, 1.5, sm((n - .15) / .7));
      gold.emissiveIntensity = topped ? lerp(.05, .65, n) : 0;
      lantern.material.emissiveIntensity = lerp(.2, 2.2, n);
      crownGlow.material.opacity = topped ? n * .55 : 0;
      var fl = sm((n - .35) / .4);
      floodSprites.forEach(function(s2){ s2.material.opacity = fl; });
      flood.material.opacity = fl * .9;

      // camera
      var T = topY, yaw, dist, cy, ty, fov;
      if (hero && !reduce){
        var si = Math.min(Math.floor(clamp(sS, 0, 4.999)), 4), sf = sm(sS - si), A = KEYS[si], B = KEYS[si + 1];
        yaw = lerp(A.yaw, B.yaw, sf); dist = lerp(A.dist, B.dist, sf);
        cy = lerp(A.cy[0] + A.cy[1] * T, B.cy[0] + B.cy[1] * T, sf); ty = lerp(A.ty[0] + A.ty[1] * T, B.ty[0] + B.ty[1] * T, sf);
        fov = lerp(A.fov, B.fov, sf);
        var ii = ease(intro); dist += (1 - ii) * 18; cy += (1 - ii) * 6; yaw -= (1 - ii) * .35;
        yaw += Math.sin(t * .12) * .04;
      } else if (hero){
        yaw = .8; dist = 46 + T * .9; cy = 6 + T * .55; ty = 3 + T * .5; fov = 36;
      } else {
        yaw = V.yaw + (reduce ? 0 : t * V.spin); dist = V.dist; cy = V.cy; ty = V.ty; fov = 36;
      }
      if (camera.aspect < 1.05){ dist *= 1.32; fov += 10; }
      userYaw += (userYawT - userYaw) * (reduce ? 1 : 1 - Math.exp(-dt * 7));
      yaw += userYaw;
      camPos.set(Math.sin(yaw) * dist, Math.max(cy, 1.5), Math.cos(yaw) * dist);
      camTgt.set(0, ty, 0);
      if (first){ camera.position.copy(camPos); first = false; } else camera.position.lerp(camPos, reduce ? 1 : 1 - Math.exp(-dt * 6));
      camera.lookAt(camTgt);
      if (Math.abs(camera.fov - fov) > .01){ camera.fov = fov; camera.updateProjectionMatrix(); }
      sky.position.copy(camera.position);
      if (post) post.mat.uniforms.time.value = reduce ? 0 : (t % 10);

      // hover pick + tag (after camera update)
      tower.updateMatrixWorld();
      if (lastPointer && !dragging){ var hv = pickAt(lastPointer.x, lastPointer.y); if (hv !== hover){ hover = hv; } stage.classList.toggle('is-pointing', hover >= 0); }
      if (hover >= builtFrame) hover = -1;
      var showI = hover >= 0 ? hover : pulled;
      if (showI >= 0){
        var HF = floors[showI];
        hi.visible = hiFill.visible = true;
        hi.position.set(HF.g.position.x, HF.g.position.y + FH / 2, HF.g.position.z); hi.scale.set(HF.w + .6, FH + .04, HF.w + .6);
        hiFill.position.copy(hi.position); hiFill.scale.copy(hi.scale);
        showTag(showI); placeTag(showI);
      } else { hi.visible = hiFill.visible = false; showTag(-1); }

      if (post){
        renderer.setRenderTarget(post.rt); renderer.render(scene, camera);
        renderer.setRenderTarget(null); renderer.render(post.scene, post.cam);
      } else renderer.render(scene, camera);

      // keep animating while anything moves
      var settling = Math.abs(((AB.storyS || 0) - sS)) > .0005 || Math.abs(userYawT - userYaw) > .0005 || intro < 1 || (pullT > 0 && pullT < 1);
      if (!reduce || settling) wake();
    }
    function wake(){ if (!running && visible && !document.hidden){ running = true; requestAnimationFrame(frame); } }

    size();
    if (window.ResizeObserver) new ResizeObserver(size).observe(canvas); else window.addEventListener('resize', size);
    if (window.IntersectionObserver) new IntersectionObserver(function(en){ visible = en[0].isIntersecting; if (visible){ last = performance.now(); wake(); } }, {rootMargin: '80px'}).observe(canvas);
    document.addEventListener('visibilitychange', function(){ if (!document.hidden){ last = performance.now(); wake(); } });
    window.addEventListener('scroll', wake, {passive: true});
    wake();
    return {pull: AB.pullFloor};
  }

  function boot(){
    var canvases = document.querySelectorAll('canvas[data-scene]');
    if (!canvases.length) return;
    var ok = !!window.THREE && hasWebGL();
    canvases.forEach(function(c){
      if (!ok){ c.parentElement.classList.add('no-webgl'); document.documentElement.classList.add('no-webgl'); return; }
      try { Tower(c); }
      catch (err) { AB.sceneError = String(err && err.stack || err); c.parentElement.classList.add('no-webgl'); document.documentElement.classList.add('no-webgl'); }
    });
  }
  // build after the first paint so the page (and loader) never wait on WebGL setup
  function later(){ requestAnimationFrame(function(){ setTimeout(boot, 0); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', later); else later();
})();
