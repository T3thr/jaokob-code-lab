import type { LessonManifest } from "@cp/curriculum-schema";

/**
 * The lesson the browser receives: everything except the authored hints, which only the BFF releases,
 * one earned tier at a time, and the exercise solutions, which it never does.
 */
export function toClientLesson(lesson: LessonManifest) {
  const { fallbackHints: _hints, solutionFiles: _labSolFiles, ...guidedLab } = lesson.layers.guidedLab;
  const exercises = (lesson.exercises ?? []).map(
    ({ solutionCode: _code, solutionCodePath: _path, solutionFiles: _solFiles, ...exercise }) => exercise,
  );
  return { ...lesson, layers: { ...lesson.layers, guidedLab }, exercises };
}
export type ClientLesson = ReturnType<typeof toClientLesson>;
export type ClientExercise = ClientLesson["exercises"][number];
