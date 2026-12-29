# The city that draws itself: design

Status: approved 2026-12-29. Piece one in progress.

## Why

The portfolio should show one person who brings ideas and owns the whole journey, not only a product manager with a list of work. The visitor sees that happen: a paper map becomes a sketch, the sketch becomes a city, and each tower tells one project from problem to result. The job title stays "AI product manager".

## What a visitor sees

1. **The map (about 6 seconds).** A hand-drawn paper map unfolds along its creases. It is a drawing of this city: same streets, park, river and tower positions, with each project marked. The buildings rise out of it as pencil sketches. Colour spreads from the plaza outwards, in the light of the visitor's own time of day, while the camera comes down to the figure.
   Everyone gets the same opening on every visit. A tap or key skips it. The Work button is there from the first second.
2. **The day.** The city follows the clock on the visitor's device, from sunrise to night. No location is asked for. A small clock button opens a slider to preview any hour; "Now" goes back.
3. **Sketched towers.** Filler buildings are painted. The project towers stay pencil on paper until visited, so they stand out. After a visit, colour climbs the tower (and its windows light up at night). It stays coloured on that device.
4. **The lift.** Walking in the door puts the figure in an open-front lift inside the tower. It rises at one steady speed and never stops by itself. Each floor slides past with a large pencil drawing on its wall and a short card beside it. The figure is visible all the way.
5. **The roof.** The figure steps out on top of the tower, with the city around it at the current hour. Here are the result, the project link and the full case study.
6. **The way down.** From any floor or the roof, "Down" drops the lift in about a second: bump, puff of dust, and the figure wobbles out, unhurt. Then the tower takes its colour.
7. **The end.** When all five towers are coloured: kites by day or fireworks by night, then the contact card at the empty plot, with the sign "What should we build here?"

## The floors

| Floor | Says |
|---|---|
| Ground | The problem |
| 1 | Who it is for |
| 2 | The idea |
| 3 | Where AI helps, and where it doesn't |
| 4 | What I built |
| 5 | How I checked it |
| Roof | Result, link, full case study |

- At most 18 words a card, 7 seconds a floor, so about 42 seconds for six floors.
- Hold anywhere to pause, or use the Pause button. "Skip to the top" is always there.
- A floor with nothing true to say is left out.

### Nestora's cards (draft)

| Floor | Card | Drawing |
|---|---|---|
| The problem | Loose briefs must become rooms that fit and pass building codes. Mistakes surface late and get costly. | Crumpled note beside a plan with a room that doesn't fit |
| Who it is for | A Mumbai family building two storeys on a 30 by 40 ft plot, or fitting out a flat. | Family standing on an empty plot |
| The idea | One house, one record. Floor plan, structure, services, paint and quantities all come from the same place. | One house pulled apart into layers |
| Where AI helps | AI only reads the family's words. It never sets a dimension; a solver and five rule checks do. | Speech bubble going into a machine, ruler coming out |
| What I built | Fourteen calculation services and the checks run behind one 3D house you can switch between views. | House on a workbench with labelled wires |
| How I checked it | 97.6% of layouts passed every check first time, on 500 synthetic briefs. Only 69.2% were feasible. | Stack of plans, a tick and a red pencil |
| Roof | Live, Phase 1 Mumbai pilot. | The real city |

The drawings are new and made for the site. They are never described as early sketches from the projects.

## Limits

- The painted style, the figure, walking, climbing and swinging stay as they are.
- `/work/` pages, `/#work`, `/#nestora` and the simple list keep working. A direct project link opens the case study, not the lift.
- Visitors who ask their device for less motion get no opening, ride or crash: a finished city and a fade to the case study.
- Sound stays off until turned on. Then: paper rustle, lift hum, crash.
- Phones get the same visit with lighter graphics. Slow devices keep the existing fallback.
- No new packages, no location request, no tracking.
- Only facts from the projects or from you. The 97.6% always carries "500 synthetic briefs". No company work, no project screenshots.

**It would be a failure if** someone in a hurry has to wait to find the work, the sketch style makes towers hard to find, or daylight looks like the night city with the brightness turned up.

## Approaches considered

1. **One city, relit and redrawn by its own shaders (chosen).** Hour, sketch and rise are settings on the materials that exist today. Every building, tree and car changes together, and any hour is possible. The cost is retuning colours that were made only for night.
2. **Two separate looks, day and night, cross-faded.** Easier to tune, but sunrise and sunset would be a blend of two pictures, and it draws the city twice on phones.
3. **A filmed opening and pre-drawn lift.** Smooth on any device, but a heavy download, always the same hour, and the figure and city would not be live.

For the lift, the inside is its own small room that replaces the city on screen during the ride. Cutting a real shaft into the painted tower would cost more and run slower, and nobody would see the difference. Cards are normal page text, so they stay sharp and screen readers can read them.

## Calls I made

- Sunrise is 6:00 and sunset 18:30 everywhere. True times need a location, which we agreed not to ask for.
- Project signs stay readable in colour while the tower is a sketch.
- The heavy paint effect is off during the opening and fades in at the end. This keeps the pencil lines sharp and the opening smooth on phones.
- A tower counts as visited when you leave the lift or open its case study.
- The empty plot stays a sketch for good.
- Work can be opened during the loading screen too, not only during the opening.

## Order

1. **Piece one:** time of day, sketch and opening, Nestora's lift. On its own branch with a preview link. Stop for you to try it.
2. **Piece two:** Ledger and Overtone.
3. **Piece three:** OneRead and MyOutfits.
4. **Piece four:** the celebration and the empty plot.

Until its lift exists, each other tower is a sketch that opens its case study as today, then takes its colour.
