import React, { useState, useEffect, useMemo, useRef } from "react";
import NavIcon from "./components/NavIcon";
import Dialog from "./components/Dialog";
import Library, { initialLibraryFilters } from "./pages/Library";
import Setup from "./pages/Setup";
import CameraReadiness from "./pages/CameraReadiness";
import CameraSession from "./components/CameraSession";
import SeriesSetup from "./pages/SeriesSetup";
import Workout, { format } from "./pages/Workout";
import Stats from "./pages/Stats";
import Settings from "./pages/Settings";
import Preview from "./components/Preview";
import Celebrate from "./components/Celebrate";
import RepAdjustment from "./components/RepAdjustment";
import { exercises, toggleFavorite, recordRecent } from "./domain/library";
import { createSeries, buildSeriesSessions } from "./domain/series";
import { supportsCamera } from "./domain/pose";
import { isManual } from "./domain/session";
import { reachedRepTargets, reviewRepEntries } from "./domain/workout";
import { trainingHistory } from "./domain/stats";
import { load, persist } from "./services/storage";
import { useWorkout } from "./hooks/useWorkout";
import { useVoiceCommands } from "./hooks/useVoiceCommands";
import { useWorkoutSpeech } from "./hooks/useWorkoutSpeech";

const countingLabels = {
  camera: "Camera",
  manual: "Manual",
  mixed: "Camera + manual",
};

function NoHistory({ statistics, onBrowse }) {
  return (
    <section className="card empty first-session">
      <h2>{statistics ? "No training data yet" : "No saved workouts yet"}</h2>
      <p>
        {statistics
          ? "Save a workout to see your weekly and monthly activity."
          : "Your workouts appear here after you review and save them."}
      </p>
      <button className="primary" onClick={onBrowse}>
        Browse exercises
      </button>
    </section>
  );
}

export default function App() {
  const [data, setData] = useState(load),
    [page, setPage] = useState("library"),
    [libraryFilters, setLibraryFilters] = useState(initialLibraryFilters),
    [exercise, setExercise] = useState(exercises[0]),
    [plan, setPlan] = useState({
      sets: 3,
      reps: 10,
      rest: 60,
      load: 0,
    }),
    [series, setSeries] = useState(createSeries),
    [readinessFrom, setReadinessFrom] = useState("setup"),
    [loads, setLoads] = useState([]),
    [error, setError] = useState(""),
    [leaveGuard, setLeaveGuard] = useState(false),
    [resumeAfterGuard, setResumeAfterGuard] = useState(false);
  const history = useMemo(() => trainingHistory(data.history), [data.history]);
  const workout = useWorkout(),
    s = workout.session,
    active = page === "workout" && Boolean(s) && s.status !== "completed",
    previous = history.find((r) => r.exercise === exercise.id);
  const reached = s?.status === "completed" ? reachedRepTargets(s) : 0;
  const finished = s && reached === s.sets;
  const cameraExercise =
    exercises.find(
      ({ id }) =>
        id ===
        (s?.exercise ??
          (readinessFrom === "seriesSetup"
            ? series[0]?.exercise
            : exercise.id)),
    ) ?? exercise;
  const startForm = useRef(null);
  const cameraEnable = useRef(null);
  const previousView = useRef("library");
  const view = s?.status === "completed" ? "summary" : page;
  const voice = useVoiceCommands(
    active || ["setup", "seriesSetup", "readiness", "settings"].includes(page),
    handleCommand,
  );
  useWorkoutSpeech(s, workout.countdown, data.settings, cameraExercise.name);

  function openLeaveGuard() {
    if (workout.isEditingReps()) return;
    const running = ["active", "resting"].includes(s?.status);
    setResumeAfterGuard(running);
    if (running) workout.setPaused(true);
    setLeaveGuard(true);
  }
  function closeLeaveGuard() {
    setLeaveGuard(false);
    if (resumeAfterGuard) workout.setPaused(false);
  }
  function endAndReview() {
    setLeaveGuard(false);
    workout.end();
  }
  function handleCommand(command) {
    if (command === "start" && startForm.current) {
      const button = startForm.current.querySelector("[data-workout-start]");
      if (button && !button.disabled) startForm.current.requestSubmit(button);
      return;
    }
    if (command === "enable-camera" && page === "readiness") {
      cameraEnable.current?.click();
      return;
    }
    if (!active || workout.isEditingReps()) return;
    if (leaveGuard) {
      if (command === "confirm-end") endAndReview();
      if (command === "cancel") closeLeaveGuard();
      return;
    }
    if (document.querySelector('[role="dialog"][data-state="open"]')) return;
    if (command === "enable-camera") cameraEnable.current?.click();
    if (command === "pause") workout.setPaused(true);
    if (command === "resume") workout.setPaused(false);
    if (command === "skip-rest" && s.status === "resting") workout.skipRest();
    if (command === "end") openLeaveGuard();
  }
  useEffect(() => {
    if (previousView.current === view) return;
    previousView.current = view;
    window.scrollTo(0, 0);
    const heading = document.querySelector("main h1");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  }, [view]);
  function update(next) {
    try {
      persist(next);
      setData(next);
      return true;
    } catch {
      setError("Check browser storage and try again.");
      return false;
    }
  }
  function select(e) {
    setExercise(e);
    setPage(supportsCamera(e.id) ? "setup" : "details");
  }
  function openReadiness(from) {
    setReadinessFrom(from);
    setPage("readiness");
  }
  function startSingle(manual) {
    if (!supportsCamera(exercise.id)) return;
    update({ ...data, recent: recordRecent(data.recent, exercise.id) });
    setLoads(
      Array.from({ length: Number(plan.sets) }, () => Number(plan.load) || 0),
    );
    workout.start(exercise, plan, manual);
    setPage("workout");
  }
  function startSeries(manual) {
    const items = buildSeriesSessions(series, plan.rest);
    if (!items.length) return;
    update({
      ...data,
      recent: items.reduce(
        (recent, item) => recordRecent(recent, item.exercise),
        data.recent,
      ),
    });
    workout.startSeries(items, manual);
    setPage("workout");
  }
  function save() {
    if (!s?.reps) return;
    const isSeries = s.kind === "series";
    const record = isSeries
      ? {
          kind: "series",
          items: s.items.map((i) => ({
            exercise: i.exercise,
            target: i.target,
          })),
          results: s.results,
          reps: s.results.reduce((a, r) => a + r.reps, 0),
          totalTarget: s.totalTarget,
          completedSets: reached,
          sets: s.items.length,
          elapsed: s.results.reduce((a, r) => a + r.elapsed, 0),
          restInterval: Number(plan.rest) || 0,
        }
      : { ...s, loads, completedSets: reached };
    if (
      update({
        ...data,
        history: [
          {
            ...record,
            id: crypto.randomUUID(),
            date: new Date().toISOString(),
            countingMode: s.countingMode,
          },
          ...data.history,
        ],
      })
    ) {
      setLeaveGuard(false);
      workout.clear();
      setPage("history");
    }
  }
  useEffect(() => {
    const listener = (e) => {
      if (s) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", listener);
    return () => window.removeEventListener("beforeunload", listener);
  }, [s]);
  return (
    <div className={`shell ${active ? "immersive" : ""}`}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className="sidebar">
        <div className="brand">
          <b aria-hidden="true">ϟ</b>
          <strong>SmartFitness</strong>
        </div>
        <nav aria-label="Main">
          {[
            ["library", "Workout"],
            ["history", "History"],
            ["stats", "Statistics"],
            ["settings", "Settings"],
          ].map(([id, label]) => (
            <button
              key={id}
              aria-label={label}
              aria-current={
                page === id
                  ? "page"
                  : id === "library" &&
                      [
                        "setup",
                        "details",
                        "seriesSetup",
                        "readiness",
                        "workout",
                      ].includes(page)
                    ? "location"
                    : undefined
              }
              onClick={() => (s ? openLeaveGuard() : setPage(id))}
            >
              <NavIcon name={label} />
              <strong>{label}</strong>
            </button>
          ))}
        </nav>
      </aside>
      <main id="main-content" tabIndex={-1}>
        {error && (
          <div role="alert" className="notice notice-error">
            <div className="notice-copy">
              <strong>Couldn’t save</strong>
              <p>{error}</p>
            </div>
            <button
              type="button"
              className="notice-dismiss"
              aria-label="Dismiss"
              onClick={() => setError("")}
            >
              ×
            </button>
          </div>
        )}
        {leaveGuard && s && (
          <Dialog
            title={
              s.status === "completed"
                ? "Save or discard first"
                : "End workout?"
            }
            onCancel={closeLeaveGuard}
          >
            <p>
              {s.status === "completed"
                ? "This session isn’t stored until you choose."
                : "You can review and save the reps you’ve logged so far."}
            </p>
            {s.status !== "completed" && voice.status === "listening" && (
              <p>Say “Confirm finish” or “Cancel”.</p>
            )}
            <div className="actions">
              <button className="primary" onClick={closeLeaveGuard}>
                {s.status === "completed" ? "Stay here" : "Continue workout"}
              </button>
              {s.status !== "completed" && (
                <button onClick={endAndReview}>End & review</button>
              )}
            </div>
          </Dialog>
        )}
        {page === "library" && (
          <Library
            data={data}
            filters={libraryFilters}
            setFilters={setLibraryFilters}
            onFavorite={(id) =>
              update({ ...data, favorites: toggleFavorite(data.favorites, id) })
            }
            onSelect={select}
            onDetails={(e) => {
              setExercise(e);
              setPage("details");
            }}
            onStartSeries={() => setPage("seriesSetup")}
          />
        )}
        {page === "seriesSetup" && (
          <SeriesSetup
            series={series}
            setSeries={setSeries}
            plan={plan}
            setPlan={setPlan}
            onStart={(manual) =>
              manual ? startSeries(true) : openReadiness("seriesSetup")
            }
            onBack={() => setPage("library")}
            startForm={startForm}
            voice={voice}
          />
        )}
        {page === "details" && (
          <>
            <button className="text-button" onClick={() => setPage("library")}>
              ← Exercises
            </button>
            <header>
              <h1>{exercise.name}</h1>
              <p>{exercise.primary.join(" · ")}</p>
            </header>
            <div className="setup-grid exercise-details">
              <div className="setup-preview">
                <Preview exercise={exercise} descriptive />
              </div>
              <div className="card exercise-instructions">
                <h2>{exercise.equipment}</h2>
                <p>{exercise.desc}</p>
                <ol>
                  {exercise.steps.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ol>
                {previous && <p>Last session: {previous.reps} reps</p>}
                {supportsCamera(exercise.id) ? (
                  <>
                    <p>{exercise.setup}</p>
                    <button
                      className="primary"
                      onClick={() => select(exercise)}
                    >
                      Set up workout
                    </button>
                  </>
                ) : (
                  <p>Camera counting is unavailable for this exercise.</p>
                )}
              </div>
            </div>
          </>
        )}
        {page === "setup" && (
          <Setup
            exercise={exercise}
            plan={plan}
            setPlan={setPlan}
            onStart={(manual) =>
              manual ? startSingle(true) : openReadiness("setup")
            }
            onBack={() => setPage("library")}
            previous={previous}
            startForm={startForm}
            voice={voice}
          />
        )}{" "}
        {(page === "readiness" || active) && (
          <CameraSession
            exercise={cameraExercise}
            permitted={!s || !isManual(s)}
            workoutActive={active && s.status === "active"}
            activeSet={
              active &&
              !workout.countdown &&
              s.status === "active" &&
              s.tracking
                ? s.currentSet
                : null
            }
            overlay={data.settings.overlay !== false}
            onPose={workout.onPose}
          >
            {(camera) =>
              page === "readiness" ? (
                <CameraReadiness
                  exercise={cameraExercise}
                  camera={camera}
                  settings={data.settings}
                  onSettingsChange={(partial) =>
                    update({
                      ...data,
                      settings: { ...data.settings, ...partial },
                    })
                  }
                  onStart={
                    readinessFrom === "seriesSetup" ? startSeries : startSingle
                  }
                  onBack={() => setPage(readinessFrom)}
                  startForm={startForm}
                  cameraEnable={cameraEnable}
                />
              ) : (
                <Workout
                  exercise={cameraExercise}
                  workout={workout}
                  loads={loads}
                  setLoads={setLoads}
                  previous={previous}
                  camera={camera}
                  voice={voice}
                  cameraEnable={cameraEnable}
                  onEnd={openLeaveGuard}
                />
              )
            }
          </CameraSession>
        )}
        {page === "workout" && s?.status === "completed" && (
          <>
            {finished && <Celebrate />}
            <header>
              <h1>{finished ? "Session complete" : "Review your session"}</h1>
            </header>
            <section className="card summary">
              {finished && (
                <div className="success" aria-hidden="true">
                  ✓
                </div>
              )}
              {s.kind === "series" ? (
                <>
                  <h2>Exercise series</h2>
                  <div className="summary-stats">
                    <div>
                      <strong>
                        {s.results.reduce((a, r) => a + r.reps, 0)} /{" "}
                        {s.totalTarget}
                      </strong>
                      <span>Reps</span>
                    </div>
                    <div>
                      <strong>
                        {reached} / {s.items.length}
                      </strong>
                      <span>Move targets met</span>
                    </div>
                    <div>
                      <strong>
                        {format(s.results.reduce((a, r) => a + r.elapsed, 0))}
                      </strong>
                      <span>Active time</span>
                    </div>
                  </div>
                  <ul className="series-result">
                    {s.results.map((r) => (
                      <li key={r.exercise}>
                        <span>
                          {exercises.find((e) => e.id === r.exercise)?.name ||
                            r.exercise}
                        </span>
                        <strong>
                          {r.reps} / {r.totalTarget} reps
                        </strong>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <>
                  <h2>{exercise.name}</h2>
                  <div className="summary-stats">
                    <div>
                      <strong>
                        {s.reps} / {s.totalTarget}
                      </strong>
                      <span>Reps</span>
                    </div>
                    <div>
                      <strong>
                        {reached} / {s.sets}
                      </strong>
                      <span>Set targets met</span>
                    </div>
                    <div>
                      <strong>{format(s.elapsed)}</strong>
                      <span>Active time</span>
                    </div>
                  </div>
                  <p>
                    {s.target} reps per set · {s.restInterval}s rest
                  </p>
                </>
              )}
              <details className="review-reps">
                <summary>Edit reps</summary>
                <ul>
                  {reviewRepEntries(s).map(
                    ({ exercise, target, reps }, index) => {
                      const label =
                        s.kind === "series"
                          ? (exercises.find((item) => item.id === exercise)
                              ?.name ?? exercise)
                          : `Set ${index + 1}`;
                      return (
                        <li key={index}>
                          <span>{label}</span>
                          <RepAdjustment
                            label={label}
                            reps={reps}
                            target={target}
                            maximum={100}
                            onAdjust={(change) =>
                              workout.adjustRep(index, change)
                            }
                          />
                        </li>
                      );
                    },
                  )}
                </ul>
              </details>
              {!s.reps && <p role="status">Add a rep to save this session.</p>}
              <div className="actions">
                <button
                  onClick={() => {
                    setLeaveGuard(false);
                    workout.clear();
                    setPage("library");
                  }}
                >
                  Discard
                </button>
                <button className="primary" onClick={save} disabled={!s.reps}>
                  Save session
                </button>
              </div>
            </section>
          </>
        )}
        {page === "history" && (
          <>
            <header>
              <h1>History</h1>
            </header>
            {history.length ? (
              <div className="card history">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Workout</th>
                      <th scope="col">Date</th>
                      <th scope="col">Targets met</th>
                      <th scope="col">Reps</th>
                      <th scope="col">Active time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((r) => {
                      const isSeries = r.kind === "series";
                      const name = isSeries
                        ? `Series · ${r.items.length} moves`
                        : exercises.find((e) => e.id === r.exercise)?.name ||
                          r.exercise;
                      return (
                        <tr key={r.id}>
                          <td>
                            {name}
                            {isSeries && r.results && (
                              <small>
                                {r.results
                                  .map(
                                    (x) =>
                                      exercises.find((e) => e.id === x.exercise)
                                        ?.name || x.exercise,
                                  )
                                  .join(" · ")}
                              </small>
                            )}
                            <small>
                              {r.restInterval || 0}s rest
                              {countingLabels[r.countingMode] &&
                                ` · ${countingLabels[r.countingMode]}`}
                            </small>
                          </td>
                          <td>{new Date(r.date).toLocaleDateString()}</td>
                          <td>
                            {reachedRepTargets(r)} / {r.sets || 1}
                          </td>
                          <td>
                            {r.reps} / {r.totalTarget || r.target}
                          </td>
                          <td>{format(r.elapsed)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <NoHistory onBrowse={() => setPage("library")} />
            )}
          </>
        )}
        {page === "stats" &&
          (history.length ? (
            <Stats history={history} />
          ) : (
            <>
              <header>
                <h1>Statistics</h1>
              </header>
              <NoHistory statistics onBrowse={() => setPage("library")} />
            </>
          ))}
        {page === "settings" && (
          <Settings
            settings={data.settings}
            onChange={(settings) => update({ ...data, settings })}
            voice={voice}
          />
        )}
      </main>
    </div>
  );
}
