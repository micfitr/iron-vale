# Iron Vale

[Play Ashfall Village on GitHub Pages](https://micfitr.github.io/iron-vale/)

A Three.js sword-and-sorcery brawler for desktop and landscape touch screens. Play Kargan, repel a goblin spearman and an armored sentinel, then advance to the forge to confront the Iron Warden.

![Sword combat in Ashfall Village](docs/screenshots/desktop-sword.jpg)

[Mobile gameplay](docs/screenshots/mobile-thunder.jpg) · [Validation results](docs/VALIDATION.md) · [Asset inventory](ASSETS.md)

## Run locally

From the repository root, run `python3 -m http.server 8000` and open <http://localhost:8000/>. The repository root is the deployable site. It includes the engine, fonts and assets, so the running game makes no third-party asset requests. The renderer requires WebGL 2.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move across the lane | WASD or arrow keys | Left joystick. Drag farther to run. |
| Sword combo | Tap or hold J | Tap or hold Sword |
| Heavy strike | K | Heavy |
| Thunder magic | L | Magic |
| Dodge | Space, with an optional direction | Dodge, with an optional stick direction |
| Guard | Hold I or Shift while facing the attacker | Hold Guard |
| Pause or resume | P or Escape | Pause and Resume battle |

The third consecutive sword strike deals bonus damage. Thunder consumes one charge. Clearing the first encounter restores some health and one charge. Follow the objective toward the forge for the boss fight.

## Project layout

- `src/main.js` loads assets, manages menus and the HUD, and drives the simulation and render loop.
- `src/combat.js` owns skeletal animation playback, movement, hit windows, enemy behavior and encounter progression.
- `src/world.js` builds the village from named glTF templates and manages lighting, the camera and ambient effects.
- `src/effects.js` creates sword trails, lightning, impact sparks and synthesized sound.
- `src/input.js` combines keyboard and independent touch pointers, with a short input buffer for combos.
- `assets/` contains the character rigs, village kit, landscape art and fonts. See the [source and license inventory](ASSETS.md).
- `vendor/three/` contains the pinned Three.js r170 ES module and its loaders.

The milestone retains the prototype’s directional lane movement, sword/heavy/magic/dodge bindings, pointer capture and final Iron Warden encounter. It concentrates the fights into one market street. The renderer caches a full 3D view of the village while the camera is steady and refreshes it as the camera scrolls. Moving characters and effects render every frame, with a separate 512-pixel character shadow map. Pixel density falls when frames run long. The camera tracks the hero from an elevated side view and briefly pushes in on heavy attacks and thunder.

The sentinel and the larger Iron Warden share the armored skeleton rig. The goblin has its own rig and spear. Additional heroes, stages and mounts are future work.
