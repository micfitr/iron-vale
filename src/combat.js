import * as T from '../vendor/three/three.module.min.js';
import { clone } from '../vendor/three/utils/SkeletonUtils.js';
import { BattleEffects } from './effects.js';

const clamp = T.MathUtils.clamp;
const limits = { left: -5.2, right: 16, back: -1.55, front: 2.05 };
const loops = new Set(['idle', 'walk', 'run']);
const timing = {
  light: 0.37,
  heavy: 0.69,
  magic: 0.72,
  dodge: 0.36,
  hit: 0.27,
  death: 0.92,
  block: 0.18,
};

class Fighter {
  constructor(world, asset, kind, x, z, scale, hp, face) {
    this.kind = kind;
    this.x = x;
    this.z = z;
    this.face = face;
    this.hp = this.maxHP = hp;
    this.root = new T.Group();
    this.model = clone(asset.scene);
    this.root.add(this.model);
    this.model.scale.setScalar(scale);
    this.root.position.set(x, 0, z);
    this.root.rotation.y = face * 1.12;
    this.mixer = new T.AnimationMixer(this.model);
    this.actions = {};
    for (const clip of asset.animations)
      this.actions[clip.name] = this.mixer.clipAction(clip);
    for (const name of [...loops, ...Object.keys(timing)])
      if (!this.actions[name])
        throw Error(kind + ' is missing the ' + name + ' animation');
    this.model.traverse((m) => {
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
      }
    });
    // Soft contact shadow anchors the feet underneath the directional shadow.
    const shadow = new T.Mesh(
      new T.PlaneGeometry(1.72 * scale, 1.14 * scale),
      new T.MeshBasicMaterial({
        map: world.soft,
        color: 0x291f29,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.007;
    this.shadow = shadow;
    this.root.add(shadow);
    world.scene.add(this.root);
    this.lock = 0;
    this.inv = 0;
    this.aiDelay = 0.85;
    this.pending = null;
    this.state = '';
    this.play('idle');
    this.mixer.update(0.01);
  }
  play(name, duration = timing[name], force = false) {
    if (this.state === name && !force) return;
    const previous = this.actions[this.state],
      action = this.actions[name];
    this.state = name;
    action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
    action.setLoop(
      loops.has(name) ? T.LoopRepeat : T.LoopOnce,
      loops.has(name) ? Infinity : 1,
    );
    action.clampWhenFinished = !loops.has(name);
    if (duration) action.setDuration(duration);
    action.play();
    if (previous && previous !== action)
      previous.crossFadeTo(action, 0.065, false);
  }
  place(dt) {
    this.root.position.set(this.x, 0, this.z);
    this.root.rotation.y = T.MathUtils.damp(
      this.root.rotation.y,
      this.face * 1.12,
      18,
      dt,
    );
    this.mixer.update(dt);
  }
  dispose(scene) {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    scene.remove(this.root);
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
  }
}

export class Encounter {
  constructor(world, assets, input, audio, events) {
    this.world = world;
    this.assets = assets;
    this.input = input;
    this.audio = audio;
    this.events = events;
    this.fx = new BattleEffects(world.scene, world.soft);
    this.foes = [];
    this.phase = 0;
  }
  begin() {
    if (this.hero) this.hero.dispose(this.world.scene);
    for (const e of this.foes) e.dispose(this.world.scene);
    this.foes = [];
    this.fx.update(10);
    this.phase = 1;
    this.wait = 0;
    this.score = 0;
    this.charges = 3;
    this.finished = false;
    this.combo = 0;
    this.comboTimer = 0;
    this.dodgeX = 1;
    this.dodgeZ = 0;
    this.hero = new Fighter(
      this.world,
      this.assets.hero,
      'hero',
      -2.45,
      0.84,
      1.18,
      100,
      1,
    );
    this.spawn('raider', 1.25, 0.16);
    this.spawn('sentinel', 3.35, -0.43);
    this.events.objective('Repel the village raiders');
    this.sync();
  }
  spawn(kind, x, z) {
    const raider = kind === 'raider',
      boss = kind === 'boss';
    const e = new Fighter(
      this.world,
      raider ? this.assets.raider : this.assets.warden,
      kind,
      x,
      z,
      raider ? 1.19 : boss ? 1.34 : 1.05,
      boss ? 162 : raider ? 42 : 64,
      -1,
    );
    e.aiDelay = raider ? 0.96 : 1.7;
    e.lane = raider ? 0.22 : -0.32;
    this.foes.push(e);
    if (boss) this.boss = e;
  }
  sync() {
    this.events.stats(
      this.hero.hp,
      this.charges,
      this.score,
      this.phase === 3 ? this.boss : null,
    );
  }
  beginAction(f, name, hitAt = null) {
    f.play(name, timing[name], true);
    f.lock = timing[name];
    f.pending = hitAt === null ? null : { name, remaining: hitAt };
  }
  attackHero(name) {
    const h = this.hero;
    if (name === 'dodge') {
      const [x, z] = this.input.axes();
      this.dodgeX = x || (!z ? h.face : 0);
      this.dodgeZ = z;
      h.inv = 0.34;
      this.audio.play('dodge');
      this.beginAction(h, name);
      return;
    }
    if (name === 'magic') {
      if (!this.charges) return;
      this.charges--;
      h.inv = 0.4;
      this.beginAction(h, 'magic', 0.19);
      this.sync();
      return;
    }
    if (name === 'light') {
      this.combo = this.comboTimer > 0 ? (this.combo + 1) % 3 : 0;
      this.comboTimer = 0.85;
    }
    this.beginAction(h, name, name === 'heavy' ? 0.25 : 0.115);
  }
  heroImpact(name) {
    const h = this.hero,
      magic = name === 'magic',
      heavy = name === 'heavy',
      finisher = !heavy && !magic && this.combo === 2;
    this.audio.play(name);
    if (magic || heavy || finisher) this.world.impact(magic ? 0.95 : 0.55);
    if (magic) {
      this.world.flash(h.x + h.face * 0.75, h.z);
      this.fx.lightning(h.x + h.face * 0.75, h.z);
    } else this.fx.slash(h.x, h.z, h.face, heavy || finisher, this.combo === 1);
    for (const e of this.foes) {
      if (e.hp <= 0) continue;
      const dx = e.x - h.x,
        dz = e.z - h.z;
      const contact = magic
        ? Math.hypot(dx, dz) < 6.5
        : dx * h.face > -0.56 &&
          Math.abs(dx) < (heavy ? 2.35 : 1.92) &&
          Math.abs(dz) < 1.12;
      if (!contact) continue;
      if (magic) this.fx.lightning(e.x, e.z);
      else this.fx.burst(e.x, 1.19, e.z + 0.19, 0xffce76);
      e.hp = Math.max(0, e.hp - (magic ? 47 : heavy ? 32 : finisher ? 26 : 18));
      e.x = clamp(
        e.x + h.face * (magic ? 0.8 : heavy ? 0.56 : 0.26),
        limits.left,
        limits.right,
      );
      if (e.hp === 0) {
        this.beginAction(e, 'death');
        e.deadTime = 0;
        this.score +=
          e.kind === 'boss' ? 1500 : e.kind === 'raider' ? 100 : 175;
      } else {
        this.beginAction(e, 'hit');
        e.aiDelay = 0.22;
        this.score += 10;
      }
    }
    this.sync();
  }
  enemyImpact(e) {
    const h = this.hero;
    if (
      h.inv > 0 ||
      h.hp <= 0 ||
      Math.abs(h.x - e.x) > 1.85 ||
      Math.abs(h.z - e.z) > 0.98
    )
      return;
    this.fx.slash(e.x, e.z, e.face, e.kind === 'boss', false, true);
    if (h.state === 'block' && (e.x - h.x) * h.face >= -0.4) {
      this.audio.play('block');
      this.fx.burst(h.x + h.face * 0.32, 1.35, h.z, 0xb2e9ff, 12);
      h.inv = 0.23;
      return;
    }
    this.audio.play('hit');
    this.fx.burst(h.x, 1.23, h.z + 0.16, 0xffad7f);
    h.hp = Math.max(
      0,
      h.hp - (e.kind === 'boss' ? 16 : e.kind === 'raider' ? 7 : 10),
    );
    h.inv = 0.78;
    this.beginAction(h, h.hp ? 'hit' : 'death');
    this.world.impact(0.43);
    this.sync();
  }
  tickFighter(f, dt, impact) {
    f.lock = Math.max(0, f.lock - dt);
    f.inv = Math.max(0, f.inv - dt);
    if (f.pending) {
      f.pending.remaining -= dt;
      if (f.pending.remaining <= 0) {
        const name = f.pending.name;
        f.pending = null;
        impact(name);
      }
    }
  }
  move(f, x, z, dt) {
    f.x = clamp(f.x + x * dt, limits.left, limits.right);
    f.z = clamp(f.z + z * dt, limits.back, limits.front);
  }
  simulateHero(dt) {
    const h = this.hero;
    this.tickFighter(h, dt, (n) => this.heroImpact(n));
    this.comboTimer -= dt;
    if (h.hp <= 0) {
      if (h.lock <= 0) this.end(false);
      return;
    }
    if (h.state === 'dodge' && h.lock > 0)
      this.move(h, this.dodgeX * 7.6, this.dodgeZ * 5, dt);
    if (h.lock > 0) {
      // Keep the committed attack facing, but allow the second thumb to steer a step.
      if (h.state === 'light' || h.state === 'heavy') {
        const [x, z] = this.input.axes();
        const pace = h.state === 'light' ? 1.85 : 0.9;
        this.move(h, x * pace, z * pace * 0.73, dt);
      }
      const recovering =
        (h.state === 'light' || h.state === 'heavy') &&
        h.lock < timing[h.state] * 0.45;
      if (recovering && this.input.take('dodge')) this.attackHero('dodge');
      return;
    }
    const [x, z] = this.input.axes(),
      speed = Math.hypot(x, z);
    if (Math.abs(x) > 0.12) h.face = Math.sign(x);
    if (this.input.take('dodge')) this.attackHero('dodge');
    else if (this.input.take('magic') && this.charges) this.attackHero('magic');
    else if (this.input.take('heavy', true)) this.attackHero('heavy');
    else if (this.input.take('light', true)) this.attackHero('light');
    else if (this.input.held('block')) {
      h.play('block');
      this.move(h, x * 0.78, z * 0.65, dt);
    } else {
      this.move(h, x * 4.2, z * 3.05, dt);
      h.play(speed > 0.8 ? 'run' : speed > 0.1 ? 'walk' : 'idle');
    }
  }
  simulateEnemy(e, dt) {
    this.tickFighter(e, dt, () => this.enemyImpact(e));
    if (e.hp <= 0) {
      e.deadTime += dt;
      if (e.deadTime > 1.45) e.root.visible = false;
      return;
    }
    if (e.lock > 0 || this.hero.hp <= 0) return;
    e.aiDelay -= dt;
    const dx = this.hero.x - e.x,
      dz = this.hero.z - e.z;
    if (Math.abs(dx) > 0.16) e.face = Math.sign(dx);
    if (e.aiDelay <= 0 && Math.abs(dx) < 1.5 && Math.abs(dz) < 0.75) {
      const big = e.kind === 'boss';
      this.beginAction(e, big ? 'heavy' : 'light', big ? 0.48 : 0.255);
      e.aiDelay = big ? 0.82 : 1.13;
      return;
    }
    const targetX = this.hero.x - e.face * (e.kind === 'raider' ? 1.04 : 1.29);
    let vx = targetX - e.x,
      vz = this.hero.z + e.lane - e.z;
    for (const other of this.foes) {
      if (other === e || other.hp <= 0) continue;
      const sx = e.x - other.x,
        sz = e.z - other.z,
        d = Math.hypot(sx, sz);
      if (d < 1.04 && d > 0.001) {
        vx += sx * (1.04 - d) * 2.4;
        vz += sz * (1.04 - d) * 2.4;
      }
    }
    const distance = Math.hypot(vx, vz);
    if (distance > 0.16) {
      const pace = e.kind === 'raider' ? 1.52 : e.kind === 'boss' ? 1.52 : 1.14,
        scale = pace / Math.max(distance, 1);
      this.move(e, vx * scale, vz * scale, dt);
      e.play('walk');
    } else e.play('idle');
  }
  end(win) {
    if (this.finished) return;
    this.finished = true;
    if (win) this.audio.play('win');
    this.events.end(win, this.score);
  }
  frame(dt) {
    if (this.finished) return;
    this.simulateHero(dt);
    this.input.advance(dt);
    for (const e of this.foes) {
      this.simulateEnemy(e, dt);
      if (e.root.visible) e.place(dt);
    }
    this.hero.place(dt);
    this.fx.update(dt);
    if (this.hero.hp > 0 && this.foes.every((e) => e.hp <= 0)) {
      this.wait += dt;
      if (this.phase === 1 && this.wait > 1.1) {
        this.phase = 2;
        this.hero.hp = Math.min(100, this.hero.hp + 16);
        this.charges = Math.min(3, this.charges + 1);
        this.events.objective('Advance to the forge  ›');
        this.sync();
      }
      if (this.phase === 2 && this.hero.x > 4.25) {
        this.phase = 3;
        this.wait = 0;
        this.spawn('boss', 10.2, 0.22);
        this.spawn('raider', 11.8, -0.6);
        this.events.objective('Defeat the Iron Warden');
        this.world.impact(0.8);
        this.sync();
      } else if (this.phase === 3 && this.wait > 1.35) this.end(true);
    }
  }
}
