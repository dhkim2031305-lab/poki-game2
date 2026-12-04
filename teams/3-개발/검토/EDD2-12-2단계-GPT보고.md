# Hero command refactor

Line numbers refer to the updated `src/game.js`.

## Changes

| Lines | Change |
| --- | --- |
| 590–595 | Initialized the round hero with a local controller and a fresh command. Added the single-hero `G.fighters` array. |
| 641–642 | Added the shared command factory and the local discrete-action queue. |
| 721, 749–753, 829, 951 | Queued touch invulnerability, mouse chords and double-clicks, touch skill releases, and keyboard skills and invulnerability at their existing handler sites. The mouse and keyboard paths capture the cursor target in the handler. Touch captures the drag target on release and leaves taps eligible for auto-targeting. The original scene, pause, item-pick, pointer, and repeat checks still surround these paths. |
| 740–747, 837–843 | Kept the hero's attack lock for every controller and limited its input-clearing side effects to the local controller. Input resets also discard actions waiting in the local queue. |
| 980–992 | Added the local snapshot. It calls the existing movement reader, copies its result and the exact held/buffered attack conditions, copies the cursor's ground aim, and transfers the action queue. During hitstop it transfers actions and aim without sampling movement or continuous attacks. |
| 1105–1110, 1192–1199 | Melee and ranged use command aim to distinguish explicit aim from enemy assistance. The facing block applies the command's aim before attacks, and the existing touch overrides retain their priority. |
| 2061–2072, 2500–2506 | Mounted aim and Türkiye's orbit blades use command coordinates for point aiming and keep the local stick direction and, for mounted aim, stick distance. |
| 2688–2698 | Skills use their action target first. Targetless local skills use existing auto-targeting, while other controllers can use their command aim if supplied. The existing skill guards and cast queue still run in `useSkill`. Invulnerability still uses its existing guards at lines 1256–1258. |
| 5457–5474, 5476–5506 | Consumed discrete actions once in queue order before hero movement and attacks. Movement and continuous attack selection use command fields. Buffer consumption, including the mounted basic shot's two-buffer reset, is restricted to the local controller. |
| 5817–5832 | Kept local buffer aging and mouse click recognition ahead of the hitstop check. A frozen step can execute discrete actions while movement, combat clocks, and effects stay frozen. |

`action(id)` at lines 1002–1040 has no skill or invulnerability branch. Menu, title, selection, and result routing were left as written.

## Direct input reads retained

- Lines 694–843 and 916–977 keep the raw input and gesture handling, menu routing, and input resets. `cursorTarget` at line 757 intentionally reads the event-time cursor for skill targets, including the PC visual marker. Mouse movement updates the projected cursor after processing button transitions, in the same order as before. The debug accessors remain at line 697.
- Lines 980–992 and 5819–5823 are the local controller reads for aim, held buttons, buffer aging, delayed mouse clicks, and the two distinct stick activation rules.
- Lines 1108–1109 keep the local melee arrow's drag-direction override. Lines 1194–1198, 2064–2071, 2503–2505, and 5482 keep the right stick's raw direction and analog magnitude. These are directional gestures and can be active alongside other aim state. Encoding both in a single point would require changing their precedence or adding command fields.
- Line 5479 keeps local tap-to-move obstruction bookkeeping at the point where actual displacement is known. Lines 5488–5489 retain the local mouse's projection distinction so facing uses the original chest-height geometry. Line 5499 keeps the touch hold threshold after movement, where the preview uses the hero's new position. Touch skill aim reaches combat through the action's `target` field.
- Lines 3183–3273, 5156–5157, and 6816–6844 keep raw touch aim, tap-marker, and touch-control drawing state for immediate UI feedback. The enemy-assistance helpers `aimAt` and `autoTarget` at lines 1093 and 2629 already use hero and enemy state.

## Verification and uncertainties

- `node --check src/game.js` passed. An in-memory Node smoke check covered keyboard movement, tap-to-move, attack buffering, stick suppression while an arrow is held, cursor sampling, ordered one-shot action execution during hitstop, and isolation of a non-local command from the local queue.
- Browser play, touch gestures on a device, and visual parity were not verified. Discrete actions now run at the next eligible fixed step. On an active step, effects update before the hero drains its actions, and movement is sampled before those actions are executed. Cases where a skill lands on the same step as an effect or changes the hero's position immediately could observe that ordering. A pause, focus loss, item pick, or round reset before dispatch clears pending local actions along with other local input.
