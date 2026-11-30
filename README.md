# SmartFitness

SmartFitness is a local desktop workout app for CS3483. Plan single exercises or series, track movements with the camera, control a session by voice, and review saved workouts.

## Quick start

Requires **Node.js 22.12+**, npm, and Chrome with WebGPU and on-device speech support. The model setup command uses `unzip`.

```sh
git clone https://github.com/Yorick1014/SmartFitness.git
cd SmartFitness
npm ci
npm run setup:pose
npm run dev
```

Open **http://127.0.0.1:4173** in Chrome. On macOS, `Launch SmartFitness.command` starts the app after dependencies and the optional camera model are set up.

```sh
npm test           # session and library rules
npm run build      # production bundle → dist/
npm run preview    # serve production build on port 4174
```

If port 4173 is busy, stop the old prototype/server first. Keep the same URL/port to retain browser-local history. Vite can use the next port automatically; check its printed URL.

## Camera counting

Camera counting supports **biceps curls, squats, push-ups, shoulder presses, and sit-ups**, including series composed of these moves. Every library exercise supports manual counting.

The setup command downloads OpenMMLab’s [RTMO-L Body7 ONNX archive](https://github.com/open-mmlab/mmpose/blob/main/configs/body_2d_keypoint/rtmo/body7/rtmo_body7.md), verifies its SHA-256, and saves the model at `public/models/rtmo-l.onnx`. If you already have the archive, run `npm run setup:pose -- /path/to/archive.zip`. You can also extract `end2end.onnx` to the model path yourself. Install the model before building the production bundle.

Choose a supported exercise, select **Begin camera workout**, and select **Enable camera**. Follow that exercise’s framing guide. The preview shows the skeleton, measured angle, and movement phase. Tracking waits when joints disappear or multiple people enter the frame. **Use manual counting** retains your progress. Video stays in the browser, and History stores workout summaries.

## Voice controls

On a setup screen, install Chrome’s English voice pack if prompted, choose **Enable voice commands**, and grant microphone permission. Say **Start** to launch the selected plan. During a workout say **Enable camera**, **Pause**, **Resume**, **Skip rest**, or **Finish workout**. Say **Confirm finish** to review results or **Cancel** to continue. You can prefix any command with **SmartFitness**. Chrome runs recognition on-device. The mic stops when you disable listening or leave the workout, setup, or settings screen.

Enable **Spoken counts and alerts** in Settings for rep counts, rest cues, and tracking alerts. Voice commands and spoken feedback are separate controls.

## Workout

- Pick sets, reps per set, rest seconds and optional load in kg.
- A simulated workout adds one rep every three seconds. Camera and manual counting advance only when a rep is detected or entered.
- Reps remaining count down and rest starts automatically when the target is met. In a simulated workout, **Finish set** also marks the current set complete.
- **Sets** opens the log: current set, previous load, editable kg and completed reps.
- Use **Add rep** and **Remove rep** to correct the current set. The session summary also lets you correct each set or move before saving.
- Pause freezes active work or rest. Adjust the current break by 15 seconds using minus/plus, including while paused; reducing it to zero advances to the next set. Adjustments are limited to 10 minutes. Skip rest when ready. End early to review/save the work completed.
- History, favourites, recent exercises and settings stay in this browser. Existing `smartfitness.v1` history is retained.

## Code map

```
src/
  pages/        Library, setup and workout React screens
  components/   Reusable animated preview and pose geometry
  hooks/        Workout lifecycle and timer cleanup
  domain/       Pure session rules and exercise catalogue
  services/     Browser storage, RTMO-L inference and local speech recognition
```

UI state uses React hooks; no global event handlers or HTML string renderer. An individual session has one exercise and a fixed rep target for each set; a series runs an ordered sequence with a separate target per move. Active time excludes rest and pauses. Load is logged per set; no weight is inferred from the camera.

## Working together

Use a feature branch, keep each PR focused, and run `npm test` and `npm run build` before review. Commit `package-lock.json`; install with `npm ci`. Do not commit node_modules, dist, recordings, model weights, API keys or personal session exports. Run the checks locally before opening a pull request.

## Design documentation

- [Course application report](docs/reports/SmartFitness-Course-Application-Report.pdf): course-based refinements and verification, captured before the later UI library refactor.
- [Component libraries](docs/component-libraries.md): current Radix UI / Lucide mapping and browser checks.

Setup fields adapt to narrow cards. Rest minus/plus controls always adjust by 15 seconds.

## Exercise series and statistics

- **Start series setup** creates an ordered list of moves. Add/remove exercises, reorder by dragging or the arrow controls, and choose a rep target for each move.
- Each move is one set. The configured rest is used between moves; pause, skip and ±15-second rest adjustments work as in individual workouts.
- A series summary preserves the full planned rep target even if ended early. Saving stores each move's result for history and statistics.
- **Statistics** includes weekly repetitions, exercise mix, monthly activity and period navigation. Calorie figures use a fixed demonstration estimate per repetition; they are not measured energy expenditure.
- Library views filter all/recent/favourite exercises. The five most recent unique exercises and favourites receive priority in the all-exercise view.
