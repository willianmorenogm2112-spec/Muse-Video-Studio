/* stage3d.js — Palco 3D Toon Real (Three.js + WebGL2) para Studio V4 Ultra.
 * Expõe window.Stage3D. Renderiza cenários e anatomia 3D com Toon Shader + Outline invertido
 * determinísticos frame a frame (window.seek(t)), compositados perfeitamente com Canvas 2D.
 */
(function (root) {
  'use strict';
  const M = root.M || (typeof require !== 'undefined' ? require('./motion.js') : null);

  let renderer = null;
  let glCanvas = null;
  let curW = 1080;
  let curH = 1920;
  let toonGrad3 = null;
  let outlineMats = {};
  const scenePool = {};

  function getTHREE() {
    return root.THREE || null;
  }

  function ensureRenderer(W, H) {
    const THREE = getTHREE();
    if (!THREE || typeof document === 'undefined') return null;
    if (!renderer) {
      glCanvas = document.createElement('canvas');
      glCanvas.width = W;
      glCanvas.height = H;
      renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
      });
      renderer.setPixelRatio(1);
      renderer.setSize(W, H, false);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (THREE.NoToneMapping !== undefined) renderer.toneMapping = THREE.NoToneMapping;
      curW = W;
      curH = H;
    } else if (curW !== W || curH !== H) {
      curW = W;
      curH = H;
      renderer.setSize(W, H, false);
    }
    return renderer;
  }

  function getToonGradient(THREE) {
    if (toonGrad3) return toonGrad3;
    // Mapa de 4 bandas nítidas para cel-shading limpo tipo animação 2D
    const data = new Uint8Array([86, 152, 224, 255]);
    const tex = new THREE.DataTexture(data, 4, 1, THREE.RedFormat || THREE.LuminanceFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    toonGrad3 = tex;
    return tex;
  }

  function getOutlineMat(THREE, color = '#1d1b2e') {
    if (outlineMats[color]) return outlineMats[color];
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.BackSide
    });
    outlineMats[color] = mat;
    return mat;
  }

  function makeToonMat(color, opts = {}) {
    const THREE = getTHREE();
    return new THREE.MeshToonMaterial({
      color,
      gradientMap: getToonGradient(THREE),
      emissive: opts.emissive || '#000000',
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      transparent: !!opts.transparent,
      opacity: opts.opacity ?? 1,
      map: opts.map || null,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
    });
  }

  function addToonMesh(parent, geo, color, opts = {}) {
    const THREE = getTHREE();
    const mat = opts.material || makeToonMat(color, opts);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = opts.receiveShadow !== false;
    if (opts.outline !== false) {
      const thick = opts.outlineScale ?? 1.045;
      const outMesh = new THREE.Mesh(geo, getOutlineMat(THREE, opts.outlineColor || '#1d1b2e'));
      outMesh.scale.setScalar(thick);
      mesh.add(outMesh);
    }
    if (opts.pos) mesh.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
    if (opts.rot) mesh.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
    if (opts.scale) {
      if (Array.isArray(opts.scale)) mesh.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
      else mesh.scale.setScalar(opts.scale);
    }
    parent.add(mesh);
    return mesh;
  }

  function makeCheckerTex(colA = '#f8fafc', colB = '#164e63', cells = 8) {
    const THREE = getTHREE();
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const step = 512 / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        g.fillStyle = (x + y) % 2 === 0 ? colA : colB;
        g.fillRect(x * step, y * step, step + 1, step + 1);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 8);
    return tex;
  }

  function makeSignTex(label = 'GELATO 24H', bg = '#090d1e', accent = '#f43f5e', textCol = '#fef08a') {
    const THREE = getTHREE();
    const c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = accent;
    g.lineWidth = 14;
    g.strokeRect(10, 10, c.width - 20, c.height - 20);
    g.font = '900 58px "Archivo Black", "Montserrat", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = textCol;
    g.fillText(label, c.width * 0.5, c.height * 0.52);
    const tex = new THREE.CanvasTexture(c);
    return tex;
  }

  function baseSceneRig(THREE, opts = {}) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(opts.bg || '#081b33');
    if (opts.fogColor) {
      scene.fog = new THREE.Fog(opts.fogColor, opts.fogNear ?? 14, opts.fogFar ?? 38);
    }
    const amb = new THREE.AmbientLight(opts.ambientColor || '#bae6fd', opts.ambientInt ?? 0.65);
    scene.add(amb);

    const key = new THREE.DirectionalLight(opts.keyColor || '#fffbeb', opts.keyInt ?? 1.35);
    key.position.set(opts.keyPos?.[0] ?? -4, opts.keyPos?.[1] ?? 9, opts.keyPos?.[2] ?? 7);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);

    const rim = new THREE.DirectionalLight(opts.rimColor || '#38bdf8', opts.rimInt ?? 0.85);
    rim.position.set(6, 5, -6);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(opts.fov ?? 44, curW / curH, 0.1, 120);
    camera.position.set(0, 2.6, 9.2);
    camera.lookAt(0, 1.5, 0);

    return { scene, camera, amb, key, rim, refs: {} };
  }

  // =========================================================================
  // PRESET 3D #1: Cabine de Avião em Perspectiva Real (Fileiras, Janelas, Nuvens)
  // =========================================================================
  function buildAirplaneCabin3D(THREE) {
    const ctx = baseSceneRig(THREE, { bg: '#0b1b3a', fogColor: '#0c234a', fogNear: 12, fogFar: 32, keyColor: '#e0f2fe', keyInt: 1.25, rimColor: '#38bdf8' });
    const { scene, refs } = ctx;

    // Piso do corredor em perspectiva real
    const floorTex = makeCheckerTex('#1e293b', '#334155', 4);
    floorTex.repeat.set(3, 14);
    addToonMesh(scene, new THREE.PlaneGeometry(14, 34), '#334155', {
      material: makeToonMat('#475569', { map: floorTex }),
      rot: [-Math.PI / 2, 0, 0], pos: [0, 0, -4], outline: false
    });
    // Faixa luminosa central do corredor
    const aisleGlowMat = makeToonMat('#38bdf8', { emissive: '#22d3ee', emissiveIntensity: 0.7 });
    addToonMesh(scene, new THREE.BoxGeometry(0.14, 0.03, 30), '#38bdf8', { material: aisleGlowMat, pos: [-0.9, 0.02, -4], outline: false });
    addToonMesh(scene, new THREE.BoxGeometry(0.14, 0.03, 30), '#38bdf8', { material: aisleGlowMat, pos: [0.9, 0.02, -4], outline: false });
    refs.aisleGlowMat = aisleGlowMat;

    // Casco cilíndrico superior da cabine + luzes laterais
    const shell = addToonMesh(scene, new THREE.CylinderGeometry(5.4, 5.4, 32, 24, 1, true, Math.PI * 0.12, Math.PI * 0.76), '#e2e8f0', {
      material: makeToonMat('#cbd5e1', { doubleSide: true }),
      rot: [Math.PI / 2, 0, Math.PI * 0.5], pos: [0, 1.5, -4], outline: false, castShadow: false
    });
    refs.shell = shell;

    // Costelas estruturais e bagageiros superiores
    for (let z = 6; z >= -16; z -= 3.2) {
      addToonMesh(scene, new THREE.TorusGeometry(4.95, 0.14, 8, 28, Math.PI * 1.1), '#94a3b8', {
        pos: [0, 1.5, z], rot: [0, 0, -Math.PI * 0.05], outlineScale: 1.03
      });
      // Bagageiro esquerdo e direito
      addToonMesh(scene, new THREE.BoxGeometry(1.5, 0.95, 2.8), '#f1f5f9', { pos: [-3.3, 4.1, z], rot: [0, 0, -0.28], outlineScale: 1.03 });
      addToonMesh(scene, new THREE.BoxGeometry(1.5, 0.95, 2.8), '#f1f5f9', { pos: [3.3, 4.1, z], rot: [0, 0, 0.28], outlineScale: 1.03 });
    }

    // Fileiras de assentos azuis em profundidade 3D
    const seatGeo = new THREE.BoxGeometry(1.45, 0.55, 1.25);
    const backGeo = new THREE.BoxGeometry(1.42, 2.15, 0.38);
    const armGeo = new THREE.BoxGeometry(0.18, 0.45, 1.1);
    for (let z = 3.5; z >= -15; z -= 2.8) {
      [-2.35, 2.35].forEach((sx) => {
        const gSeat = new THREE.Group();
        gSeat.position.set(sx, 0, z);
        addToonMesh(gSeat, seatGeo, '#0284c7', { pos: [0, 0.85, 0], outlineScale: 1.04 });
        addToonMesh(gSeat, backGeo, '#0369a1', { pos: [0, 1.95, -0.48], rot: [0.12, 0, 0], outlineScale: 1.04 });
        addToonMesh(gSeat, new THREE.BoxGeometry(0.95, 0.42, 0.24), '#f8fafc', { pos: [0, 2.75, -0.28], rot: [0.12, 0, 0], outlineScale: 1.04 });
        addToonMesh(gSeat, armGeo, '#1e293b', { pos: [sx < 0 ? 0.76 : -0.76, 1.25, 0], outlineScale: 1.05 });
        scene.add(gSeat);
      });
    }

    // Janelas ovais luminosas com nuvens 3D ao fundo
    const winMat = makeToonMat('#7dd3fc', { emissive: '#38bdf8', emissiveIntensity: 0.55 });
    refs.winMat = winMat;
    refs.clouds = [];
    for (let z = 4; z >= -14; z -= 3.0) {
      [-4.65, 4.65].forEach((wx) => {
        addToonMesh(scene, new THREE.CylinderGeometry(0.55, 0.55, 0.16, 16), '#f8fafc', {
          pos: [wx, 2.55, z], rot: [0, 0, Math.PI / 2], scale: [1.3, 1, 0.88]
        });
        addToonMesh(scene, new THREE.CylinderGeometry(0.42, 0.42, 0.20, 16), '#7dd3fc', {
          material: winMat, pos: [wx + (wx < 0 ? 0.04 : -0.04), 2.55, z], rot: [0, 0, Math.PI / 2], scale: [1.22, 1, 0.82], outline: false
        });
      });
    }
    // Nuvens 3D passando fora da janela da cabine
    for (let i = 0; i < 8; i++) {
      const cg = new THREE.Group();
      addToonMesh(cg, new THREE.SphereGeometry(1.1, 12, 10), '#ffffff', { material: makeToonMat('#f8fafc', { emissive: '#bae6fd', emissiveIntensity: 0.25 }), outlineScale: 1.03 });
      addToonMesh(cg, new THREE.SphereGeometry(0.8, 12, 10), '#ffffff', { pos: [0.9, -0.15, 0.2], material: makeToonMat('#f8fafc'), outlineScale: 1.03 });
      cg.position.set(i % 2 === 0 ? -8.5 : 8.5, 2.4 + (i % 3) * 0.9, -2 - i * 3.5);
      scene.add(cg);
      refs.clouds.push(cg);
    }

    // Estrobo vermelho opcional de alerta
    const redLight = new THREE.PointLight('#ef4444', 0, 22);
    redLight.position.set(0, 4.5, 1.5);
    scene.add(redLight);
    refs.redLight = redLight;

    // Partículas 3D flutuantes de fluxo de ar na cabine (profundidade viva a 60 FPS)
    refs.cabinMotes = [];
    const moteMat = makeToonMat('#bae6fd', { emissive: '#38bdf8', emissiveIntensity: 0.65, transparent: true, opacity: 0.55 });
    for (let i = 0; i < 18; i++) {
      const m = addToonMesh(scene, new THREE.SphereGeometry(0.065 + (i % 3) * 0.025, 8, 6), '#bae6fd', {
        material: moteMat, outline: false, castShadow: false
      });
      m.position.set(((i * 37) % 100) / 100 * 5.2 - 2.6, 0.9 + ((i * 53) % 100) / 100 * 3.2, 5.5 - (i % 9) * 1.8);
      refs.cabinMotes.push(m);
    }

    return ctx;
  }

  // =========================================================================
  // PRESET 3D #2: Anatomia 3D do Ouvido, Tímpano, Ossículos & Trompa de Eustáquio
  // =========================================================================
  function buildEarAnatomy3D(THREE) {
    const ctx = baseSceneRig(THREE, { bg: '#1e0818', fogColor: '#2c0a21', fogNear: 12, fogFar: 30, keyColor: '#ffe4e6', keyInt: 1.35, rimColor: '#38bdf8' });
    const { scene, refs } = ctx;

    // Túnel do Canal Auditivo em 3D (visível como orelha externa + tubo curvo em corte)
    const canalPts = [
      new THREE.Vector3(-4.8, 0.5, 0.4),
      new THREE.Vector3(-2.8, 0.35, 0.2),
      new THREE.Vector3(-0.9, 0.2, 0.0),
      new THREE.Vector3(0.4, 0.2, 0.0)
    ];
    const canalCurve = new THREE.CatmullRomCurve3(canalPts);
    const canalGeo = new THREE.TubeGeometry(canalCurve, 32, 1.15, 24, false);
    addToonMesh(scene, canalGeo, '#fda4af', {
      material: makeToonMat('#fb7185', { transparent: true, opacity: 0.45, doubleSide: true }),
      outlineScale: 1.03
    });
    // Anel externo (Pavilhão Auricular estilizado 3D na entrada esquerda)
    addToonMesh(scene, new THREE.TorusGeometry(1.55, 0.42, 14, 28, Math.PI * 1.45), '#fca5a5', {
      pos: [-4.9, 0.55, 0.4], rot: [0.1, 0.9, -0.4], outlineScale: 1.04
    });

    // TÍMPANO 3D (Membrana elástica que estufa para dentro ou para fora conforme ΔP)
    const drumGroup = new THREE.Group();
    drumGroup.position.set(0.45, 0.22, 0);
    drumGroup.rotation.y = Math.PI / 2;
    const drumGeo = new THREE.SphereGeometry(1.18, 28, 24);
    const drumMat = makeToonMat('#f472b6', { emissive: '#38bdf8', emissiveIntensity: 0.25, transparent: true, opacity: 0.88 });
    const drumMesh = addToonMesh(drumGroup, drumGeo, '#f472b6', { material: drumMat, scale: [1, 1, 0.24], outlineColor: '#4c0519', outlineScale: 1.05 });
    // Anel timpânico fibroso
    addToonMesh(drumGroup, new THREE.TorusGeometry(1.18, 0.13, 12, 32), '#fef08a', { outlineScale: 1.04 });
    scene.add(drumGroup);
    refs.drumGroup = drumGroup;
    refs.drumMesh = drumMesh;
    refs.drumMat = drumMat;

    // Câmara da Orelha Média (atrás do tímpano)
    const chamberMat = makeToonMat('#4c0519', { transparent: true, opacity: 0.52, doubleSide: true });
    addToonMesh(scene, new THREE.SphereGeometry(2.15, 22, 18), '#4c0519', {
      material: chamberMat, pos: [1.9, 0.35, -0.2], scale: [1.15, 0.95, 0.9], outline: false
    });

    // OSSÍCULOS 3D (Martelo, Bigorna, Estribo acoplados atrás do tímpano)
    const ossGroup = new THREE.Group();
    ossGroup.position.set(1.05, 0.42, 0);
    addToonMesh(ossGroup, new THREE.CylinderGeometry(0.11, 0.08, 1.05, 10), '#fef9c3', { pos: [-0.25, 0.1, 0], rot: [0, 0, -0.45] });
    addToonMesh(ossGroup, new THREE.SphereGeometry(0.24, 12, 10), '#fde047', { pos: [0.22, 0.45, 0] });
    addToonMesh(ossGroup, new THREE.CylinderGeometry(0.08, 0.08, 0.85, 10), '#fef08a', { pos: [0.68, 0.15, 0], rot: [0, 0, 0.85] });
    addToonMesh(ossGroup, new THREE.TorusGeometry(0.26, 0.07, 8, 16), '#facc15', { pos: [1.18, -0.1, 0], rot: [0, Math.PI / 2, 0] });
    // Cóclea em espiral 3D (caracol estilizado super reconhecível)
    const cochMat = makeToonMat('#22d3ee', { emissive: '#0284c7', emissiveIntensity: 0.35 });
    for (let s = 0; s < 5; s++) {
      const r = 0.72 - s * 0.11;
      addToonMesh(scene, new THREE.TorusGeometry(r, 0.18 - s * 0.02, 12, 24), '#22d3ee', {
        material: cochMat, pos: [3.25, 0.2 + s * 0.12, -0.2 + s * 0.08], rot: [0.4, 0.3, s * 0.7]
      });
    }
    scene.add(ossGroup);
    refs.ossGroup = ossGroup;

    // TROMPA DE EUSTÁQUIO 3D (Tubo inclinado para a garganta que abre/fecha)
    const tubeGroup = new THREE.Group();
    tubeGroup.position.set(1.75, -1.55, 0);
    tubeGroup.rotation.z = -0.62;
    const eustMat = makeToonMat('#fb7185', { transparent: true, opacity: 0.78, doubleSide: true });
    const eustMesh = addToonMesh(tubeGroup, new THREE.CylinderGeometry(0.55, 0.38, 2.8, 20, 1, true), '#fb7185', {
      material: eustMat, outlineScale: 1.04
    });
    scene.add(tubeGroup);
    refs.tubeGroup = tubeGroup;
    refs.eustMesh = eustMesh;

    // Bolhas de ar equalizando quando Trompa abre
    refs.airBubbles = [];
    const bMat = makeToonMat('#67e8f9', { emissive: '#22d3ee', emissiveIntensity: 0.7 });
    for (let i = 0; i < 8; i++) {
      const bm = addToonMesh(scene, new THREE.SphereGeometry(0.16, 10, 8), '#67e8f9', { material: bMat, outlineScale: 1.04 });
      scene.add(bm);
      refs.airBubbles.push(bm);
    }

    // Ondas de pressão externas entrando pelo canal
    refs.pWaves = [];
    const wMat = makeToonMat('#ef4444', { emissive: '#ef4444', emissiveIntensity: 0.6, transparent: true, opacity: 0.75 });
    for (let i = 0; i < 4; i++) {
      const wm = addToonMesh(scene, new THREE.TorusGeometry(0.68, 0.06, 8, 24), '#ef4444', {
        material: wMat, rot: [0, Math.PI / 2, 0], outline: false
      });
      refs.pWaves.push(wm);
    }

    // Parede biológica orgânica ao fundo + arcos cavernosos do osso temporal (zero vazio chapado!)
    const tissueTex = makeCheckerTex('#28081e', '#59143d', 8);
    tissueTex.repeat.set(4, 6);
    refs.tissueTex = tissueTex;
    addToonMesh(scene, new THREE.PlaneGeometry(34, 42), '#3b0a26', {
      material: makeToonMat('#631542', { map: tissueTex }),
      pos: [0.5, 0, -10.2], outline: false, castShadow: false
    });
    refs.earArches = [];
    const archMat = makeToonMat('#7e1645', { emissive: '#be185d', emissiveIntensity: 0.45, transparent: true, opacity: 0.65 });
    for (let i = 0; i < 6; i++) {
      const am = addToonMesh(scene, new THREE.TorusGeometry(4.4 + i * 0.95, 0.22, 10, 32), '#6d133c', {
        material: archMat, pos: [0.5, -0.2, -1.5 - i * 1.35], rot: [0.15 * i, -0.1 * i, i * 0.4], outline: false, castShadow: false
      });
      refs.earArches.push(am);
    }

    // Células biológicas / partículas de pressão flutuando em todo o campo 9:16
    refs.earCells = [];
    const cellMat = makeToonMat('#fb7185', { emissive: '#f43f5e', emissiveIntensity: 0.72, transparent: true, opacity: 0.62 });
    for (let i = 0; i < 24; i++) {
      const cm = addToonMesh(scene, new THREE.SphereGeometry(0.18 + (i % 4) * 0.06, 10, 8), '#fb7185', {
        material: cellMat, outline: false, castShadow: false
      });
      cm.position.set(-4.5 + (i % 8) * 1.35, -5.8 + (i % 7) * 1.9, -3.2 + (i % 4) * 1.3);
      refs.earCells.push(cm);
    }

    return ctx;
  }

  // =========================================================================
  // PRESET 3D #3: Sorveteria 3D com Ponto de Fuga Real
  // =========================================================================
  function buildIceCreamParlor3D(THREE) {
    const ctx = baseSceneRig(THREE, { bg: '#0c2742', fogColor: '#0c2742', fogNear: 16, fogFar: 38, keyColor: '#fef9c3', rimColor: '#38bdf8' });
    const { scene, refs } = ctx;

    const floorTex = makeCheckerTex('#f8fafc', '#164e63', 8);
    addToonMesh(scene, new THREE.PlaneGeometry(24, 24), '#ffffff', {
      material: makeToonMat('#ffffff', { map: floorTex }),
      rot: [-Math.PI / 2, 0, 0], pos: [0, 0, 0], outline: false
    });

    // Parede do fundo com vitrine panorâmica
    addToonMesh(scene, new THREE.BoxGeometry(18, 7.5, 0.4), '#0f3f5c', { pos: [0, 3.75, -6.5], outline: false });
    addToonMesh(scene, new THREE.BoxGeometry(11, 3.8, 0.15), '#7dd3fc', {
      material: makeToonMat('#7dd3fc', { emissive: '#38bdf8', emissiveIntensity: 0.45 }),
      pos: [0, 4.4, -6.22], outlineScale: 1.02
    });
    // Toldo listrado
    for (let i = -5; i <= 5; i++) {
      addToonMesh(scene, new THREE.BoxGeometry(0.95, 0.55, 0.75), i % 2 === 0 ? '#f43f5e' : '#f8fafc', {
        pos: [i * 0.96, 6.2, -5.9], rot: [0.35, 0, 0], outlineScale: 1.02
      });
    }
    // Placa Neon GELATO 24H
    const signTex = makeSignTex('GELATO 24H', '#090d1e', '#f43f5e', '#fef08a');
    addToonMesh(scene, new THREE.BoxGeometry(3.2, 1.0, 0.2), '#090d1e', {
      material: new THREE.MeshBasicMaterial({ map: signTex }),
      pos: [2.8, 1.9, -6.1], outlineColor: '#f43f5e', outlineScale: 1.04
    });

    // Balcão retrô esquerdo com potes de sorvete
    addToonMesh(scene, new THREE.BoxGeometry(3.4, 1.65, 1.8), '#f43f5e', { pos: [-3.4, 0.82, -2.2] });
    addToonMesh(scene, new THREE.BoxGeometry(3.6, 0.18, 2.0), '#f8fafc', { pos: [-3.4, 1.72, -2.2] });
    ['#f9a8d4', '#67e8f9', '#fef08a'].forEach((col, i) => {
      addToonMesh(scene, new THREE.SphereGeometry(0.32, 12, 10), col, { pos: [-4.2 + i * 0.8, 2.05, -2.2] });
    });

    // Banqueta direita
    addToonMesh(scene, new THREE.CylinderGeometry(0.12, 0.14, 1.2, 10), '#cbd5e1', { pos: [3.2, 0.6, -2.4] });
    addToonMesh(scene, new THREE.CylinderGeometry(0.65, 0.62, 0.25, 16), '#f43f5e', { pos: [3.2, 1.28, -2.4] });
    refs.sign = true;

    return ctx;
  }

  // =========================================================================
  // PRESET 3D #4: Anatomia 3D do Palato, Língua, Artérias e Nervo Trigêmeo
  // =========================================================================
  function buildPalateAnatomy3D(THREE) {
    const ctx = baseSceneRig(THREE, { bg: '#160724', fogColor: '#1e0b36', fogNear: 12, fogFar: 28, keyColor: '#fecdd3', rimColor: '#22d3ee' });
    const { scene, refs } = ctx;

    // Perfil de crânio translúcido 3D enquadrando a explicação
    addToonMesh(scene, new THREE.SphereGeometry(3.5, 24, 20), '#1e293b', {
      material: makeToonMat('#312e81', { transparent: true, opacity: 0.34, doubleSide: true }),
      pos: [0, 1.8, -1.6], scale: [1.05, 1.15, 0.72], outlineColor: '#67e8f9', outlineScale: 1.02
    });

    // Céu da boca (arcada palatina + fileira curva de dentes 3D)
    addToonMesh(scene, new THREE.CylinderGeometry(2.1, 2.3, 0.55, 20, 1, false, 0, Math.PI), '#fb7185', {
      pos: [0, 0.9, 0.2], rot: [0, 0, Math.PI / 2], scale: [1, 1.3, 1]
    });
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.24;
      addToonMesh(scene, new THREE.BoxGeometry(0.36, 0.48, 0.32), '#f8fafc', {
        pos: [Math.sin(a) * 1.95, 0.45, Math.cos(a) * 1.15]
      });
    }

    // Língua 3D articulada que sobe até encostar no palato
    const tongueMat = makeToonMat('#fb7185', { emissive: '#fb923c', emissiveIntensity: 0.15 });
    const tongue = addToonMesh(scene, new THREE.SphereGeometry(1.45, 20, 16), '#fb7185', {
      material: tongueMat, pos: [0, -1.3, 0.3], scale: [1.15, 0.72, 1.45]
    });
    refs.tongue = tongue;
    refs.tongueMat = tongueMat;

    // Artérias palatinas 3D pulsantes esquerda e direita
    const artMat = makeToonMat('#fb7185', { emissive: '#ef4444', emissiveIntensity: 0.35 });
    const artL = addToonMesh(scene, new THREE.CylinderGeometry(0.22, 0.22, 3.2, 14), '#fb7185', {
      material: artMat, pos: [-1.5, 2.2, 0.1], rot: [0, 0, -0.35]
    });
    const artR = addToonMesh(scene, new THREE.CylinderGeometry(0.22, 0.22, 3.2, 14), '#fb7185', {
      material: artMat, pos: [1.5, 2.2, 0.1], rot: [0, 0, 0.35]
    });
    refs.artL = artL;
    refs.artR = artR;
    refs.artMat = artMat;

    // Cérebro Toon 3D no topo + ramo trigêmeo brilhante
    const brainMat = makeToonMat('#f472b6', { emissive: '#a855f7', emissiveIntensity: 0.35 });
    const brain = new THREE.Group();
    brain.position.set(0, 3.9, -0.4);
    addToonMesh(brain, new THREE.SphereGeometry(1.15, 16, 14), '#f472b6', { material: brainMat, pos: [-0.55, 0, 0], scale: [1.0, 0.88, 1.2] });
    addToonMesh(brain, new THREE.SphereGeometry(1.15, 16, 14), '#f472b6', { material: brainMat, pos: [0.55, 0, 0], scale: [1.0, 0.88, 1.2] });
    scene.add(brain);
    refs.brain = brain;
    refs.brainMat = brainMat;

    // Pulso neural subindo do palato -> gânglio -> testa
    const nerveMat = makeToonMat('#22d3ee', { emissive: '#22d3ee', emissiveIntensity: 0.85 });
    addToonMesh(scene, new THREE.CylinderGeometry(0.08, 0.08, 2.8, 10), '#a855f7', {
      material: makeToonMat('#a855f7', { emissive: '#c084fc', emissiveIntensity: 0.6 }),
      pos: [0, 2.2, 0.5]
    });
    const pulseSphere = addToonMesh(scene, new THREE.SphereGeometry(0.24, 12, 10), '#22d3ee', {
      material: nerveMat, pos: [0, 1.1, 0.55]
    });
    refs.pulseSphere = pulseSphere;

    return ctx;
  }

  // =========================================================================
  // PRESET 3D #5: Quarto / Rua 3D Genérico Reutilizável
  // =========================================================================
  function buildBedroom3D(THREE) {
    const ctx = baseSceneRig(THREE, { bg: '#0b1126', fogColor: '#0b1126', fogNear: 14, fogFar: 34, keyColor: '#bae6fd', rimColor: '#6366f1' });
    const { scene } = ctx;
    const floorTex = makeCheckerTex('#3b271c', '#4a3224', 6);
    addToonMesh(scene, new THREE.PlaneGeometry(22, 22), '#4a3224', {
      material: makeToonMat('#5c3d2e', { map: floorTex }),
      rot: [-Math.PI / 2, 0, 0], pos: [0, 0, 0], outline: false
    });
    addToonMesh(scene, new THREE.BoxGeometry(18, 8, 0.4), '#1e293b', { pos: [0, 4, -6], outline: false });
    addToonMesh(scene, new THREE.BoxGeometry(4.2, 1.0, 2.8), '#38bdf8', { pos: [-3.4, 0.6, -2.5] });
    addToonMesh(scene, new THREE.BoxGeometry(1.1, 0.45, 2.2), '#f8fafc', { pos: [-4.7, 1.25, -2.5] });
    addToonMesh(scene, new THREE.BoxGeometry(3.2, 2.6, 0.2), '#0ea5e9', {
      material: makeToonMat('#0284c7', { emissive: '#38bdf8', emissiveIntensity: 0.5 }),
      pos: [0.5, 4.2, -5.75]
    });
    return ctx;
  }

  function getOrBuildScene(preset) {
    const THREE = getTHREE();
    if (!THREE) return null;
    if (scenePool[preset]) return scenePool[preset];
    let built;
    if (preset === 'airplaneCabin3D') built = buildAirplaneCabin3D(THREE);
    else if (preset === 'earAnatomy3D') built = buildEarAnatomy3D(THREE);
    else if (preset === 'iceCreamParlor3D') built = buildIceCreamParlor3D(THREE);
    else if (preset === 'palateAnatomy3D') built = buildPalateAnatomy3D(THREE);
    else built = buildBedroom3D(THREE);
    scenePool[preset] = built;
    return built;
  }

  function updatePresetState(preset, ctx, T, opts = {}) {
    const { refs } = ctx;
    if (preset === 'airplaneCabin3D') {
      const redAlert = M.clamp(opts.redAlert ?? 0, 0, 1);
      if (refs.redLight) refs.redLight.intensity = redAlert * (1.2 + Math.sin(T * 12) * 0.9);
      if (ctx.rim) {
        ctx.rim.position.set(Math.sin(T * 1.45) * 6.5, 4.8 + Math.cos(T * 1.1) * 1.2, -5.5);
      }
      if (refs.winMat) {
        refs.winMat.emissiveIntensity = 0.50 + 0.18 * Math.sin(T * 3.8);
      }
      if (refs.aisleGlowMat) {
        refs.aisleGlowMat.color.set(redAlert > 0.4 ? '#ef4444' : '#38bdf8');
        refs.aisleGlowMat.emissive.set(redAlert > 0.4 ? '#ef4444' : '#22d3ee');
        refs.aisleGlowMat.emissiveIntensity = 0.65 + 0.25 * Math.sin(T * (redAlert > 0.4 ? 11 : 4.2));
      }
      if (refs.cabinMotes) {
        for (let i = 0; i < refs.cabinMotes.length; i++) {
          const m = refs.cabinMotes[i];
          const ph = (T * (0.42 + (i % 5) * 0.08) + i * 0.31) % 1;
          m.position.x = Math.sin(i * 2.1 + T * 1.6) * 2.4;
          m.position.y = 0.9 + ((i * 1.7 + Math.cos(T * 1.3 + i)) % 3.2);
          m.position.z = M.lerp(-10.5, 6.2, ph);
        }
      }
      if (refs.clouds) {
        for (let i = 0; i < refs.clouds.length; i++) {
          const z = -2 - (((i * 3.5) + T * 5.2) % 24);
          refs.clouds[i].position.z = z;
        }
      }
    } else if (preset === 'earAnatomy3D') {
      const pDelta = M.clamp(opts.pressureDelta ?? 0, -1, 1); // -1 estufa para dentro, +1 para fora
      const danger = M.clamp(opts.danger ?? Math.abs(pDelta), 0, 1);
      const tubeOpen = M.clamp(opts.tubeOpen ?? 0, 0, 1);
      if (ctx.rim) {
        ctx.rim.position.set(Math.cos(T * 1.6) * 6.5, 4.5 + Math.sin(T * 1.3) * 1.8, -5.0);
      }
      if (refs.tissueTex) {
        refs.tissueTex.offset.x = (T * 0.14) % 1;
        refs.tissueTex.offset.y = (T * 0.18) % 1;
      }
      if (refs.earArches) {
        for (let i = 0; i < refs.earArches.length; i++) {
          const am = refs.earArches[i];
          const pS = 1 + Math.sin(T * 3.1 + i * 0.85) * 0.085;
          am.scale.set(pS, pS, 1);
          am.rotation.z = i * 0.4 + T * 0.22 * (i % 2 ? 1 : -1);
        }
      }
      if (refs.earCells) {
        for (let i = 0; i < refs.earCells.length; i++) {
          const cm = refs.earCells[i];
          const sp = 0.65 + (i % 4) * 0.18;
          cm.position.y = -5.6 + ((i % 7) * 1.85) + Math.sin(T * 2.4 * sp + i) * 0.72;
          cm.position.x = -4.4 + ((T * 1.25 * sp + i * 1.1) % 9.2);
          cm.scale.setScalar(0.85 + 0.30 * Math.sin(T * 3.8 + i));
        }
      }
      if (refs.drumMesh) {
        // Estufa o tímpano 3D proporcionalmente à pressão diferencial + micro vibração sonora
        const vib = Math.sin(T * 26) * 0.025 * (1 - danger * 0.4);
        refs.drumMesh.position.z = pDelta * 0.48;
        refs.drumMesh.scale.set(1.0 + danger * 0.08, 1.0 + danger * 0.08, 0.22 + Math.abs(pDelta) * 0.62 + vib);
        refs.drumMat.color.set(danger > 0.6 ? '#ef4444' : '#f472b6');
        refs.drumMat.emissive.set(danger > 0.6 ? '#dc2626' : '#38bdf8');
        refs.drumMat.emissiveIntensity = 0.2 + danger * 0.55;
      }
      if (refs.ossGroup) {
        refs.ossGroup.position.x = 1.05 + pDelta * 0.24;
        refs.ossGroup.rotation.z = pDelta * -0.18 + Math.sin(T * 18) * 0.03;
      }
      if (refs.eustMesh) {
        const pinch = M.lerp(0.28, 1.05, tubeOpen);
        refs.eustMesh.scale.set(pinch, 1, pinch);
      }
      if (refs.airBubbles) {
        for (let i = 0; i < refs.airBubbles.length; i++) {
          const bm = refs.airBubbles[i];
          bm.visible = tubeOpen > 0.25;
          if (bm.visible) {
            const u = (T * 1.45 + i / refs.airBubbles.length) % 1;
            bm.position.set(M.lerp(2.7, 1.15, u) + Math.sin(u * 8 + i) * 0.14, M.lerp(-2.5, 0.2, u), 0.35);
          }
        }
      }
      if (refs.pWaves) {
        for (let i = 0; i < refs.pWaves.length; i++) {
          const wm = refs.pWaves[i];
          const u = (T * 0.9 + i / refs.pWaves.length) % 1;
          wm.position.set(M.lerp(-4.6, 0.35, u), M.lerp(0.5, 0.22, u), M.lerp(0.4, 0, u));
          wm.scale.setScalar(0.75 + u * 0.45);
          wm.visible = danger > 0.15;
        }
      }
    } else if (preset === 'palateAnatomy3D') {
      const constrict = M.clamp(opts.constrict ?? 0, 0, 0.85);
      const dilate = M.clamp(opts.dilate ?? 0, 0, 1);
      const tongueLift = M.clamp(opts.tongueLift ?? 0, 0, 1);
      const rScale = Math.max(0.35, 1 - constrict * 0.58 + dilate * 0.65);
      if (refs.artL && refs.artR) {
        refs.artL.scale.set(rScale, 1, rScale);
        refs.artR.scale.set(rScale, 1, rScale);
        refs.artMat.color.set(dilate > 0.35 ? '#ef4444' : '#38bdf8');
      }
      if (refs.tongue) {
        refs.tongue.position.y = M.lerp(-1.35, 0.25, tongueLift);
        refs.tongueMat.emissiveIntensity = 0.15 + tongueLift * 0.45;
      }
      if (refs.brain) {
        const beat = 1 + Math.sin(T * 14) * (dilate > 0.3 ? 0.06 : 0.02);
        refs.brain.scale.setScalar(beat);
        refs.brainMat.emissive.set(tongueLift > 0.5 ? '#4ade80' : (dilate > 0.3 ? '#ef4444' : '#a855f7'));
      }
      if (refs.pulseSphere) {
        const u = (T * 1.65) % 1;
        refs.pulseSphere.position.y = M.lerp(0.95, 3.65, u);
        refs.pulseSphere.visible = tongueLift < 0.7;
      }
    }
  }

  function applyCamera3D(ctx, W, H, T, camOpts = {}) {
    const { camera } = ctx;
    camera.aspect = W / H;
    const fov = camOpts.fov ?? 44;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    } else {
      camera.updateProjectionMatrix();
    }

    const basePos = camOpts.pos || [0, 2.55, 8.8];
    const baseTgt = camOpts.target || [0, 1.55, 0];
    const orbitYaw = camOpts.orbitYaw ?? 0;
    const handAmp = camOpts.handheld ?? 0.08;
    const hx = M.noise(T * 1.85, 17) * handAmp + Math.sin(T * 2.15) * (handAmp * 1.15);
    const hy = M.noise(T * 1.55, 53) * (handAmp * 0.85) + Math.cos(T * 1.75) * (handAmp * 0.85);

    const dx = basePos[0] - baseTgt[0];
    const dz = basePos[2] - baseTgt[2];
    const cosY = Math.cos(orbitYaw), sinY = Math.sin(orbitYaw);
    const rx = dx * cosY - dz * sinY;
    const rz = dx * sinY + dz * cosY;

    camera.position.set(baseTgt[0] + rx + hx, basePos[1] + hy, baseTgt[2] + rz);
    camera.lookAt(baseTgt[0], baseTgt[1], baseTgt[2]);
    if (camOpts.roll) camera.rotateZ(camOpts.roll);
  }

  const Stage3D = {
    isSupported() {
      return !!getTHREE() && !!ensureRenderer(curW, curH);
    },

    getCanvas() {
      return glCanvas;
    },

    render(g, W, H, T, opts = {}) {
      const r = ensureRenderer(W, H);
      const THREE = getTHREE();
      if (!r || !THREE) return false;
      const preset = opts.preset || 'airplaneCabin3D';
      const ctx = getOrBuildScene(preset);
      if (!ctx) return false;

      updatePresetState(preset, ctx, T, opts);

      // Converte câmera 2D (cam2d) em movimento 3D contínuo (mesmo com camera3d customizada!)
      const c2 = opts.cam2d;
      const camOpts = Object.assign({}, opts.camera3d || {});
      if (c2) {
        const panX = ((c2.x - W * 0.5) / (W * 0.5));
        const panY = ((c2.y - H * 0.5) / (H * 0.5));
        const zDelta = (c2.zoom || 1) - 1;
        if (opts.camera3d) {
          const bp = camOpts.pos || [0, 2.35, 10.6];
          const bt = camOpts.target || [0, 1.65, -2.0];
          camOpts.pos = [bp[0] + panX * 1.05, bp[1] - panY * 0.65, bp[2] - zDelta * 1.35];
          camOpts.target = [bt[0] + panX * 0.35, bt[1] - panY * 0.25, bt[2]];
          camOpts.orbitYaw = (camOpts.orbitYaw || 0) + panX * 0.08;
          camOpts.roll = (camOpts.roll || 0) + (c2.rot || 0) * 0.55;
        } else {
          const baseZ = preset === 'earAnatomy3D' || preset === 'palateAnatomy3D' ? 8.2 : 9.4;
          const zoomZ = baseZ / Math.max(0.85, c2.zoom || 1);
          camOpts.pos = [panX * 1.45, (preset === 'earAnatomy3D' || preset === 'palateAnatomy3D' ? 0.55 : 2.35) - panY * 0.85, zoomZ];
          camOpts.target = [panX * 0.46, (preset === 'earAnatomy3D' || preset === 'palateAnatomy3D' ? 0.25 : 1.55) - panY * 0.27, 0];
          camOpts.roll = (c2.rot || 0) * 0.65;
        }
      }

      applyCamera3D(ctx, W, H, T, camOpts);
      r.render(ctx.scene, ctx.camera);

      if (g && glCanvas) {
        g.save();
        g.setTransform(opts.stageScale || 1, 0, 0, opts.stageScale || 1, 0, 0);
        g.drawImage(glCanvas, 0, 0, W, H);
        g.restore();
      }
      return true;
    },

    // Projeta coordenada 3D para pixel 2D (para prender ponteiro laser ou balões no órgão 3D!)
    projectTo2D(preset, worldPos, W = curW, H = curH) {
      const THREE = getTHREE();
      const ctx = scenePool[preset];
      if (!THREE || !ctx) return [W * 0.5, H * 0.5];
      const v = new THREE.Vector3(worldPos[0], worldPos[1], worldPos[2]).project(ctx.camera);
      return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H];
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Stage3D;
  root.Stage3D = Stage3D;
})(typeof globalThis !== 'undefined' ? globalThis : this);
