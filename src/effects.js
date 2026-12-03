import * as T from '../vendor/three/three.module.min.js';

export class BattleEffects {
  constructor(scene, soft) {
    this.scene = scene;
    this.soft = soft;
    this.live = [];
  }
  add(mesh, life, move) {
    this.scene.add(mesh);
    this.live.push({ mesh, life, total: life, move });
  }
  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const f = this.live[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.scene.remove(f.mesh);
        f.mesh.geometry.dispose();
        f.mesh.material.dispose();
        this.live.splice(i, 1);
        continue;
      }
      f.move(1 - f.life / f.total, f.mesh);
    }
  }
  slash(x, z, face, heavy = false, alternate = false, enemy = false) {
    const n = 24,
      positions = [],
      indices = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        a = -1.19 + u * 2.4,
        r = heavy ? 1.68 : 1.31,
        w = 0.22 * Math.sin(Math.PI * u);
      for (const radius of [r, r - w]) {
        positions.push(
          face * (0.05 + radius * Math.cos(a)),
          1.34 + (alternate ? -1 : 1) * radius * 0.67 * Math.sin(a),
          0.14 + 0.2 * u,
        );
      }
      if (i < n) {
        const j = i * 2;
        indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      'position',
      new T.Float32BufferAttribute(positions, 3),
    );
    geometry.setIndex(indices);
    const ribbon = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        color: enemy ? 0xf98e65 : heavy ? 0xffb45c : 0xffe6a2,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
      }),
    );
    ribbon.position.set(x, 0.02, z);
    this.add(ribbon, 0.19, (p, m) => {
      m.material.opacity = (1 - p) * 0.96;
      m.scale.setScalar(0.88 + p * 0.18);
    });
  }
  burst(x, y, z, color, count = 18) {
    const data = new Float32Array(count * 3),
      velocity = [];
    for (let i = 0; i < count; i++)
      velocity.push([
        (Math.random() - 0.5) * 1.75,
        Math.random() * 1.5 - 0.24,
        (Math.random() - 0.5) * 1.14,
      ]);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(data, 3));
    const dots = new T.Points(
      g,
      new T.PointsMaterial({
        color,
        size: 0.105,
        map: this.soft,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    dots.frustumCulled = false;
    dots.position.set(x, y, z);
    this.add(dots, 0.42, (p, m) => {
      for (let i = 0; i < count; i++) {
        const v = velocity[i];
        data[i * 3] = v[0] * p;
        data[i * 3 + 1] = v[1] * p - p * p * 0.7;
        data[i * 3 + 2] = v[2] * p;
      }
      g.attributes.position.needsUpdate = true;
      m.material.opacity = 1 - p * p;
    });
  }
  lightning(x, z) {
    for (let k = 0; k < 2; k++) {
      const points = [];
      for (let i = 0; i <= 10; i++) {
        const y = i * 0.52;
        points.push(
          new T.Vector3(
            x +
              Math.sin(y * 1.8 + k) * 0.18 +
              i * 0.065 +
              (i ? Math.random() * 0.44 - 0.22 : 0),
            y,
            z + Math.sin(y + k) * 0.1,
          ),
        );
      }
      const path = new T.CurvePath();
      for (let j = 1; j < points.length; j++)
        path.add(new T.LineCurve3(points[j - 1], points[j]));
      if (k === 0) {
        const corona = new T.Mesh(
          new T.TubeGeometry(path, 28, 0.1, 5, false),
          new T.MeshBasicMaterial({
            color: 0x568dff,
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
          }),
        );
        this.add(corona, 0.32, (p, m) => {
          m.material.opacity = 0.38 * (1 - p);
        });
      }
      const bolt = new T.Mesh(
        new T.TubeGeometry(path, 28, k ? 0.018 : 0.039, 4, false),
        new T.MeshBasicMaterial({
          color: k ? 0x9c9cff : 0xd7faff,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      this.add(
        bolt,
        0.29,
        (p, m) =>
          (m.material.opacity = (1 - p) * (0.76 + 0.24 * Math.cos(p * 25))),
      );
    }
    const ring = new T.Mesh(
      new T.RingGeometry(0.92, 1.04, 48),
      new T.MeshBasicMaterial({
        color: 0xb0eeff,
        transparent: true,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.04, z);
    this.add(ring, 0.4, (p, m) => {
      m.scale.setScalar(0.15 + 2 * p);
      m.material.opacity = 1 - p;
    });
    this.burst(x, 1, z, 0xc0eaff, 30);
  }
}
export function audioSystem() {
  let context,
    muted = false;
  try {
    muted = localStorage.getItem('ironvale-muted') === 'yes';
  } catch {}
  function unlock() {
    if (!context) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (C) context = new C();
    }
    if (context?.state === 'suspended') context.resume().catch(() => {});
  }
  const tones = {
    light: [220, 70, 0.1, 'triangle'],
    heavy: [140, 45, 0.19, 'sawtooth'],
    hit: [99, 33, 0.14, 'triangle'],
    block: [470, 150, 0.13, 'square'],
    magic: [740, 62, 0.57, 'sawtooth'],
    dodge: [130, 300, 0.12, 'sine'],
    win: [330, 660, 0.6, 'sine'],
  };
  return {
    get muted() {
      return muted;
    },
    unlock,
    toggle() {
      muted = !muted;
      try {
        localStorage.setItem('ironvale-muted', muted ? 'yes' : 'no');
      } catch {}
      unlock();
      return muted;
    },
    play(name) {
      if (!context || muted || !tones[name]) return;
      const [a, b, time, wave] = tones[name],
        now = context.currentTime,
        osc = context.createOscillator(),
        env = context.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(a, now);
      osc.frequency.exponentialRampToValueAtTime(b, now + time);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.065, now + 0.009);
      env.gain.exponentialRampToValueAtTime(0.0001, now + time);
      osc.connect(env);
      env.connect(context.destination);
      osc.onended = () => {
        osc.disconnect();
        env.disconnect();
      };
      osc.start();
      osc.stop(now + time + 0.01);
    },
  };
}
