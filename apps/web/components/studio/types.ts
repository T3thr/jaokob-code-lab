import type { LessonManifest } from "@cp/curriculum-schema";

/** The lesson the browser receives: everything except the authored hints, which only the BFF releases, one earned tier at a time. */
export function toClientLesson(lesson: LessonManifest) {
  const { fallbackHints: _hints, ...guidedLab } = lesson.layers.guidedLab;
  return { ...lesson, layers: { ...lesson.layers, guidedLab } };
}
export type ClientLesson = ReturnType<typeof toClientLesson>;
