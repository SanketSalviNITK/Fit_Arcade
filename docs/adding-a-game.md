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

**Quick start:** copy `games/_template.html`, a dependency-free game that already reacts to two
motions and reports its score, and change it into your own game.

**Same-site requirement:** the hub only exchanges messages with game pages served from its own
origin, so your game file must live in `games/` on the same site. A game hosted on another
domain cannot be embedded; copy its files into `games/` instead.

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
| `armFlap` | `isArmFlap` |
| `latPull` | `isLatPull` |

These are all 22 discrete events. The canonical list lives in `MotionBus.edgeMap`
(`js/motion-bus.js`). Use only these names: a new motion needs changes to `PoseDetector` and
`MotionBus`, plus a coach animation and tests, so please open an issue first.

### Rep counting follows your `MOTION_MAP`
When your page loads, the bridge automatically sends the hub a `ready` message listing the keys
of your `MOTION_MAP`. The hub then counts reps only for those motions, so a player's arm swing
does not add reps to a leg-only game. You do not need to call anything for this.

## 2. (Optional) report score, game over and victory
```js
window.MotionBridge.reportScore(score);                  // e.g. every 250 ms
window.MotionBridge.reportGameOver(score);               // when the run ends in failure
window.MotionBridge.reportVictory(score, { boss: 'X' }); // when the player wins (extra fields optional)
```
The hub shows the score in its HUD and in the end-of-workout summary.

## 2b. (Optional) pause and heart-rate data
```js
window.MotionBridge.onPause((paused) => { /* stop or resume your game loop */ });
window.MotionBridge.onBio((bio) => {
  // bio = { bpm, zone, confidence, restHR, targetHR }; also readable as window.MOTION_BIO
  if (bio.confidence >= 0.3) { /* treat bio.bpm as a usable estimate */ }
});
```
The heart-rate estimate comes from the webcam (rPPG). It is experimental, so check
`confidence` before relying on it.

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
Registration is a **single entry** in `js/games-registry.js` — the only change outside your own game file.

Append one object to the `GAMES` array in `js/games-registry.js`:

```js
{
    file: 'games/your-game.html',
    title: 'YOUR GAME TITLE',
    ar: 1.3333,                              // stage aspect ratio (e.g. 4/3 or 2)
    target: 'Legs · Cardio',
    banner: 'assets/sprites/rooftop/city_mid.png',
    accent: '#00e5ff',
    desc: 'One-sentence description shown on the arcade cartridge card.',
    primaryMove: 'jump',                     // default coach cue before live game cues
    muscleGroup: 'Legs & Parkour',           // analytics coverage ring bucket
    circuit: { exercise: 'JUMP DRILLS', target: 'Legs', phase: 'HIIT' }, // optional
    music: { tempo: 140, root: 220, wave: 'square', hat: true, lead: [0, 3, 5, 7], bass: [0, 7] }, // optional
    controls: [
        { action: 'Jump', short: 'Jump', move: 'Jump', key: 'SPACE' },
        { action: 'Duck', short: 'Duck', move: 'Squat (hold)', key: '↓ HOLD' }
    ],
    // Community submissions: include these two fields so your credit badge appears on the card & HUD
    community: true,
    author: { name: 'Your Name', handle: 'your-github', url: 'https://github.com/your-github' }
}
```

The arcade deck grid and game count in `index.html`, HUD controls (`js/hub.js`), chiptune soundtrack (`js/game-audio.js`), custom circuit picker (`js/circuit.js`), and analytics muscle-group map (`js/engagement.js`) all read automatically from `js/games-registry.js`.

You never need to edit `index.html`, `js/hub.js`, `js/motion-bus.js`, `js/motion-bridge.js`, `js/pose-detector.js` or any other game.

## 5. Automated compatibility & security check
Every Pull Request runs both `npm test` and `npm run verify:games` automatically in GitHub Actions. Community games (`community: true`) must pass:
- Valid `window.MOTION_MAP` using only the 22 canonical events + `../js/motion-bridge.js` import
- Valid `author.name` (and `https://` `author.url` if provided) in `js/games-registry.js`
- File size `<= 2 MB`
- No network exfiltration (`fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`), no direct camera/mic calls (`getUserMedia`), no `document.cookie`, no `window.parent.document` / `eval`, and only local `../js/` or allowlisted Phaser 3 / Three.js scripts

## 6. Test without a camera
With the hub open, use the browser console:
```js
launchMVP('games/your-game.html');
motionBus.debugFire('jump');          // a tap
motionBus.debugFire('squat', 800);    // hold for 800 ms
```
`debugFire` follows the same pose → key → game path as a real detection.

Then run `npm test` and `npm run verify:games` (both must pass) and open a pull request using the template. Once approved and merged by the maintainer, your game deploys live with your developer credit!
