# Built-in exercise library

`exercises.json` is the `Exercise[]` (see `../types/exercise.ts`) that ships with
the app: 606 gym exercises with names in tracker style, aliases, muscles,
equipment, tracking type, instructions, tips and, for 494 of them, pictures.
It is generated. Edit the catalogue in `app/scripts/exercise-library/` and
rebuild; do not edit the JSON or the files in `app/public/media/ex/` by hand.

Exercise data by [RepDB](https://repdb.co) (repdb.co). Full credits:
`app/public/media/ATTRIBUTION.md`.

## Rebuilding

```sh
cd app
node scripts/build-exercise-library.mjs      # writes exercises.json and public/media/ex/
node scripts/validate-exercise-library.mjs   # checks the result, prints coverage
```

The build needs a clone of <https://github.com/RepDB/exercise-dataset>. It looks
in `/home/user/repdb/exercise-dataset`; point it elsewhere with `--repdb <dir>`
or `REPDB_DIR`. It reads the clone and never copies raw files into the repo.
Output is deterministic: the same inputs give byte-identical files.

| Option | Effect |
| --- | --- |
| `--repdb <dir>` | Location of the RepDB clone. |
| `--no-media` | Write the JSON only. Use while editing names or text. |
| `--fedb-media` | Also use the free-exercise-db photos mapped in the catalogue (32 exercises). Off by default, see the licence notes. Missing photos are fetched with `curl` into `--fedb <dir>` (default `/home/user/yuhonas/free-exercise-db`). |

`public/media/ex/` is git-ignored, so a fresh checkout has no pictures until the
build has run there. The validator fails when a referenced file is missing.
`validate-exercise-library.mjs --import-names <file>` reports how many names
from a text file (one per line) are a library name or alias. The validator
also runs every name and alias through the app's own matcher
(`names.ts`) and fails if one comes back as a different exercise.

## What is in it

| | Count |
| --- | --- |
| Exercises | 606 |
| With pictures | 494 (404 with two frames, 90 with one) |
| Media files | 1,392 WebP, 4.86 MB in total, largest 10 KB |
| Text from RepDB | 447 exercises |
| Text written for SOMA | 159 exercises (48 of them keep a RepDB picture) |
| Names and aliases | 1,965 (1,359 aliases) |
| Hand-set popularity | 147 staples (60-100); the rest by heuristic (5-58) |

By category: strength 443, core 63, mobility 50, cardio 22, olympic 21,
plyometric 7. By equipment: bodyweight 183, barbell 87, dumbbell 83, machine 53,
cable 51, kettlebell 34, band 32, smith 19, suspension 16, other 13, EZ bar 9,
cardio machine 8, stability ball 8, plate 5, medicine ball 3, trap bar 2. Every
`MuscleId` is the primary muscle of at least five exercises. Run the validator
for the full tables.

## Sources and licences, as read

Each licence, notice and attribution file in the three sources was read in
full. The question for each: may we use it, change it, put it in this public
repository, serve it from a public website, and what credit is owed.

### RepDB/exercise-dataset: used for text and pictures

- Files read: `LICENSE-CODE`, `LICENSE-DATA.md` (RepDB Free Tier License v1.0),
  `ATTRIBUTION.md`, `README.md`, `premium-samples/README.md`.
- `LICENSE-CODE` is MIT and covers the viewer page only. The JSON and the WebP
  illustrations are under the Free Tier License.
- **Use:** allowed: "You may use the dataset and images inside applications —
  apps, websites, research projects — for personal and commercial purposes, at
  no cost" (term 1).
- **Modification:** images "may be resized, cropped, or recolored for in-app
  use" (term 4). The build only resizes and re-encodes them.
- **Public website:** allowed. Serving the pictures and text as part of the app
  is the use the licence describes.
- **Public repository:** not addressed in those words. Term 3 forbids
  republishing the dataset, "or a modified or derived dataset", "as a dataset,
  dataset repository, or API. In-app use only." Read here as allowed for an
  application's own source tree, because the licence names "your project's
  README" as a place for the credit, RepDB's README says to "copy the JSON and
  images into your project", and RepDB's own starter apps keep both in public
  repositories and invite forking them as the exercise library of a workout
  app. What this repository holds is `exercises.json` with RepDB instructions
  and tips for 447 exercises; the pictures are not committed. This is a reading,
  not a statement from RepDB. If certainty is wanted, ask support@repdb.co, or
  keep `exercises.json` out of git as well and generate it like the media.
- **Attribution:** required. A visible link "Exercise data by RepDB (repdb.co)"
  in the app's about or credits screen, the project README or the site footer
  (term 2). It is in this file and in `public/media/ATTRIBUTION.md`; the app's
  About screen has to carry it too.
- **Other terms:** no use of the images as input or training material for
  generative models (term 5); the `premium-samples/` animations are for
  evaluation only (term 6) and are not touched; no warranty (term 7).

### hasaneyldrm/exercises-dataset: nothing used

- Files read: `LICENSE` (MIT plus a "media exception"), `NOTICE.md`, `README.md`.
- **Media** (`images/`, `videos/`, the GIFs): © Gym visual, in that repository
  "with the rights holder's written permission". The licence says cloning "does
  not grant you any license to the media; obtain your own from Gym visual". We
  have no such licence, so the images and GIFs are not used, converted or
  copied. Gym visual's terms page could not be fetched from the build
  environment (HTTP 403), so this rests on the notice alone.
- **Data and instruction text:** MIT, so use, modification and redistribution
  are allowed with the copyright and permission notice. It was still left out:
  of 15 instruction texts read, 6 described the setup or the movement wrongly
  (for example a calf press that bends the knees, a dip machine described as a
  bodyweight dip). The dataset served as a checklist of variants only. No text
  was copied, so no MIT notice is owed.

### yuhonas/free-exercise-db: optional photos, off by default

- Files read: `LICENSE.md` (the Unlicense), `README.md`, and the README of
  `wrkout/exercises.json`, which it credits as its origin.
- On its face the Unlicense allows any use, change and redistribution with no
  credit.
- The photographs are studio pictures of identifiable models, some with
  third-party branding in frame. Neither repository says who made them or how
  they came to be dedicated, and the upstream README points to a separate paid
  product for commercial projects. A public-domain dedication only covers
  what the dedicator owns, so the status of the photographs is treated as
  unverified.
- Decision: the default build ships none of them. The catalogue maps 32
  exercises to photos that were checked against the exercise, and
  `--fedb-media` turns them on if the owner accepts the provenance. Its text is
  not used.

## Rules

### Names and ids

- Names follow Strong and Hevy: movement first, equipment in parentheses,
  `Bench Press (Barbell)`, `Lat Pulldown (Cable)`, `Leg Extension (Machine)`.
  Modifiers go in front in natural order: `Incline Bench Press (Dumbbell)`,
  `Single Arm Row (Dumbbell)`, `Close Grip Bench Press (Barbell)`.
- Names with no parentheses are the ones both trackers write that way
  (`Pull Up`, `Chin Up`, `Push Up`, `Plank`, `Cable Crunch`, `Kettlebell Swing`,
  `T-Bar Row`). `(Bodyweight)` appears only where a loaded twin exists.
- The id is the slug of the name with the equipment first:
  `barbell-bench-press`, `cable-lat-pulldown`, `pull-up`. Ids are stable; do not
  rename an exercise that may already be in someone's history. Change the
  display name and pin the old id with `id=` instead.
- Aliases hold other common names and the exact Strong and Hevy names where
  they differ (`Bench Press - Close Grip (Barbell)`, `Dumbbell Row`,
  `Butterfly (Pec Deck)`, `Triceps Pushdown (Cable - Straight Bar)`). The
  importer (`names.ts`) ignores case, punctuation, word order and plurals, and
  under that rule no name or alias points to two exercises; the build and the
  validator both enforce it. That is why `Cable Crossover` has no "High to Low
  Cable Fly" alias: it would read the same as `Low to High Cable Fly`.
  Measured against name lists taken from public projects, 248 of 271 Strong
  names and 425 of 458 Hevy names are a library name or alias. One of those is
  a false friend: Hevy's "Elbow to Knee" floor crunch reads the same as
  `Knees to Elbows`, the hanging movement. The rest are activities (Yoga,
  Skiing, Stretching), users' own entries and rare band or suspension variants.
- One entry per movement and implement. Weighted and unweighted forms of a
  bodyweight lift are one exercise (`Pull Up` also answers to
  `Pull Up (Weighted)`); machine-assisted forms are separate.

### Classification

All of it is set by hand in the catalogue; the sources supply text and
pictures only.

- `primary`: one or two prime movers, counted as a full set. `secondary`: the
  rest, counted as half. Conventions: brachialis counts as biceps,
  brachioradialis as forearms, rotator cuff as rear delts, rhomboids and middle
  traps as upper back, erectors as lower back, gluteus medius as abductors only
  when abduction is the movement, hip flexors as quads in stretches, tibialis
  as calves.
- Deadlift is lower back and glutes with hamstrings, quads, traps, lats and
  forearms secondary; Romanian and stiff-leg deadlifts are hamstrings and
  glutes; sumo is glutes and quads.
- `equipment` comes from the word in parentheses. Rings count as `suspension`;
  sleds, ropes, the ab wheel and similar are `other`.
- `tracking`: `weight_reps` by default; `bodyweight_reps` for bodyweight,
  suspension and stability-ball work; `weighted_bodyweight` for bodyweight lifts
  that are commonly loaded (pull-up, chin-up, dips, push-up, inverted row, back
  extension, crunch, sit-up); `assisted_bodyweight` for `(Assisted)`;
  `reps_only` for band work and drills; `duration` for holds and stretches;
  `distance_duration` for cardio; `weight_distance` for carries and sleds.
- `category`: `core` when the trunk is the target, `olympic` for the lifts and
  their pulls, `plyometric` for jumps, `mobility` for stretches and warm-up
  drills, otherwise `strength`.
- `unilateral` marks work done one side at a time, lunges and split squats
  included.
- `popularity`: 60-100 set by hand for 147 staples. Others get a score from
  equipment, category, compound or isolation, level, variant words in the name
  and whether a picture exists, capped at 58 so staples always sort first.

### Text

- RepDB instructions and tips are used as written, minus filler steps
  ("Repeat."), with at most three tips.
- Where RepDB has no entry (117 exercises) or its text was too terse for a
  staple lift (42 exercises), instructions and tips were written for SOMA in
  `scripts/exercise-library/text/`.
- Every exercise has at least three steps and two or three tips.

### Media

- `/media/ex/<id>.webp`: 160 px thumbnail, made from the last frame.
- `/media/ex/<id>_1.webp`, `<id>_2.webp`: 320 px stills, start and end position
  (`media.frames`). Holds and stretches have one frame.
- There is no `media.anim`. The only animations among the sources are the Gym
  visual GIFs, which are not licensed to us, and RepDB's paid previews. The UI
  can alternate the two frames.
- A picture is only attached where it shows that exercise. Reviewed by eye: all
  RepDB illustrations once, then the generated frames of all 494 exercises next
  to their final names and muscles, the 140 staples at larger size and 54
  exercises next to their instructions as well. Seven RepDB drawings show
  something other than their title and are not used as drawn: the barbell floor
  press (drawn with a dumbbell) and the incline Smith press (drawn as an
  overhead press) have no picture; the barbell sumo squat, the second rear delt
  fly and the close-grip pull-up are left out; the hanging leg raise and toes
  to bar use frames from other RepDB records that show the right end position.

## Editing

Catalogue lines live in `scripts/exercise-library/catalog/*.txt`:

```
Name | primary / secondary | flags | sources | aliases
Bench Press (Barbell) | ch / fd,tri | Cp L2 pop=100 | r:bench-press | Barbell Bench Press; Flat Bench Press
```

- Muscle codes: `ch fd sd rd bi tri fa tr lat ub lb abs obl gl q ham add abd cal neck`.
- Flags: `Cp Cl Cs` compound push, pull, static; `Ip Il Is` isolation; `L1 L2 L3`
  level; `uni`; `hold` (timed, static); `eq=`, `t=`, `cat=`, `pop=`, `id=`.
- Sources: `r:<id>` RepDB record for text and picture; `m:<id>` picture only,
  or `m:<id>.start,<id>.main` to choose frames; `nomedia` keeps the text of
  `r:` without its picture; `f:<id>` free-exercise-db photos for `--fedb-media`.
- A line starting with `!` sets defaults for the lines below it (`! cat=core`).
- Text blocks in `scripts/exercise-library/text/*.txt` start with `@ Name`;
  `1.` lines are steps, `*` lines replace the tips, `+` lines add a tip.

The build stops with a list of problems when an entry has no text, a name or
alias is used twice, or a source id does not exist.

## Known gaps

- 112 exercises have no picture, 7 of them staples: Triceps Rope Pushdown,
  Calf Press on Leg Press, Incline Chest Press (Machine), Low to High Cable Fly,
  Lat Pulldown (Machine), Iso-Lateral Row (Machine) and Incline Bench Press
  (Smith Machine). `--fedb-media` covers five of the seven.
- No moving demonstrations (see Media).
- Activity entries from other trackers (Yoga, Climbing, Skiing, Stretching) are
  not in the library.
- RepDB pictures have a light blue background; they are not recoloured for the
  dark theme.
