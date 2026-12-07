/**
 * Visual identity of each tracked metric (colour + icon).
 * Colours are CSS variables defined in style.css, so they follow the colour scheme.
 */
import type { I18nKey } from "./i18n";

export interface MetricMeta {
	field: string;
	labelKey: I18nKey;
	icon: string;
	color: string;
}

export const METRICS: MetricMeta[] = [
	{ field: "wake_time", labelKey: "wakeTime", icon: "wake", color: "var(--m-wake)" },
	{ field: "sleep_hours", labelKey: "sleepHours", icon: "sleep", color: "var(--m-sleep)" },
	{ field: "sleep_minutes", labelKey: "sleepMinutes", icon: "sleep", color: "var(--m-sleep)" },
	{ field: "water_ml", labelKey: "waterMl", icon: "water", color: "var(--m-water)" },
	{ field: "steps", labelKey: "steps", icon: "steps", color: "var(--m-steps)" },
	{ field: "exercise_min", labelKey: "exerciseMin", icon: "exercise", color: "var(--m-exercise)" },
	{ field: "study_min", labelKey: "studyMin", icon: "study", color: "var(--m-study)" },
	{ field: "screen_hours", labelKey: "screenHours", icon: "screen", color: "var(--m-screen)" },
];

export const METRIC_COLORS = METRICS.map((m) => m.color);

/** "Sono (h)" -> "Sono": the unit is shown next to the value instead. */
export function stripUnit(label: string): string {
	return label.replace(/\s*\([^)]*\)\s*$/, "");
}
