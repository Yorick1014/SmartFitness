import assert from "node:assert/strict";
import { test } from "node:test";
import { createPoseSubjectSelector } from "../src/domain/pose-subject.js";

const athlete = { index: 0, bounds: [117, 88, 255, 639] };
const bystander = { index: 1, bounds: [0, 7, 112, 417] };

test("a clearly larger exercise subject is accepted beside a background person", () => {
  const { select } = createPoseSubjectSelector();
  assert.deepEqual(select([bystander, athlete], 100), {
    index: 0,
    multiple: false,
  });
});

test("two equally prominent people on initial framing remain ambiguous", () => {
  const { select } = createPoseSubjectSelector();
  assert.deepEqual(
    select([athlete, { index: 1, bounds: [300, 88, 438, 639] }], 100),
    {
      index: -1,
      multiple: true,
    },
  );
});

test("tracking follows the athlete as their silhouette changes and ignores the bystander during loss", () => {
  const { select } = createPoseSubjectSelector();
  select([athlete, bystander], 100);
  const lower = { index: 2, bounds: [85, 238, 280, 639] };
  assert.deepEqual(select([bystander, lower], 200), {
    index: 2,
    multiple: false,
  });
  assert.deepEqual(select([bystander], 300), { index: -1, multiple: false });
  assert.deepEqual(select([bystander], 2000), { index: -1, multiple: false });
  assert.deepEqual(select([bystander, athlete], 2100), {
    index: 0,
    multiple: false,
  });
});

test("overlapping detections of a single subject do not interrupt an exercise", () => {
  const { select } = createPoseSubjectSelector();
  select([{ index: 0, bounds: [118, 121, 533, 296] }], 0);
  const detections = [
    { index: 0, bounds: [114, 103, 534, 358] },
    { index: 1, bounds: [117, 117, 528, 280] },
  ];
  assert.deepEqual(select(detections, 100), { index: 1, multiple: false });
});

test("rechecking camera framing can acquire a subject in a new position", () => {
  const { select, reset } = createPoseSubjectSelector();
  select([athlete], 0);
  const repositioned = { ...athlete, bounds: [310, 88, 448, 639] };
  assert.equal(select([repositioned], 2000).index, -1);
  reset();
  assert.deepEqual(select([repositioned], 2100), { index: 0, multiple: false });
});
