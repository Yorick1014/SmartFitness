# SmartFitness recorded exercise corpus

The development manifest contains 21 human-recorded clips and 41 labeled repetitions. The holdout manifest contains 20 human-recorded clips and 40 labeled repetitions. Each split has at least three positive clips and one zero-rep clip for each of the five camera exercises. Development includes an extra clip of a bilateral curl. The benchmark videos are stored under `output/rep-benchmark/clips/` and the 41 source recordings under `output/rep-benchmark/sources/`. Git ignores both directories.

| Exercise | Development positives / controls | Holdout positives / controls |
| --- | --- | --- |
| Biceps curls | 4 / 1 | 3 / 1 |
| Push-ups | 3 / 1 | 3 / 1 |
| Shoulder press | 3 / 1 | 3 / 1 |
| Sit-ups | 3 / 1 | 3 / 1 |
| Squats | 3 / 1 | 3 / 1 |

## Label rules

The marker is the first frame that visibly returns to the starting posture after a complete excursion. Inspect the start, target, and return on the clip timeline. The labels were assigned manually from frame sequences at intervals of roughly 0.2–0.5 seconds, using the surrounding frames to estimate each return time. `completionTimesMs` refers to the encoded clip timeline. `source.rangeMs` records the start and exclusive end on the original recording timeline.

| Movement | Start and finish | Target |
| --- | --- | --- |
| Squat | Stand with hips and knees extended | Lower through a distinct bend of the hips and knees |
| Push-up | High plank with arms extended and legs straight | Lower the chest toward the floor with a steady trunk |
| Shoulder press | Hold both dumbbells at shoulder height | Raise both weights overhead through a visible extension |
| Curl | Hold the working arm extended by the side | Bring that weight toward the shoulder |
| Sit-up | Lie with bent knees and shoulders at or near the floor | Bring the torso toward seated |

One complete unilateral cycle counts as one rep in an alternating curl. A simultaneous bilateral curl counts once when both arms return. The curl variants are named in the manifests. A partial cycle at the start or end, a setup movement, a held position, or a shallow crunch does not count as a complete rep. Sit-up clips with feet braced hold the feet stationary without lifting the torso. One outdoor clip keeps the head raised while the shoulders return close to the ground.

The clips span home, gym, studio, and outdoor settings. Sources include side, near-side, three-quarter, and front views, with repetitions at several tempos and pauses in different phases. Beginning poses are visible in the setup or starting portions where the original recording allows it. A few clips begin between phases or show partial bodies of spotters or bystanders. The manifests identify very short excerpts, cropped demonstrations, and framing details per clip. Some clips have brief natural holds and movement begins sooner than 500 ms. This small corpus tests the recorded examples and does not estimate population-level accuracy.

## Split and acceptance

Mendeley participant IDs, external performer identifiers, and original file hashes form the split groups. Visually suspected duplicates were checked against file hashes. A mislabeled duplicate in Mendeley's push-up and curl recordings was excluded from selection. The main performer and original recording are disjoint across the published splits. Incidental people in the background of the shared gym recording site are outside the subject grouping.

The holdout labels and scoring tolerance were frozen before holdout replay or feedback on 2026-12-01 at 17:05:16 UTC. Development work had already begun. The SHA-256 of [holdout.json](holdout.json) is `de996e04bea7b5f6548cae60ced74d4851120feadeb6eaea30acefa2af4c2dfb`. If its results inform a counter change, treat the used examples as regression cases and collect a fresh independent holdout of at least the same composition before scoring a candidate.

Each required clip must have an exact count and a one-to-one match between observed and labeled events within 650 ms. The tolerance allows for visual label precision and latency from camera sampling and inference. Controls must produce zero events. In `holdout-squats-03`, a deliberate 950 ms full-frame black occlusion interrupts a standing pause. The count must hold through loss, tracking must recover, and the next complete squat must count once. The underlying footage is real and the deliberate video edit is recorded in the manifest. Frame quantization at 30 fps produced a measured black interval of approximately 2.80–3.73 s, inside the labeled timing tolerance.

## Sources and credits

- **Mendeley Data.** S Ashlesh Pai, Pratham PN, Advith P, and Abhishek Mashetty, *A Multi-View Raw Video Dataset of Seven Fitness Exercises with Good/Bad Form Labels*, version 1, DOI 10.17632/kgbb3yn47p.1. The manifest links individual original videos. [Dataset](https://doi.org/10.17632/kgbb3yn47p.1) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **Wikimedia Commons.** Wxhsyhzz, with Xiaoqiao Ma and Yifan Zhu credited in the video, *Demonstration of A Sit-up*. The trimmed, muted, and resized excerpt retains the original license. [Source](https://commons.wikimedia.org/wiki/File:Demonstration_of_A_Sit-up.webm) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- **CDC.** *Muscle Strengthening at Home – Sit-ups*. The reviewed segment demonstrates shallow crunches and provides a zero-rep case. [Public-domain source](https://commons.wikimedia.org/wiki/File:Muscle_Strengthening_at_Home_-_Sit-ups.webm)
- **DVIDS.** CPT Matthew Holfinger, *Dumbbell Curl*. Petty Officer 2nd Class Andrea Perez, *Curl Up Demonstration*. Travis Burcham, Staff Sgt. Elijah Dority, and Joshua DuFrane, *Culture of Fitness: Sit Ups*. Spc. Hannah Selinsky, *Special Forces Physical Fitness Test*. The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement. [Curl](https://www.dvidshub.net/video/636923/dumbbell-curl) · [Navy curl-up](https://www.dvidshub.net/video/283727/curl-up-demonstration) · [Air Force sit-up](https://www.dvidshub.net/video/1016256/culture-fitness-sit-ups) · [Fitness test](https://www.dvidshub.net/video/415755/special-forces-physical-fitness-test) · [Terms](https://www.dvidshub.net/about/copyright)
- **Pexels.** RDNE Stock project, *A Woman Doing Sit Ups*. Michelangelo Buonarroti, *A Man Getting Assistance From His Partner In Doing Abdominal Exercises*. Kampus Production, *Man Doing Workout*. These videos are used for local evaluation. Use the original public download links for a new local copy. The Pexels license restricts standalone redistribution, including cropped and resized copies. [Outdoor sit-up](https://www.pexels.com/video/a-woman-doing-sit-ups-8401327/) · [Home sit-up](https://www.pexels.com/video/man-woman-sport-fitness-4258999/) · [Crunch](https://www.pexels.com/video/man-doing-workout-6022676/) · [License](https://www.pexels.com/license/) · [Terms](https://www.pexels.com/terms-of-service/)

All encoded clips are trimmed, muted, and converted to 30 fps H.264. Some are cropped as recorded in `source.crop`. The only added visual interruption is the documented squat occlusion.

## Recreate the local footage

Use the `source.url` and `source.downloadUrl` fields to retrieve each original. Match the downloaded file to `source.originalSha256`. Use `source.rangeMs` to determine the FFmpeg seek and duration in seconds, and apply `source.crop` if present. For the framing-loss clip, apply a black box during the times in `trackingLoss` on the trimmed timeline, before frame-rate conversion.

The original local filenames mirror `source.originalMedia`. This FFmpeg command recreates the Wiki demonstration trim at the original benchmark width. Use FFmpeg 9.0 for comparison against the stored media hashes.

```sh
mkdir -p output/rep-benchmark/clips
ffmpeg -ss 3.45 -i output/rep-benchmark/sources/Demonstration_of_A_Sit-up.webm \
  -t 5.2 -map 0:v:0 -an \
  -vf "fps=30,scale=640:-2" \
  -c:v libx264 -preset fast -crf 20 -pix_fmt yuv420p -movflags +faststart \
  output/rep-benchmark/clips/dev-situps-01.mp4
```

The CDC excerpt retains its original 320 × 240 dimensions. For the other excerpts, use the resize filter below after any crop or occlusion and the frame-rate conversion. Equivalent encoders can produce valid replays with different byte-level hashes. Verify the input hash, the content and timing after conversion, and the media path listed in the manifest.

```text
scale=w='if(gt(iw,ih),min(640,iw),-2)':h='if(gt(iw,ih),-2,min(720,ih))'
```

## Run the replay in Chrome

Install the project dependencies and RTMO-L model using the README steps. Start a local production preview in one terminal.

```sh
npm run build
npm run preview
```

In another terminal, run the benchmark sequentially so WebGPU inference has the same resources for each clip. Use a build or revision identifier for `--label`.

```sh
npm run benchmark:reps -- --url http://127.0.0.1:4174/ \
  --manifest docs/rep-benchmark/development.json --label candidate-development

npm run benchmark:reps -- --url http://127.0.0.1:4174/ \
  --manifest docs/rep-benchmark/holdout.json --label candidate-holdout

node scripts/rep-benchmark/transitions.mjs http://127.0.0.1:4174/
```

The runner feeds the recorded pixels into the browser camera stream. SmartFitness performs its usual camera readiness, RTMO-L inference, pose tracking, and workout counting. The runner reads the visible rep counter and tracking state against the source timeline. It verifies the media hash when a manifest provides one and records the manifest hash in its report. A report is saved under `output/rep-benchmark/` even if a clip fails. A nonzero exit status indicates a scoring or replay failure. Use `--clip <id>` to select a specific clip and `--report <path>` to retain separate reports for different revisions.

To compare with the baseline, serve revision `772aa63` in a separate checkout or archive and point `--url` at that local instance. Run both revisions against the same manifest and media. The transition check uses a real recorded squat to verify a single set starts rest at its target and a zero-rest series moves to the next exercise.
