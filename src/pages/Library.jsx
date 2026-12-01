import React from "react";
import {
  exercises,
  findExercises,
  prioritizedExercises,
} from "../domain/library";
import Preview from "../components/Preview";
import * as Tabs from "@radix-ui/react-tabs";
import { ArrowRight, ListPlus, Search, Star, Video } from "lucide-react";
import FilterSelect from "../components/FilterSelect";
import { supportsCamera } from "../domain/pose";

export const initialLibraryFilters = {
  query: "",
  muscle: "all",
  equipment: "all",
  filter: "all",
};

export default function Library({
  data,
  filters,
  setFilters,
  onFavorite,
  onSelect,
  onDetails,
  onStartSeries,
}) {
  const { query, muscle, equipment, filter } = filters;
  const refine = (key, value) =>
    setFilters((current) => ({ ...current, [key]: value }));
  const recentIds = data.recent;
  const favoriteIds = data.favorites;
  const hasFilters = Boolean(
    query.trim() || muscle !== "all" || equipment !== "all",
  );
  let list = findExercises({ query, muscle, equipment });
  if (filter === "recent")
    list = prioritizedExercises(
      list.filter((e) => recentIds.includes(e.id)),
      recentIds,
    );
  else if (filter === "favorites")
    list = list.filter((e) => favoriteIds.includes(e.id));
  else list = prioritizedExercises(list, recentIds, favoriteIds);
  return (
    <>
      <header className="library-header">
        <div>
          <h1>Exercise library</h1>
          <p>Choose a camera-supported exercise to start a workout.</p>
        </div>
        <button className="library-series" onClick={onStartSeries}>
          <ListPlus size={19} aria-hidden="true" /> Build a series
        </button>
      </header>
      <Tabs.Root
        value={filter}
        onValueChange={(value) => refine("filter", value)}
      >
        <div className="library-head">
          <div className="filters">
            <div className="library-search">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search exercises"
                placeholder="Search exercises or muscles"
                value={query}
                onChange={(e) => refine("query", e.target.value)}
              />
            </div>
            <FilterSelect
              label="Muscle group"
              value={muscle}
              onChange={(value) => refine("muscle", value)}
              options={[
                { value: "all", label: "All muscle groups" },
                ...[...new Set(exercises.map((e) => e.group))].map((value) => ({
                  value,
                  label: value,
                })),
              ]}
            />
            <FilterSelect
              label="Equipment"
              value={equipment}
              onChange={(value) => refine("equipment", value)}
              options={[
                { value: "all", label: "All equipment" },
                ...[...new Set(exercises.map((e) => e.equipment))].map(
                  (value) => ({ value, label: value }),
                ),
              ]}
            />
          </div>
          <div className="library-views">
            <Tabs.List
              className="library-filters tabs"
              aria-label="Exercise library views"
            >
              <Tabs.Trigger value="all">All</Tabs.Trigger>
              <Tabs.Trigger value="recent">Recent</Tabs.Trigger>
              <Tabs.Trigger value="favorites">Favourites</Tabs.Trigger>
            </Tabs.List>
            <span className="library-count" role="status" aria-atomic="true">
              {list.length} {list.length === 1 ? "exercise" : "exercises"}
            </span>
          </div>
        </div>
        <Tabs.Content value={filter}>
          <div className="exercise-grid">
            {list.map((e) => {
              const camera = supportsCamera(e.id);
              const isRecent = recentIds.includes(e.id);
              const isFavorite = favoriteIds.includes(e.id);
              return (
                <article className="exercise-card" key={e.id}>
                  <div className={`exercise-art ${e.tone}`}>
                    {camera && (
                      <span className="exercise-camera">
                        <Video size={15} aria-hidden="true" /> Camera counting
                      </span>
                    )}
                    <button
                      className="favorite"
                      aria-label={
                        isFavorite
                          ? `Remove ${e.name} from favourites`
                          : `Add ${e.name} to favourites`
                      }
                      aria-pressed={isFavorite}
                      onClick={() => onFavorite(e.id)}
                    >
                      <Star
                        size={21}
                        strokeWidth={1.7}
                        fill={isFavorite ? "currentColor" : "none"}
                        aria-hidden="true"
                      />
                    </button>
                    <Preview exercise={e} />
                  </div>
                  <div className="exercise-body">
                    <h3>{e.name}</h3>
                    <div className="meta">
                      {e.equipment} · {e.primary.join(" · ")}
                    </div>
                    <p>{e.desc}</p>
                    {isRecent && filter === "all" && (
                      <span className="exercise-recent">Recently used</span>
                    )}
                    <div className="actions">
                      <button
                        aria-label={`Details for ${e.name}`}
                        onClick={() => onDetails(e)}
                      >
                        Details
                      </button>
                      {camera && (
                        <button
                          className="primary"
                          aria-label={`Set up ${e.name}`}
                          onClick={() => onSelect(e)}
                        >
                          Set up <ArrowRight size={16} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {!list.length && (
            <div className="card empty">
              <h2>
                {hasFilters
                  ? "No matching exercises"
                  : filter === "favorites"
                    ? "No favourites yet"
                    : "No recent exercises yet"}
              </h2>
              <p>
                {hasFilters
                  ? "Try a different search or clear your filters."
                  : filter === "favorites"
                    ? "Select the star on an exercise to save it here."
                    : "Start a workout and the exercise will appear here."}
              </p>
              <button
                onClick={() =>
                  setFilters({
                    ...initialLibraryFilters,
                    filter: hasFilters ? filter : "all",
                  })
                }
              >
                {hasFilters ? "Clear filters" : "Browse all exercises"}
              </button>
            </div>
          )}
        </Tabs.Content>
      </Tabs.Root>
    </>
  );
}
