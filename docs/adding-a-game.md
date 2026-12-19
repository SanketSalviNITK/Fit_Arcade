# Adding a game to FIT-ARCADE

FIT-ARCADE's games are ordinary **keyboard-controlled** web games. They never touch the
camera. The hub (`index.html`) runs pose estimation once and streams normalized pose to
the active game iframe; `js/motion-bridge.js`, loaded inside the game, turns that pose
into the keyboard events the game already listens for.

```
webcam → PoseDetector → MotionBus (hub) ──postMessage──► MotionBridge (iframe) → KeyboardEvent → your game
                                     ◄── score / game-over ──
```

So adding a game means **declaring a mapping**, not rewriting game logic.

## 1. Declare a motion map and load the bridge
Place your game HTML inside `games/` and add the following to its `<head>`, *before* the game code:

```html
<script>
  window.MOTION_MAP = {
    // fire a key tap on each discrete motion (rising edge)
    jump:  { type: 'tap',  code: 'Space',     keyCode: 32, key: ' ' },
    // hold a key down for as long as a posture is true
    squat: { type: 'hold', code: 'ArrowDown', keyCode: 40, state: 'isSquatting' }
  };
</script>
<script src="../js/motion-bridge.js"></script>
```

- `type: 'tap'` — keyed by a **discrete event** name (see table below). The bridge sends
  `keydown`, then `keyup` 120 ms later.
- `type: 'hold'` — `state` names a **posture flag**; the key stays down while it is true.
- `keyCode`/`which` are set explicitly, so engines that read legacy key codes (Phaser 3)
  work.

### Available motions
| Discrete event | Posture flag |
|---|---|
| `jump` | `isJumping` |
| `squat` | `isSquatting` |
| `punchLeft` / `punchRight` | `isPunchingLeft` / `isPunchingRight` |
| `crossPunchLeft` / `crossPunchRight` | `isCrossPunchingLeft` / `isCrossPunchingRight` |
| `uppercutLeft` / `uppercutRight` | `isUppercutLeft` / `isUppercutRight` |
| `armsOverhead` | `isArmsOverhead` |
| `pushup` (push arms forward) | `isPushingFront` |
| `leanLeft` / `leanRight` | `isLeaningLeft` / `isLeaningRight` |
| `highKneeLeft` / `highKneeRight` | `isHighKneeLeft` / `isHighKneeRight` |
| `kickLeft` / `kickRight` | `isKickingLeft` / `isKickingRight` |
| `guard` | `isGuarding` |
| `wideStance` | `isWideStance` |
| `curlingLeft` / `curlingRight` | `isCurlingLeft` / `isCurlingRight` |

The canonical list lives in `MotionBus.edgeMap` (`js/motion-bus.js`).

## 2. (Optional) report score and game over
```js
window.MotionBridge.reportScore(score);    // e.g. every 250 ms
window.MotionBridge.reportGameOver(score); // when the run ends
```
The hub shows the score in its HUD and in the end-of-workout summary.

## 3. (Optional) honour adaptive difficulty and rhythm mode
The hub adapts the pace to the player. Read these globals wherever your game sets speed or
spawn timing:

```js
const speed = baseSpeed * (window.MOTION_DIFFICULTY || 1);       // ~0.47–1.44 (base pace × effort drift)
if (window.MOTION_RHYTHM?.mode === 'rhythmic' && window.MOTION_RHYTHM.beatMs) {
  spawnTimer.delay = window.MOTION_RHYTHM.beatMs;                 // lock obstacles to the beat
}
window.onMotionControl = (action, msg) => { /* any other hub control message */ };
```

## 4. Register the game in the hub
- `index.html`: add a `.game-card` calling `launchMVP('games/your-game.html')`;
- `js/hub.js`: add entries to `GAME_PRIMARY_MOVE` and `GAME_META` (title, aspect ratio, move instructions);
- `js/game-audio.js`: optionally add a chiptune theme in `GAME_MUSIC`;
- `js/circuit.js`: optionally add the game to `WORKOUT_PROGRAM` to include it in the workout circuit.

## 5. Test without a camera
With the hub open, use the browser console:
```js
launchMVP('games/your-game.html');
motionBus.debugFire('jump');          // a tap
motionBus.debugFire('squat', 800);    // hold for 800 ms
```
`debugFire` follows the same pose → key → game path as a real detection.
