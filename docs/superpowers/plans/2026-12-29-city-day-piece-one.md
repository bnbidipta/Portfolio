# City Day, Piece One: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The city unfolds from a paper map, follows the visitor's time of day, and Nestora has a lift that tells its story.

**Architecture:** Timing and colour rules live in small pure modules with tests (`daylight.js`, `opening.js`, `ride.js`). `world.js` gets three settings that every shader reads: hour, sketch, rise. The lift is a separate three.js scene (`lift.js`) drawn through the same renderer, with its cards as page text.

**Tech Stack:** three.js 0.160.0 and anime.js 5.1.0 (both unchanged), `node:test`. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-29-city-day-design.md`

## Global Constraints

- Opening 6 s, same on every visit, any tap or key skips it. Work button usable from the first second.
- Device clock only. Sunrise 6:00, sunset 18:30.
- Cards at most 18 words, 7 s a floor, steady speed, crash about 1 s.
- `prefers-reduced-motion`: no opening, ride or crash; fade to the case study.
- `/work/` pages, `/#work`, `/#<id>` and the flat (no-WebGL) view keep working.
- Sound silent until switched on.
- Touch targets at least 44 px; no overlap at 360 px.
- Public repo: no company names, no project screenshots. 97.6% always with "500 synthetic briefs".
- Temp files on D:. One 3D browser check at a time.
- Work on branch `city-day` cut from `main`. Merge only on the user's OK.

## Review Focus

1. Escape, Down, Skip or a tab switch in the middle of the ride or crash: never stuck, figure always back on the street. (Task 6)
2. Skipping the opening in its first half second, or opening Work during it: the city ends fully risen and coloured. (Task 4)
3. Slider crossing midnight, and a page left open past midnight: light moves smoothly, no jump. (Task 1)
4. Saved visits missing, broken or blocked by the browser: city still loads, towers are sketches. (Task 3)
5. Turning the phone or resizing mid-ride: figure and card both stay visible. (Task 6)

---

### Task 1: The hour, as numbers

**Files:** Create `daylight.js`, `daylight.test.mjs`.

**Produces:**
- `hourOf(date: Date) -> number` (0 to 24, local time)
- `light(hour: number) -> { night, sun:[x,y,z], ambient:[r,g,b], direct:[r,g,b], fog:[r,g,b], sky:{deep,cob,lite,pale} }`; `night` is 0 to 1, colours are 0 to 1
- `clockText(hour: number) -> string`, for example `"6:40 pm"`

- [ ] Write failing tests:
```js
assert.equal(light(12).night, 0);
assert.equal(light(0).night, 1);
assert.ok(light(18.5).night > 0.2 && light(18.5).night < 0.8);
assert.deepEqual(light(24), light(0));
for (let h = 0; h < 24; h += 0.05) assert.ok(Math.abs(light(h + 0.05).night - light(h).night) < 0.1);
for (let h = 0; h < 24; h += 0.25) assert.ok(light(h).sun[1] > 0.15); // light never comes from below
assert.equal(clockText(18 + 40 / 60), '6:40 pm');
assert.equal(clockText(0), '12:00 am');
assert.equal(clockText(23.9999), '12:00 am'); // rounds to the next minute
```
- [ ] Run `node --test daylight.test.mjs`; expect module not found.
- [ ] Implement by blending keyframes at 0, 5, 6, 8, 12, 16, 18, 18.5, 19.5 and 24. The night keyframe holds today's exact colours, so night looks as it does now: fog `(.15,.25,.40)`; sky deep `(.05,.10,.30)`, cob `(.12,.29,.64)`, lite `(.40,.62,.86)`, pale `(.86,.90,.76)`; light direction `(.55,.62,-.56)`.
- [ ] Tests pass. Commit.

### Task 2: Day and night in the city

**Files:** Modify `world.js` (shaders, `U` at ~491, sky ~501, `update` ~1133), `index.html` (clock button, panel, frame loop).

**Consumes:** Task 1.
**Produces:** `world.setHour(hour)`; shared uniforms `uNight`, `uAmb`, `uDir`; `now()` in `index.html`, returning the previewed hour, else the real one.

- [ ] Sky: the four colours become uniforms. Stars and moon fade with `uNight`; a painted sun disc with the same rings shows by day.
- [ ] Buildings, ground, trees, people, cars: base colour lit by `uAmb` and `uDir`. Multiplied by `uNight`: lit windows, shop glow, lamp pools, river lamp reflections, sign flicker, glow points. By day windows are pale sky reflections.
- [ ] `setHour` changes the existing uniform values in place, because the figure shares `U.uLight`. Building clocks show the same hour.
- [ ] Clock button (44 px, beside Sound) opens a panel: `<input type="range" min="0" max="1439" step="5">` labelled "Time of day", with `aria-valuetext` from `clockText`, and a "Now" button. The light eases to a new hour over 0.6 s, the short way round midnight.
- [ ] Browser check `S/day.mjs`: screenshots at 6:10, 12:00, 18:20 and 22:00, at 1280 and 390 px. Night must match the current site by eye; at noon no window glows; no console errors.
- [ ] `node --test` passes. Commit.

### Task 3: Pencil and rise

**Files:** Modify `world.js` (the `FOG` chunk at 64, `BUILD_VS`, `LINE_VS`, `TREE_VS`, `PAINT_VS`, `POST_FS`), `index.html` (`markSeen`, `exitDoor`, `hidePage`).

**Produces:**
- `world.setFill(r)`: colour reaches `r` metres from the plaza; the rest is pencil on paper
- `world.setRise(k)`: 0 flat, 1 full height, nearer blocks first
- `world.setSketch(id, k)`: 1 pencil, 0 painted, for one tower; colour climbs from the door up
- `world.setPaint(k)`: strength of the paint effect, 0 to 1

- [ ] Put the pencil look in the shared `fogIt` step, which every city shader already ends with: paper `#f3ead6`, pencil `#3b3a44`, hatching by brightness, tinted by `uAmb` so sketches belong to the hour. The sky gets the same treatment itself.
- [ ] Hatch lines at least 0.25 m apart in the world, so the paint effect doesn't smear them.
- [ ] Rise squashes height after the shader has saved the true position, so windows don't slide.
- [ ] Towers start as sketches unless in `seen`; signs stay in colour. Leaving a tower by any route runs `setSketch(id, 0)` over 1.5 s. The empty plot stays a sketch.
- [ ] Browser check `S/pencil.mjs`: tower sketched at noon and at night; coloured after opening and closing its case study, and after a reload; saved visits set to `"{bad"` still loads with sketches; frame time within 10% of `main`.
- [ ] Commit.

### Task 4: The opening

**Files:** Create `opening.js`, `opening.test.mjs`. Modify `index.html` (`#loading`, `body.intro` rules ~135, `skipIntro` ~1426, `intro` ~1671), `world.js` (`plan` export).

**Consumes:** Task 3.
**Produces:**
- `openingAt(t: number) -> { unfold, map, rise, fill, paint, camera, done }`, all 0 to 1 except `done`
- `world.plan`: `{ blocks: [[x, z, w, d]], projects: [{ id, name, x, z }] }`, taken from the real city
- `makeMap(world) -> { group, set(unfold, alpha), dispose() }`

- [ ] Write failing tests:
```js
const a = openingAt(0), z = openingAt(6);
assert.deepEqual([a.unfold, a.rise, a.fill, a.done], [0, 0, 0, false]);
assert.deepEqual([z.unfold, z.map, z.rise, z.fill, z.paint, z.camera, z.done], [1, 0, 1, 1, 1, 1, true]);
assert.equal(openingAt(1.5).unfold, 1);   // flat before anything rises
assert.equal(openingAt(1.5).rise, 0);
assert.equal(openingAt(3.2).rise, 1);     // standing before colour arrives
assert.equal(openingAt(3.2).fill, 0);
assert.deepEqual(openingAt(99), z);
```
- [ ] Run; expect failure. Implement; expect pass.
- [ ] Map: eight hinged panels (four along, two across) with creases, lying over the island. The drawing is one canvas made from `world.plan`: streets, park, river, tower landmarks with names, a compass, pencil wobble. It fades out as the ground sketch under it takes over.
- [ ] Replace the flight with this timeline. `skipIntro()` jumps to the values at `t = 6`.
- [ ] Loading screen becomes the folded map on paper, so the unfold carries on from it.
- [ ] `#topBtns` stays visible and clickable above loading and opening at every width. Opening Work during the opening also skips it.
- [ ] Browser check `S/opening.mjs`: Work is clickable within 1 s of first paint at 390 and 1280; stills at 0.5, 1.5, 3, 4.5 and 6 s; skip at 0.3 s ends fully risen and coloured; `/#nestora` and reduced motion have no opening.
- [ ] Commit.

### Task 5: The ride, as numbers

**Files:** Create `ride.js`, `ride.test.mjs`. Modify `projects.js` (`FLOORS`), `build.test.mjs`.

**Produces:**
- `FLOORS.nestora: [{ title, text, art }]`, six entries, copy exactly as in the spec
- `createRide(count) -> { step(dt), hold(bool), top(), drop(), state }`, where `state = { phase, y, floor, card }`; `phase` is `'up' | 'roof' | 'fall' | 'bump' | 'out' | 'done'`, `y` is in floors, `card` is opacity

- [ ] Write failing tests:
```js
const run = (r, s) => { for (let i = 0; i < Math.round(s * 60); i++) r.step(1 / 60); };
let r = createRide(6); run(r, 3.5);
assert.equal(r.state.floor, 0); assert.equal(r.state.card, 1);
const y1 = r.state.y; run(r, 1); const y2 = r.state.y; run(r, 1);
assert.ok(Math.abs((r.state.y - y2) - (y2 - y1)) < 1e-6);        // steady speed
r.hold(true); const y3 = r.state.y; run(r, 5); assert.equal(r.state.y, y3);
r.hold(false); run(r, 60); assert.equal(r.state.phase, 'roof');
r.drop(); r.drop(); run(r, 1.1); assert.notEqual(r.state.phase, 'fall'); assert.equal(r.state.y, 0);
run(r, 5); assert.equal(r.state.phase, 'done');
r = createRide(6); r.hold(true); r.drop(); run(r, 6); assert.equal(r.state.phase, 'done'); // leaving beats pausing
r = createRide(6); r.top(); run(r, 2); assert.equal(r.state.phase, 'roof');
```
  And in `build.test.mjs`: every `FLOORS` text has at most 18 words, and any text with "97.6%" also has "500 synthetic briefs".
- [ ] Run; expect failure. Implement; expect pass. Commit.

### Task 6: Nestora's lift

**Files:** Create `lift.js`. Modify `world.js` (`render(view = scene)`), `index.html` (`enterDoor`, `exitDoor`, frame loop, new `#lift` markup and CSS).

**Consumes:** Task 5; `world.setSketch` from Task 3.
**Produces:** `createLift(world, me) -> { scene, open(project, floors), update(state, dt), close() }`.

- [ ] Room: open-front cage with rails and cable, fixed in view; the shaft walls slide past. Six pencil drawings on canvas, one a floor, as listed in the spec. Light through the shaft follows the hour.
- [ ] The figure moves into the lift scene for the ride and back to the city after. It looks at each drawing, then at the visitor, and holds the rail.
- [ ] Layout: desktop has the lift left and the card right; phones have the lift on top and the card in the lower third. Recalculated on resize.
- [ ] Cards are page text in a dialog named after the project. Buttons: Pause, Skip to the top, Down. Holding the pointer or Space pauses; Escape means Down; focus returns to the page after.
- [ ] Only towers with `FLOORS` get the lift; others open the case study as now. Direct links and the Work list still open the case study.
- [ ] Roof: back in the city view, the figure stands on Nestora's top ledge. The card shows the result, "Try it live", "Read the full case study" and "Down". Closing the case study returns to the roof.
- [ ] Crash: 1 s fall with a small camera shake, bump, dust, door opens, figure wobbles out dizzy and shakes it off, tower takes its colour.
- [ ] Browser check `S/lift.mjs`: full ride at 1280 and 390 with a still of every floor (figure and card both visible, not overlapping); Escape at 2 s; Down pressed twice; Skip then Down; hidden tab for 5 s; 390 to 844 px turn mid-ride. Each ends on the street with controls working.
- [ ] `node --test` passes. Commit.

### Task 7: Sounds

**Files:** Modify `music.js`, `music.test.mjs`, `index.html`.

**Produces:** on the existing music object: `rustle()`, `hum(on: boolean)`, `crash()`.

- [ ] Failing tests with the existing fake context: none of the three makes a sound before `toggle()`; `hum(true)` twice starts one hum; `hum(false)` and `toggle()` off both stop it.
- [ ] Implement and connect. Browsers block sound before a click, so the rustle plays only when sound was switched on before the opening. Tests pass. Commit.

### Task 8: Check and hand over

- [ ] `node build.mjs`, then `node --test`: all pass.
- [ ] Re-run every browser check, one at a time, plus the older ones: 360 px, script off, WebGL off, `/#work`, `/#nestora`.
- [ ] Compare frame time and load time with `main`; fix anything more than 10% slower on the phone setting.
- [ ] One fresh review of the whole branch, using the Review Focus list. Fix what matters.
- [ ] Add `docs` to `.vercelignore`. Ask before pushing, then open a PR and share the preview link.
- [ ] **Stop. The user tries it before piece two or any merge.**
