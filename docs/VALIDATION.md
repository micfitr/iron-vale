# Ashfall Village validation

The game was served locally over HTTP and exercised through its normal title screen, keyboard bindings and touch controls. Screenshots show the running WebGL scene.

| Check | Observed result |
| --- | --- |
| Desktop Chromium | At 1366 × 768, the title and village rendered with textures, weapons, moving skeletons, fire and HUD. Combat captures used that viewport. The scripted boss and replay checks also ran with a reduced 480 × 270 viewport. Keyboard input exercised movement, sword, heavy strike, dodge, frontal guard, thunder and pause. The test advanced to the forge, defeated the Iron Warden with 1,965 points and started a new game with the score and charges reset. |
| Landscape touch Chromium | At 844 × 390 with touch emulation, two independent touch contacts held the joystick and Sword together. The hero advanced another 0.50 world units during the held sword swing. Releasing the sword preserved the joystick contact. Releasing the stick centered it. A thunder cast reduced charges from three to two. Pause and resume worked. |
| WebKit | Linux WebKit 27.2 loaded the scene at 844 × 390, accepted a touch spell, increased the score and paused. A separate unattended encounter reached zero health, displayed the defeat screen and restarted with 100 health and zero score. |
| Loading recovery | Returning HTTP 404 for the hero GLB produced a retry screen identifying the barbarian, filename and status. Restoring the file and pressing Retry reached Enter village. |
| Browser diagnostics | The successful Chromium gameplay runs reported no failed HTTP requests, JavaScript exceptions or application console errors. |
| Asset validation | Khronos glTF Validator reported zero errors, warnings and informational findings across all four GLBs. The three fighter GLBs total 2,539,060 bytes. The village GLB is 3,570,948 bytes. |

The desktop encounter test used a controlled animation clock and the ordinary keyboard handlers. It observed the running animation mixers and HUD. The timing sample below used the browser’s native frame scheduler.

## Rendering measurements

With the hero stationary and three actors in combat, the headless Linux WebKit run averaged **30 draw calls and 36,124 triangles per frame** across 60 sampled frames. The preceding version rendered the full village each frame and averaged 77 calls and 222,022 triangles. The measured rate improved from **1.7 to 7.8 FPS** on the software-rendered host. The final sample used a 633 × 292 drawing buffer in the 844 × 390 viewport, with a median frame interval of 109 ms and a 95th percentile of 166 ms.

Camera travel invalidates the cached village view. These figures describe stationary combat. Physical iPhone and Android frame rate, thermal behavior and audio latency remain unmeasured.

## Captures

- [Desktop title](screenshots/desktop-title.jpg)
- [Desktop sword combat](screenshots/desktop-sword.jpg)
- [Mobile village](screenshots/mobile-village.jpg)
- [Mobile thunder cast](screenshots/mobile-thunder.jpg)
