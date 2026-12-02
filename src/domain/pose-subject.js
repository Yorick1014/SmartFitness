const foregroundAreaRatio = 1.45;
const trackingOverlap = 0.18;
const duplicateOverlap = 0.6;
const subjectResetDelayMs = 650;

const area = ([x1, y1, x2, y2]) => Math.max(0, x2 - x1) * Math.max(0, y2 - y1);

function overlap(a, b) {
  const shared = area([
    Math.max(a[0], b[0]),
    Math.max(a[1], b[1]),
    Math.min(a[2], b[2]),
    Math.min(a[3], b[3]),
  ]);
  return shared / (area(a) + area(b) - shared);
}

export function createPoseSubjectSelector() {
  let previous = null;
  let missingSince = null;

  function select(detections, now = performance.now()) {
    const candidates = detections
      .map(({ index, bounds }) => ({ index, bounds, area: area(bounds) }))
      .filter((candidate) => candidate.area > 0);
    if (!candidates.length) {
      missingSince ??= now;
      if (now - missingSince >= subjectResetDelayMs) previous = null;
      return { index: -1, multiple: false };
    }
    missingSince = null;

    let subject;
    if (previous) {
      const [best, ...others] = candidates
        .map((candidate) => ({
          ...candidate,
          overlap: overlap(candidate.bounds, previous),
        }))
        .sort((a, b) => b.overlap - a.overlap);
      const competing = others.find(
        ({ bounds }) => overlap(bounds, best.bounds) < duplicateOverlap,
      );
      if (
        best.overlap >= trackingOverlap &&
        (!competing || competing.overlap < best.overlap * 0.7)
      )
        subject = best;
    } else {
      const [largest, ...others] = candidates.sort((a, b) => b.area - a.area);
      const second = others.find(
        ({ bounds }) => overlap(bounds, largest.bounds) < duplicateOverlap,
      );
      if (!second || largest.area >= second.area * foregroundAreaRatio)
        subject = largest;
    }

    if (!subject) return { index: -1, multiple: candidates.length > 1 };
    previous = [...subject.bounds];
    return { index: subject.index, multiple: false };
  }

  return {
    select,
    reset() {
      previous = null;
      missingSince = null;
    },
  };
}
