# SmartFitness blue refresh implementation plan

## Goal

Apply the approved Illustrated cards style and Strong-inspired blue palette to all ten SmartFitness screens. Keep the library as a card grid and preserve how users find exercises, configure and track workouts, save sessions, and adjust settings.

## Reference and baseline

Open `output/style-previews/strong-inspired/smartfitness-colour-comparison.html` and select **Strong-inspired blue**. The gallery covers desktop and mobile and includes the set log and monthly statistics. Use the captures as a reference for visual hierarchy, colour, spacing, and artwork. Implement the design in the actual React components so filtered counts, selected states, and workout feedback continue to come from app state.

The plan starts from `feature/iterative-ux` at `bc7c03b`. The 63 existing tests pass, the RTMO model check passes, and the Vite production build succeeds with existing dependency warnings. The full format check currently reports `src/components/Celebrate.jsx`. Run the check on changed files and compare the repo-wide result with this baseline.

## Implementation order

### 1. Style the shared shell and Exercise library

**Files**

`src/styles.css`, `src/components/ui.css`, `src/pages/Library.jsx`

- [ ] Update the existing CSS variables and component rules for the chosen palette. Use `#1261C9` for solid primary actions, `#0A52B3` for blue text and focus on light surfaces, `#F5F5F7` for the page, white for cards, and `#F0F1F3` for the artwork surface. Set the stage to charcoal `#181A1E` with lighter blue `#79B7FF` and dark text for its main action. Carry the tokens through hover, focus, disabled, current, and progress states. Use the existing Radix controls.
- [ ] Apply Georgia headings, thin borders, and quieter actions in the desktop sidebar and mobile bottom navigation. Bring the library card grid and toolbar in line with the blue preview. Keep search and filters together, with the exercise name, equipment, muscle groups, camera support, Details, and Set up in predictable positions. Keep the existing accessible labels and favourite controls.
- [ ] Open the app with `npm run dev`. At 1280 px and 390 px, check the card grid, search, both filters, All/Recent/Favourites, and the no-results state. With the keyboard, reach the filters, favourite toggle, and card actions. Open Details for a catalog-only exercise and Set up for a camera-supported exercise. Confirm each route and the visible result count follow the existing app data.

### 2. Prepare and connect the artwork

**Files**

`public/exercises/<exercise-id>/`, `src/components/Preview.jsx`, `src/components/poses.js`, `src/pages/Library.jsx`, `src/pages/Setup.jsx`, `src/pages/SeriesSetup.jsx`, `src/App.jsx`, `src/styles.css`, `src/series-stats.css`. Use `src/domain/library.js` as the source of the catalog IDs and movement instructions.

- [ ] Prepare a locally served, optimized grayscale image showing the start and key position for every catalog ID. Use the Squats, Push-ups, and Biceps curls samples as the art reference and review the other eight against the catalog instructions. Commit production assets under the catalog IDs in `public/exercises/`. Prefer optimized WebP assets for the drawings.
- [ ] Provide a separate square single-pose crop for each of the five exercises available in series. Use the existing shared `Preview` for both treatments, with a compact variant selected by the series list and picker. Keep intrinsic space reserved. Use meaningful alternative text on instructional views and treat adjacent thumbnail art as decorative when the name already identifies the exercise. Use the existing pose renderer as a fallback when an image is unavailable.
- [ ] Confirm all artwork loads from the production build without a remote dependency. Check distinct poses for Sit-ups and Crunches, the two-position reading order, and crops at the existing 42 px picker and 56 px series-row sizes. Confirm the grid controls remain clickable and the larger Details and Setup illustrations stay readable on phones.

| Artwork                         | Catalog IDs                                                                |
| ------------------------------- | -------------------------------------------------------------------------- |
| Movement and series thumbnail   | `curls`, `squats`, `pushups`, `shoulderpress`, `situps`                    |
| Movement in Library and Details | `rows`, `lateralraises`, `lunges`, `calfraises`, `glutebridge`, `crunches` |

### 3. Style details, planning, and the workout flow

**Files**

`src/App.jsx`, `src/pages/Setup.jsx`, `src/pages/SeriesSetup.jsx`, `src/pages/CameraReadiness.jsx`, `src/pages/Workout.jsx`, `src/styles.css`, `src/series-stats.css`, `src/camera.css`, `src/components/ui.css`

- [ ] Apply the shared heading, art, form, and button styles to Exercise details, Workout setup, and Build your series. Keep their large-screen columns and stacked mobile flow. Group the stepper values, plan summary, and check-camera action. Keep series move names, reps, order controls, and removal easy to distinguish.
- [ ] Keep the Camera readiness framing area and Active workout stage dark. Apply the dark palette to framing guides, remaining reps, controls, and progress. Give disabled, paused, lost-tracking, and recovered states visible text and distinguishable treatments. Style the set log and Session review, including the summary metrics and Save/Discard actions. The live video and overlay continue to come from the separate `CameraPreview.jsx`.
- [ ] On the running app, edit a plan and recall a prior plan. Build and reorder a series with both drag and buttons. Exercise the camera-off, permission-denied, and manual start paths. In a session, log reps, open and close the set log, handle a rest, pause/resume, then end and review. Verify both Save and Discard and confirm the appropriate focus and feedback after each action. Also cover normal completion.
- [ ] With a live camera on a supported browser, check ready framing, a valid rep, tracking interruption, recheck, and recovery. Confirm the count holds while tracking is interrupted and that manual mode remains reachable. Check one voice command with microphone access, plus the visible fallback where local speech recognition is unavailable. Record whether hardware or a simulated input supplied each result.

### 4. Style History, Statistics, and Settings

**Files**

`src/App.jsx`, `src/pages/Stats.jsx`, `src/pages/Settings.jsx`, `src/styles.css`, `src/series-stats.css`, `src/components/ui.css`

- [ ] Tune the History table, week/month charts, exact daily totals, and grouped settings to match the blue preview. Use distinct chart series and match each legend swatch to its chart segment. Carry the accent into tabs, switches, sliders, and focus. Preserve saved session data, chart totals, setting values, and their current interactions.
- [ ] Check empty History and Statistics with fresh storage. With an existing saved session and a newly saved session, verify the History values and weekly/monthly totals. Change Settings, reload, and confirm the supported preferences persist. Test chart and settings controls with the keyboard.

### 5. Review the complete app

- [ ] Run `npm test` and `npm run build`. If a fresh checkout needs the model, run `npm run setup:pose` first. Run `npm run format:check` alongside a changed-file formatting check and report any difference from the baseline.
- [ ] Capture the ten screens, set log, and both Statistics periods at desktop and mobile widths. Compare the result with the selected blue preview. At 320, 390, 820, and 1280 px, check for sideways page overflow, readable labels and chart marks, large primary touch targets, text and focus contrast on light and dark surfaces, sensible keyboard focus order, and clear name and state cues for selected filters and workout feedback.
- [ ] Deliver the implemented app with review captures and test results. Record which camera and microphone paths were verified with hardware and which used simulation.

## Acceptance

The blue visual system and editorial styles carry through the whole app. Every exercise in the catalog has a matching two-position illustration, and the series shows readable single-pose thumbnails. Search, filters, favourites, setup, series ordering, tracking, manual counting, session review, saved data, and settings still work through the current entry points.
