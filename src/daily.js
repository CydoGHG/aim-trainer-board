// The daily challenge. The same rule as src/Online/Daily.cs; tests/online/daily.json has values for both.
import { DAILY } from "./drills.js";

export const DAY = 86400;
export const KEEP_DAYS = 30;
const GRACE = 300; // seconds in which runs from just before midnight are still accepted

/** n = days since 1970-01-01, UTC. */
export function dailyDrill(n) {
	return DAILY[n % DAILY.length];
}

export function dailySeed(n) {
	let h = Math.imul(n ^ 0x5bd1e995, 0x9e3779b1);
	h ^= h >>> 15;
	h = Math.imul(h, 0x85ebca6b);
	h ^= h >>> 13;
	return h & 0x7fffffff;
}

/** These names sort like the days, and no drill has a "-" in its id. */
export function dayBoard(n) {
	return "day-" + new Date(n * DAY * 1000).toISOString().slice(0, 10);
}

/** Days since 1970-01-01 for "2026-12-24", or null. */
export function parseDay(text) {
	if (typeof text !== "string" || !/^20\d\d-\d\d-\d\d$/.test(text)) return null;
	const n = Date.parse(text + "T00:00:00Z") / 1000 / DAY;
	return Number.isInteger(n) && dayBoard(n) === "day-" + text ? n : null; // no 30 February
}

/** An error code, or null when scores of day n are accepted at this moment. "Not yet" is for clocks that run a little ahead. */
export function dayClosed(n, now) {
	const today = Math.floor(now / DAY);
	if (n > today) return n === today + 1 ? "day_not_yet" : "unknown_day";
	return n === today || (n === today - 1 && now - today * DAY < GRACE) ? null : "day_over";
}
