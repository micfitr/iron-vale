import * as T from '../vendor/three/three.module.min.js';

function seeded(seed) {
  return () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
}

function bannerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 224;
  const c = canvas.getContext('2d');
  c.fillStyle = '#843328';
  c.fillRect(0, 0, 128, 224);
  c.fillStyle = '#dbad65';
  c.fillRect(6, 0, 3, 224);
  c.fillRect(119, 0, 3, 224);
  c.fillRect(0, 11, 128, 4);
  c.fillRect(0, 19, 128, 2);
  c.beginPath();
  c.moveTo(64, 44);
  c.lineTo(85, 84);
  c.lineTo(64, 131);
  c.lineTo(43, 84);
  c.closePath();
  c.strokeStyle = '#f0c477';
  c.lineWidth = 4;
  c.stroke();
  c.beginPath();
  c.moveTo(64, 56);
  c.lineTo(73, 86);
  c.lineTo(64, 95);
  c.lineTo(55, 86);
  c.closePath();
  c.fill();
  c.fillRect(62, 92, 4, 21);
  c.fillRect(55, 97, 18, 3);
  const random = seeded(42);
  for (let i = 0; i < 6000; i++) {
    c.fillStyle = random() > 0.5 ? '#ffe8b510' : '#21132118';
    c.fillRect(random() * 128, random() * 224, 1, 2);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function standards(scene) {
  const map = bannerTexture();
  const cloth = new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    roughness: 0.94,
  });
  const g = new T.PlaneGeometry(0.82, 1.55, 5, 10),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      low = (0.78 - y) / 1.55;
    p.setXYZ(
      i,
      x + 0.06 * low * Math.sin(y * 4),
      y - Math.max(0, low - 0.8) * 1.7 * (1 - Math.abs(x) / 0.42),
      0.065 * Math.sin(x * 11 + y * 2) * (0.2 + low),
    );
  }
  g.computeVertexNormals();
  const wood = new T.MeshStandardMaterial({ color: 0x68463b, roughness: 0.85 });
  for (const [x, z] of [
    [-5, -3.1],
    [6.9, -3.4],
    [17, -3.7],
  ]) {
    const pole = new T.Mesh(new T.CylinderGeometry(0.038, 0.065, 4.1, 8), wood);
    pole.position.set(x, 2.05, z);
    scene.add(pole);
    const bar = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 1.08, 8), wood);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(x + 0.36, 3.84, z);
    scene.add(bar);
    const flag = new T.Mesh(g, cloth);
    flag.position.set(x + 0.4, 3.02, z + 0.02);
    flag.rotation.y = -0.18;
    flag.castShadow = true;
    scene.add(flag);
  }
}

function hangingPennants(scene) {
  const positions = [],
    colors = [],
    random = seeded(61);
  const tones = [0xa34336, 0xd0a054, 0x397475, 0xa84f3a, 0xd3ac6c];
  for (const left of [-7.45, 9.3]) {
    const span = 13.2,
      curve = [];
    function anchor(t) {
      return new T.Vector3(
        left + span * t,
        4.9 - 1.17 * Math.sin(t * Math.PI) + t * 0.4,
        -5.4 + 0.6 * t,
      );
    }
    for (let i = 0; i <= 24; i++) curve.push(anchor(i / 24));
    scene.add(
      new T.Line(
        new T.BufferGeometry().setFromPoints(curve),
        new T.LineBasicMaterial({ color: 0x684a37 }),
      ),
    );
    for (let i = 1; i < 19; i++) {
      const mid = i / 19,
        a = anchor(mid - 0.015),
        b = anchor(mid + 0.015),
        tip = anchor(mid);
      tip.x += 0.055 + random() * 0.11;
      tip.y -= 0.38 + random() * 0.26;
      tip.z += 0.11;
      const color = new T.Color(tones[i % tones.length]);
      for (const pt of [a, b, tip]) {
        positions.push(pt.x, pt.y, pt.z);
        colors.push(color.r, color.g, color.b);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  scene.add(
    new T.Mesh(
      g,
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
  );
}

function addVillage(scene, library) {
  const random = seeded(1989),
    byTemplate = new Map(),
    transform = new T.Object3D();
  // Diffuse vertex lighting suits the baked stone, wood and foliage atlases.
  const materials = new Map();
  for (const template of library.children)
    template.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const original = mesh.material;
      if (!materials.has(original))
        materials.set(
          original,
          new T.MeshLambertMaterial({
            map: original.map,
            color: original.color,
            vertexColors: original.vertexColors,
            side: original.side,
            alphaTest: original.alphaTest,
            transparent: original.transparent,
            emissive: original.emissive,
          }),
        );
      mesh.material = materials.get(original);
    });
  function place(name, x, z, scale = 1, turn = 0, y = 0) {
    transform.position.set(x, y, z);
    transform.scale.setScalar(scale);
    transform.rotation.set(0, turn, 0);
    transform.updateMatrix();
    if (!byTemplate.has(name)) byTemplate.set(name, []);
    byTemplate.get(name).push(transform.matrix.clone());
  }
  // Leave gaps along the street to frame the sky, distant belfry and hillside.
  place('Inn', -7.1, -8.65, 0.65, 0.32);
  place('Blacksmith', 8.1, -9.55, 0.65, -0.46);
  place('House_2', 16.9, -7.5, 0.72, 0.35);
  place('House_1', -16, -7, 0.68, 0.26);
  place('Stable', 27, -9, 0.72, -0.38);
  place('Bell_Tower', -2.8, -24, 0.59, -0.15);
  place('Well', 0.85, -12, 0.72, -0.5);
  place('House_1', -7, -19, 0.68, 0.3);
  place('House_2', 6.7, -25, 0.59, -0.24);
  place('Mill', 15, -24, 0.89, -0.24);
  place('House_2', -19, -17, 0.78, -0.2);
  place('MarketStand_1', -3.25, -4.4, 0.84, 0.22);
  place('MarketStand_2', 13, -4.55, 0.83, -0.24);
  place('Cart', 4.55, -3.4, 0.81, -0.93);
  place('Well', 10.3, -3.6, 0.72, 0.15);
  for (const [x, z] of [
    [-4.4, -2.7],
    [-3.5, -3.2],
    [6.4, -2.85],
    [12.4, -3.15],
    [14, -3.55],
    [-9, -3.2],
  ]) {
    place('Barrel', x, z, 0.64 + random() * 0.18, random() * 3);
    place('Bags', x + 0.68, z + 0.18, 0.62, random() * 2);
  }
  place('Crate', -4.9, -3.25, 0.75, 0.22);
  place('Crate', 7.9, -3.25, 0.73, -0.25);
  for (const x of [-12, -10, -0.2, 1.7, 18.4, 20.5])
    place('Fence', x, -5.1, 0.58, 0.05);
  for (const x of [-14.5, -10.5, -2.6, 11.8, 20.1, 24.5])
    place(
      'Oak',
      x,
      -8.5 - random() * 5,
      0.86 + random() * 0.26,
      random() * 6.28,
    );
  for (const x of [-15, -13, -10, -6.4, 4.6, 7.2, 10, 13, 20, 24])
    place('Pine', x, -29 - random() * 5, 0.58 + random() * 0.34, random() * 6);
  for (let i = 0; i < 72; i++) {
    const x = random() * 47 - 17,
      z = -2.6 - random() * 1.3;
    place(
      i % 7 === 0 ? 'Shrub' : i % 5 === 0 ? 'Flowers' : 'Grass',
      x,
      z,
      0.2 + random() * 0.3,
      random() * 6,
    );
  }
  for (const x of [-12, -8.7, 7.8, 17.4, 23]) {
    place('Shrub', x, 3.9, 0.49, 0.4);
    place('Fern', x + 0.6, 4, 0.65, 1.3);
  }
  const fires = [
    [-5.55, -2.4],
    [5.85, -2.6],
    [14.7, -2.5],
  ];
  fires.forEach(([x, z]) => place('Bonfire', x, z, 0.62, 0.45));
  for (const [name, matrices] of byTemplate) {
    const template = library.getObjectByName(name);
    if (!template) throw Error('Missing village model ' + name);
    template.updateWorldMatrix(true, true);
    template.traverse((mesh) => {
      if (!mesh.isMesh) return;
      if (matrices.length <= 6) {
        for (const matrix of matrices) {
          const prop = new T.Mesh(mesh.geometry, mesh.material);
          prop.matrix.multiplyMatrices(matrix, mesh.matrixWorld);
          prop.matrixAutoUpdate = false;
          prop.castShadow = name !== 'Pine';
          prop.receiveShadow = true;
          scene.add(prop);
        }
        return;
      }
      const inst = new T.InstancedMesh(
        mesh.geometry,
        mesh.material,
        matrices.length,
      );
      for (let i = 0; i < matrices.length; i++)
        inst.setMatrixAt(
          i,
          new T.Matrix4().multiplyMatrices(matrices[i], mesh.matrixWorld),
        );
      inst.castShadow = !['Pine', 'Flowers', 'Grass', 'Fern'].includes(name);
      inst.receiveShadow = true;
      inst.computeBoundingSphere();
      scene.add(inst);
    });
  }
  standards(scene);
  hangingPennants(scene);
  return fires;
}

function makeFireTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const stops = [
    ['#ff6d28', 0.98, 1],
    ['#ffaf35', 0.88, 0.8],
    ['#ffed82', 0.98, 0.6],
    ['#ffffca', 0.95, 0.36],
  ];
  for (let f = 0; f < 8; f++) {
    const col = f % 4,
      row = Math.floor(f / 4);
    ctx.save();
    ctx.translate(col * 64 + 32, row * 128 + 119);
    for (const [color, alpha, sc] of stops) {
      ctx.save();
      ctx.scale(sc, sc);
      ctx.globalAlpha = alpha;
      const grad = ctx.createLinearGradient(0, -114, 0, 5);
      grad.addColorStop(0, sc === 1 ? '#f76f28' : color);
      grad.addColorStop(0.52, color);
      grad.addColorStop(1, sc > 0.8 ? '#ffd249' : '#fff1b3');
      ctx.fillStyle = grad;
      const sway = 8 * Math.sin((f * Math.PI) / 4);
      ctx.beginPath();
      ctx.moveTo(-21, 0);
      ctx.bezierCurveTo(-34, -30, -9, -45, -16 + sway, -70);
      ctx.bezierCurveTo(-8, -61, -5, -44, -2, -48);
      ctx.bezierCurveTo(-9, -82, 17 + sway, -88, 8 + sway, -112);
      ctx.bezierCurveTo(33, -84, 8, -53, 14, -41);
      ctx.quadraticCurveTo(22, -47, 23, -63);
      ctx.bezierCurveTo(40, -27, 28, 7, 0, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.repeat.set(0.25, 0.5);
  return map;
}

export function makeWorld(renderer, { village, ground, vista }) {
  const scene = new T.Scene();
  // Paint the same atmospheric haze into the matte and the distant 3D street.
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = vista.image.width;
  skyCanvas.height = vista.image.height;
  const sky = skyCanvas.getContext('2d');
  sky.drawImage(vista.image, 0, 0);
  const haze = sky.createLinearGradient(0, 0, 0, skyCanvas.height);
  haze.addColorStop(0, 'rgba(211,175,173,.06)');
  haze.addColorStop(0.28, 'rgba(211,175,173,.32)');
  haze.addColorStop(0.65, 'rgba(201,163,169,.59)');
  haze.addColorStop(1, 'rgba(196,160,171,.99)');
  sky.fillStyle = haze;
  sky.fillRect(0, 0, skyCanvas.width, skyCanvas.height);
  vista.image = skyCanvas;
  vista.needsUpdate = true;
  vista.colorSpace = T.SRGBColorSpace;
  scene.background = vista;
  scene.fog = new T.FogExp2(0xc4a0ab, 0.032);
  const thunderLight = new T.PointLight(0x72c6ff, 0, 8);
  const active = new T.Scene();
  active.fog = scene.fog;
  active.add(thunderLight);
  const hemi = new T.HemisphereLight(0xffe5cc, 0x9c9fbb, 1.42);
  scene.add(hemi);
  const sun = new T.DirectionalLight(0xffda9a, 2.9);
  sun.position.set(-10, 11, -7);
  scene.add(sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -15,
    right: 15,
    top: 12,
    bottom: -12,
    near: 0.1,
    far: 54,
  });
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.00045;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  const rim = new T.DirectionalLight(0xffead6, 1.72);
  rim.position.set(-5, 7, 4);
  scene.add(rim, rim.target);
  const battleRim = rim.clone();
  active.add(hemi.clone(), battleRim, battleRim.target);
  const battleSun = sun.clone();
  battleSun.castShadow = false;
  active.add(battleSun, battleSun.target);
  battleRim.castShadow = true;
  battleRim.shadow.autoUpdate = false;
  battleRim.shadow.needsUpdate = true;
  battleRim.shadow.mapSize.set(512, 512);
  Object.assign(battleRim.shadow.camera, {
    left: -8,
    right: 8,
    top: 5,
    bottom: -5,
    near: 0.1,
    far: 25,
  });
  battleRim.shadow.normalBias = 0.018;
  battleRim.shadow.bias = -0.0004;
  ground.wrapS = ground.wrapT = T.RepeatWrapping;
  ground.repeat.set(10, 6.55);
  ground.colorSpace = T.SRGBColorSpace;
  ground.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const terrain = new T.PlaneGeometry(70, 46, 55, 38),
    positions = terrain.attributes.position,
    colors = [];
  const color = new T.Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i) + 6,
      z = -positions.getY(i) - 13;
    const verge =
      T.MathUtils.smoothstep(-z + Math.sin(x * 1.3) * 0.35, 2.0, 3.8) +
      T.MathUtils.smoothstep(z + Math.sin(x * 0.6) * 0.42, 2.65, 4.3);
    const variation =
      0.92 +
      0.08 * Math.sin(x * 1.43 + Math.cos(z * 1.3)) +
      0.05 * Math.cos(z * 3 + x * 0.58);
    color
      .setRGB(1 - 0.6 * verge, 0.98 - 0.36 * verge, 1 - 0.7 * verge)
      .multiplyScalar(variation);
    colors.push(color.r, color.g, color.b);
  }
  terrain.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const floor = new T.Mesh(
    terrain,
    new T.MeshLambertMaterial({ map: ground, vertexColors: true }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(6, -0.025, -13);
  floor.receiveShadow = true;
  scene.add(floor);
  const shadowReceiver = new T.Mesh(
    new T.PlaneGeometry(40, 8),
    new T.ShadowMaterial({ opacity: 0.3, depthWrite: false }),
  );
  shadowReceiver.rotation.x = -Math.PI / 2;
  shadowReceiver.position.set(5, -0.015, 0);
  shadowReceiver.receiveShadow = true;
  active.add(shadowReceiver);
  const fires = addVillage(scene, village);
  const flameMap = makeFireTexture(),
    flames = [];
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 64;
  const ctx = glowCanvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, '#fff');
  grad.addColorStop(0.2, '#ffffffaf');
  grad.addColorStop(1, '#ffffff00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const soft = new T.CanvasTexture(glowCanvas);
  fires.forEach(([x, z], i) => {
    const map = flameMap.clone();
    map.needsUpdate = true;
    const flame = new T.Sprite(
      new T.SpriteMaterial({
        map,
        transparent: true,
        depthWrite: false,
        fog: true,
      }),
    );
    flame.position.set(x, 0.83, z);
    flame.scale.set(0.85, 1.45, 1);
    active.add(flame);
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: soft,
        color: 0xff7021,
        transparent: true,
        opacity: 0.48,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.position.set(x, 0.86, z + 0.07);
    glow.scale.set(2.1, 2.3, 1);
    active.add(glow);
    flames.push({ flame, map, glow, i });
  });
  const smoke = [],
    smokeMaterial = new T.SpriteMaterial({
      map: soft,
      color: 0x574452,
      transparent: true,
      depthWrite: false,
      opacity: 0.12,
    });
  for (const [x, z] of fires)
    for (let j = 0; j < 3; j++) {
      const puff = new T.Sprite(smokeMaterial.clone());
      active.add(puff);
      smoke.push({ puff, x, z, phase: j / 3 });
    }
  const random = seeded(7),
    count = 80,
    origins = [],
    data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) origins.push([random(), random(), random()]);
  const sparksG = new T.BufferGeometry();
  sparksG.setAttribute('position', new T.BufferAttribute(data, 3));
  const sparks = new T.Points(
    sparksG,
    new T.PointsMaterial({
      size: 0.04,
      color: 0xffc375,
      map: soft,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  sparks.frustumCulled = false;
  active.add(sparks);
  const camera = new T.PerspectiveCamera(35, 1, 0.13, 90);
  let focus = -0.9,
    cinema = 0,
    time = 0,
    shadowAt = 0,
    cachedFocus = Infinity,
    cachedBoss = false;
  let backdrop;
  // The framebuffer already contains display-encoded colors. Copy the bytes
  // directly so the composite does not apply tone mapping a second time.
  const cachedView = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      uniforms: { image: { value: null }, magnification: { value: 1 } },
      vertexShader:
        'varying vec2 imageUV; void main(){imageUV=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader:
        'varying vec2 imageUV; uniform sampler2D image; uniform float magnification; void main(){gl_FragColor=texture2D(image,(imageUV-.5)/magnification+.5);}',
    }),
  );
  cachedView.frustumCulled = false;
  cachedView.renderOrder = -1000;
  active.add(cachedView);
  const size = new T.Vector2();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function resize() {
    const w = innerWidth,
      h = innerHeight;
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(size);
    backdrop?.dispose();
    backdrop = new T.FramebufferTexture(size.x, size.y);

    backdrop.minFilter = backdrop.magFilter = T.LinearFilter;
    cachedView.material.uniforms.image.value = backdrop;
    cachedFocus = Infinity;
    camera.aspect = w / h;
    camera.fov = w < h ? 49 : 35;
    camera.updateProjectionMatrix();
    // The painting occupies the sky above the roofs. Preserve its proportions.
    const aspect = vista.image.width / vista.image.height,
      a = w / h;
    const portion = Math.min(0.76, (0.63 * a) / 1.78);
    vista.repeat.set(portion, ((portion * aspect) / a) * 1.22);
    vista.offset.set(0.78 - portion * 0.58, 0.97 - vista.repeat.y);
  }
  renderer.shadowMap.autoUpdate = true;
  resize();
  return {
    scene: active,
    camera,
    soft,
    resize,
    flash(x, z) {
      thunderLight.position.set(x, 1.3, z + 1);
      thunderLight.intensity = 32;
    },
    impact(amount) {
      if (!reduced) cinema = Math.max(cinema, amount);
    },
    frame(dt, x, boss = false) {
      time += dt;
      thunderLight.intensity *= Math.exp(-7 * dt);
      const target = T.MathUtils.clamp(
        x + (camera.aspect < 1 ? 0.45 : 1.55),
        -1.25,
        13.25,
      );
      // A small dead zone keeps the camera steady through close-quarters exchanges.
      const travel = target - focus,
        deadZone = camera.aspect < 1 ? 0.18 : 0.75;
      const excess = Math.abs(travel) - deadZone;
      if (excess > 0.012)
        focus += Math.sign(travel) * excess * (1 - Math.exp(-6 * dt));
      cinema *= Math.exp(-5 * dt);
      const retreat = camera.aspect < 1 ? 2.35 : 0;
      camera.position.set(
        focus + 0.25,
        2.72 + (boss ? 0.13 : 0),
        8.9 + retreat,
      );
      camera.lookAt(focus, 2.04, 0);
      for (const { map, i, glow } of flames) {
        const f = (Math.floor(time * 12) + i * 3) % 8;
        map.offset.set((f % 4) / 4, (1 - Math.floor(f / 4)) * 0.5);
        glow.material.opacity = 0.37 + 0.075 * Math.sin(time * 12 + i);
      }
      for (let i = 0; i < count; i++) {
        const [a, b, c] = origins[i],
          [ox, oz] = fires[i % fires.length];
        const age = (time * (0.25 + a * 0.3) + c) % 1;
        data[i * 3] =
          ox + (a - 0.5) * 0.5 + age * (0.6 + Math.sin(age * 4 + b * 5) * 0.5);
        data[i * 3 + 1] = 0.75 + age * (1.8 + b * 1.3);
        data[i * 3 + 2] = oz + (b - 0.5) * 0.6;
      }
      sparksG.attributes.position.needsUpdate = true;
      for (const { puff, x, z, phase } of smoke) {
        const a = (time * 0.23 + phase) % 1;
        puff.position.set(x + a * 0.78, 0.9 + a * 3.1, z - 0.12);
        puff.scale.setScalar(0.62 + a * 1.45);
        puff.material.opacity = 0.135 * Math.sin(a * Math.PI);
      }
      if (time >= shadowAt) {
        battleRim.position.set(focus - 5, 7, 4);
        battleRim.target.position.set(focus, 0, 0);
        battleRim.shadow.needsUpdate = true;
        shadowAt = time + 0.08;
      }
      // Every building and prop sits outside the walkable lane. Cache their actual
      // perspective render, then draw the rigged actors and effects over it.
      // A moving camera or resized buffer invalidates the village image.
      if (Math.abs(focus - cachedFocus) > 0.003 || cachedBoss !== boss) {
        camera.zoom = 1;
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
        renderer.copyFramebufferToTexture(backdrop);
        cachedFocus = focus;
        cachedBoss = boss;
      }
      const zoom = 1 + cinema * 0.072;
      cachedView.material.uniforms.magnification.value = zoom;
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      renderer.render(active, camera);
    },
  };
}
