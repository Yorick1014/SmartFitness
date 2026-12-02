# SmartFitness

SmartFitness is a browser-based workout app. Plan single exercises or series, track movements with the camera, control a session by voice, and review saved workouts.

## Quick start

Requires **Node.js 22.12+**, npm, and Chrome with WebGPU. Voice commands use Chrome’s on-device speech recognition. The model setup command uses `unzip`.

```sh
git clone https://github.com/Yorick1014/SmartFitness.git
cd SmartFitness
npm ci
npm run setup:pose
npm run dev
```

Open **http://127.0.0.1:4173** in Chrome. On macOS, `Launch SmartFitness.command` starts the app after dependencies and the pose model are set up.

```sh
npm test           # session and library rules
npm run build      # production bundle → dist/
npm run preview    # serve production build on port 4174
```

If port 4173 is busy, stop the other server on that port first. Keep the same URL/port to retain browser-local history. Vite can use the next port automatically; check its printed URL.

## Camera counting

Camera counting supports **biceps curls, squats, push-ups, shoulder presses, and sit-ups**, including series composed of these moves. Other library exercises provide movement guides.

The setup command downloads OpenMMLab’s [RTMO-L Body7 ONNX archive](https://github.com/open-mmlab/mmpose/blob/main/configs/body_2d_keypoint/rtmo/body7/rtmo_body7.md), verifies its SHA-256, and saves the model at `public/models/rtmo-l.onnx`. If you already have the archive, run `npm run setup:pose -- /path/to/archive.zip`. You can also extract `end2end.onnx` to the model path yourself. Install the model before building the production bundle.

Choose a supported exercise. Select **Start without tracking** to log reps manually, or select **Check camera** for automatic counting. On Camera Readiness, select **Enable camera** and then **Start workout** once the camera is live. Step into frame and wait for the countdown before starting your reps.

If tracking is interrupted, the workout holds the current count. **Recheck camera position** opens the framing guide. Tracking resumes once your full body is in view, and the next complete movement adds a rep. Count manually with **Add rep**, or use **Finish set early** to close a partial set. In alternating biceps curls, each arm's complete movement adds one rep. Curling both arms together adds one rep for the combined movement. Video stays in the browser, and History stores workout summaries.

Use **Edit reps** to correct a set or series move during the workout or before saving. The workout holds while the editor is open. Review and History show how many set or move targets were met.

## Voice controls

On a setup screen, install Chrome’s English voice pack if prompted, choose **Enable voice commands**, and grant microphone permission. Say **Start** to open Camera Readiness, **Enable camera** to start the preview, and **Start** again when the camera is live. During a workout say **Pause**, **Resume**, **Skip rest**, or **Finish workout**. Say **Confirm finish** to review results or **Cancel** to continue. You can prefix any command with **SmartFitness**. Chrome runs recognition on-device. The mic stops when you disable listening or leave the workout, setup, or settings screen.

Enable **Spoken counts** in Camera Readiness or Settings to hear rep counts, rest cues, and tracking alerts. The readiness screen also lets you adjust the volume and test speech.

## Workout

- Pick sets, reps per set, rest seconds and optional load in kg.
- The pose tracker counts complete movements. Rest starts automatically when the rep target is met.
- **Sets** opens the log: current set, previous load, editable kg and completed reps.
- Pause freezes active work or rest. Adjust the current break by 15 seconds using minus/plus, including while paused; reducing it to zero advances to the next set. Adjustments are limited to 10 minutes. Skip rest when ready. End early to review/save the work completed.
- History, favourites, recent exercises and settings stay in this browser. Existing `smartfitness.v1` data is retained. History and Statistics exclude previously saved simulations.

## Code map

```
src/
  pages/        Library, setup and workout React screens
  components/   Exercise illustrations and live camera preview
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
- [Recorded-video benchmark](docs/rep-benchmark/corpus.md) documents the footage, rep labels, and replay commands.

Setup fields adapt to narrow cards. Rest minus/plus controls always adjust by 15 seconds.

## Exercise series and statistics

- **Build a series** opens an empty plan. Add or remove camera-supported exercises, reorder by dragging or the arrow controls, and choose a rep target for each move.
- Each move is one set. The configured rest is used between moves; pause, skip and ±15-second rest adjustments work as in individual workouts.
- A series summary preserves the full planned rep target even if ended early. Saving stores each move's result for history and statistics.
- **Statistics** includes weekly repetitions, exercise mix, monthly activity and period navigation.
- Library views filter all/recent/favourite exercises. The five most recent unique exercises and favourites receive priority in the all-exercise view.
