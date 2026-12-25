// Read-only public view. Only the desktop API receives player IDs and race data.
import { DRILLS } from "./drills.js";
import { DAY, KEEP_DAYS, dailyDrill, dayBoard, parseDay } from "./daily.js";
import { styles } from "./styles.js";

const ids = Object.keys(DRILLS);
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const download = "https://github.com/CydoGHG/aim-trainer/releases/latest";

function text(value) {
	return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

const icons = {
	search: '<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
	target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
	calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
	refresh: '<path d="M20 10a8.2 8.2 0 1 0-.8 6M20 4v6h-6"/>',
	link: '<path d="m9 15 6-6m-2-2 2-2a4.25 4.25 0 0 1 6 6l-4 4a4.25 4.25 0 0 1-6 0M11 17l-2 2a4.25 4.25 0 0 1-6-6l4-4a4.25 4.25 0 0 1 6 0"/>',
	download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
	down: '<path d="m6 9 6 6 6-6"/>',
	close: '<path d="m6 6 12 12M18 6 6 18"/>',
	help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2.2c-1.6 1.1-2 1.3-2 2.5m0 3h.01"/>',
};

function icon(name) {
	return `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
		stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
}

const logo = `<svg aria-hidden="true" width="34" height="34" viewBox="0 0 36 36" fill="currentColor">
	<path d="M31 18A13 13 0 1 1 18 5" stroke="currentColor" stroke-width="3.5" fill="none" stroke-linecap="round"/>
	<circle cx="18" cy="18" r="3.5"/><circle cx="27.2" cy="8.8" r="3.5"/></svg>`;

// A flight path across a target grid, drawn once with the page.
const range = `<svg class="range" aria-hidden="true" viewBox="0 0 576 176" fill="none">
	<defs>
		<pattern id="grid" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".9" fill="#699b99" opacity=".42"/></pattern>
		<radialGradient id="glow"><stop stop-color="#36cda4" stop-opacity=".19"/><stop offset="1" stop-color="#36cda4" stop-opacity="0"/></radialGradient>
		<linearGradient id="trail"><stop stop-color="#48d6af" stop-opacity="0"/><stop offset="1" stop-color="#48d6af"/></linearGradient>
	</defs>
	<path d="M0 0h576v176H0z" fill="url(#grid)"/>
	<ellipse cx="414" cy="87" rx="190" ry="104" fill="url(#glow)"/>
	<g stroke="#48d6af">
		<g opacity=".36"><circle cx="414" cy="87" r="72" stroke-dasharray="1 5.28" stroke-width="5"/>
			<circle cx="414" cy="87" r="60"/><circle cx="414" cy="87" r="35"/><circle cx="414" cy="87" r="17"/>
			<path d="M414 0v72m0 30v74M290 87h103m42 0h129"/>
			<path d="M52 56h14m-7-7v14m191 65h14m-7-7v14m241-82h12m-6-6v12"/></g>
		<path d="M414 15v20m0 104v20m-72-72h20m104 0h20M368 49a60 60 0 0 1 25-18m77 77a60 60 0 0 1-23 29" stroke-width="2"/>
		<path d="M4 133C77 133 120 109 158 98S225 47 264 50Q340 55 414 87" stroke="url(#trail)" stroke-dasharray="4 5" stroke-width="1.5"/>
		<g fill="#102924"><circle cx="158" cy="98" r="7"/><circle cx="264" cy="50" r="10"/></g>
		<g fill="#48d6af"><circle cx="158" cy="98" r="1.8"/><circle cx="264" cy="50" r="3"/><circle cx="414" cy="87" r="6"/></g>
	</g></svg>`;

const trophy = `<svg class="trophy" aria-hidden="true" viewBox="0 0 128 86" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
	<circle cx="64" cy="43" r="40" stroke-dasharray="2 5" opacity=".38"/>
	<circle cx="64" cy="43" r="33" fill="currentColor" fill-opacity=".08" stroke-opacity=".23"/>
	<path d="M47 25H36Q36 43 50 42m31-17h11Q92 43 78 42M64 52v9m-12 3h24" stroke-linecap="round"/>
	<path d="M47 21h34q0 31-17 31T47 21Z" fill="currentColor" fill-opacity=".15"/>
	<path d="m64 27 2 5 6 .5-4.5 4 1 5.5-4.5-3-4.5 3 1-5.5-4.5-4 6-.5Z" fill="currentColor" stroke="none"/>
	<path d="M12 40h8m-4-4v8m91-25h10m-5-5v10M97 66h6m-3-3v6" stroke-linecap="round" opacity=".6"/></svg>`;

function picker(selected, active, day, today) {
	const daily = day !== null;
	const groups = new Map();
	if (daily) {
		const days = [];
		for (let n = today; n >= today - KEEP_DAYS; n--) {
			const iso = dayBoard(n).slice(4);
			days.push(`<a href="?day=${iso}"${day === n ? ' aria-current="page"' : ""}>
				<strong>${n === today ? "Today" : date.format(n * DAY * 1000)}</strong>${text(DRILLS[dailyDrill(n)].name)}</a>`);
		}
		groups.set("Daily challenges", days);
	} else {
		for (const id of ids) {
			const { group, name } = DRILLS[id];
			if (!groups.has(group)) groups.set(group, []);
			groups.get(group).push(`<a href="?drill=${id}"${id === selected ? ' aria-current="page"' : ""}>${text(name)}
				${active.has(id) ? '<i class="dot" title="Has scores" aria-label="Has scores"></i>' : ""}</a>`);
		}
	}
	const list = Array.from(groups, ([group, links]) =>
		`<section><h3>${text(group)}</h3>${links.join("")}</section>`).join("");
	const label = daily ? "Search challenges" : "Search " + ids.length + " drills";
	return `<details class="picker" open>
		<summary>${daily ? "Change day" : "Choose drill"}${icon("down")}</summary>
		<div class="tools"><label>${icon("search")}<input type="search" autocomplete="off" placeholder="${label}" aria-label="${label}"></label></div>
		<nav aria-label="${daily ? "Daily challenges" : "Drills"}" class="choices${daily ? " days" : ""}">${list}
			<p hidden>No matches</p>
		</nav>
	</details>`;
}

function score(drill, points) {
	if (drill.outOf === undefined) return number.format(points);
	const hits = Math.floor(points / 100);
	return drill.outOf ? `${hits} <small>/ ${drill.outOf}</small>` : `${hits} hits`;
}

function table(drill, rows, daily, past, problem) {
	const body = rows.map((row, i) => {
		const when = new Date(row.achieved * 1000);
		const accuracy = drill.tracking ? "–" : `${number.format(row.accuracy)}%`;
		return `<tr><td><span class="rank">${i + 1}</span></td><th scope="row"><bdi>${text(row.name)}</bdi></th>
			<td class="score">${score(drill, row.score)}</td><td>${accuracy}</td>
			<td class="date"><time datetime="${when.toISOString()}">${date.format(when)}</time></td></tr>`;
	}).join("");
	const empty = problem
		? `<div class="empty"><h3>Rankings are unavailable</h3><p>We couldn’t load the scores. Try again in a moment.</p><a class="button" href="">Try again</a></div>`
		: `<div class="empty">${trophy}<h3>No scores yet</h3>
			<p>${past ? "No one posted a score for this challenge." :
				`Complete ${daily ? "today’s challenge" : "a ranked run"} with online scores turned on to take the first spot.`}</p>
			${past ? '<a class="button" href="?day=today">Today’s challenge</a>' : '<button class="button join">How to rank</button>'}</div>`;
	return `<table aria-label="Rankings"><thead><tr><th>Rank</th><th>Player</th><th>Score</th><th>Accuracy</th><th class="date">Date (UTC)</th></tr></thead>
		<tbody>${body}</tbody></table>${body ? '<p hidden id="no-player" role="status">No matching players</p>' : empty}`;
}

function help(origin) {
	const config = encodeURIComponent(JSON.stringify({ url: origin }));
	return `<dialog aria-labelledby="how">
		<div class="row"><h2 id="how">How to rank</h2><button class="square" aria-label="Close" id="close">${icon("close")}</button></div>
		<ol><li>Open <b>Leaderboard</b> in Aim Trainer for Windows and select <b>Online</b>.</li>
			<li>Review what gets shared, then select <b>Turn on</b>. Your display name and ranked results will be public.</li>
			<li>Finish a new ranked run at default settings or play the daily challenge. Your best score appears here.</li></ol>
		<details><summary>Missing the Online tab?${icon("down")}</summary>
			<p>Save <a href="data:application/json;charset=utf-8,${config}" download="online.json">online.json</a> beside <code>AimTrainer.exe</code> and reopen the trainer. The file sets the server address. You still choose whether to share scores.</p></details>
		<a class="button" href="${download}" target="_blank" rel="noopener noreferrer">${icon("download")} Get Aim Trainer</a>
	</dialog>`;
}

// Navigation and all rows work without a client-side fetch. Search only filters local links.
const controls = `
const find = (selector) => document.querySelector(selector);
const picker = find(".picker");
const current = find('.choices [aria-current="page"]');
const list = find(".choices");
const narrow = matchMedia("(max-width: 760px)");
function layout() { picker.open = !narrow.matches; }
function reveal() {
	if (!picker.open || !current || current.hidden) return;
	if (current.offsetTop + current.offsetHeight > list.clientHeight) {
		const group = current.closest("section");
		list.scrollTop = current.offsetTop - group.offsetTop < list.clientHeight - current.offsetHeight
			? group.offsetTop : current.offsetTop - current.offsetHeight * 2;
	}
}
layout();
reveal();
narrow.addEventListener("change", layout);
picker.addEventListener("toggle", reveal);
find(".tools input").addEventListener("input", (event) => {
	const q = event.target.value.toLowerCase().trim();
	for (const group of list.querySelectorAll("section")) {
		const match = group.querySelector("h3").textContent.toLowerCase().includes(q);
		for (const a of group.querySelectorAll("a")) a.hidden = !match && !a.textContent.toLowerCase().includes(q);
		group.hidden = !group.querySelector("a:not([hidden])");
	}
	list.querySelector("p").hidden = !!list.querySelector("section:not([hidden])");
	list.scrollTop = 0;
	if (!q) reveal();
});
find("#players")?.addEventListener("input", (event) => {
	const q = event.target.value.trim().toLowerCase();
	for (const row of document.querySelectorAll("tbody tr"))
		row.hidden = !row.querySelector("bdi").textContent.toLowerCase().includes(q);
	find("#no-player").hidden = !!find("tbody tr:not([hidden])");
});
const dialog = find("dialog");
for (const el of document.querySelectorAll(".join")) el.addEventListener("click", () => dialog.showModal());
find("#close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (e) => {
	const b = dialog.getBoundingClientRect();
	if (e.target === dialog && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) dialog.close();
});
find("#copy").addEventListener("click", async () => {
	const url = find("#refresh").href;
	try {
		await navigator.clipboard.writeText(url);
		find("#notice").textContent = "Link copied";
		setTimeout(() => { find("#notice").textContent = ""; }, 2200);
	} catch { window.prompt("Copy leaderboard link", url); }
});`;

export async function leaderboard(url, load, populated, top) {
	const now = Date.now(), today = Math.floor(now / (DAY * 1000));
	const params = url.searchParams;
	const daily = params.has("day"), value = params.get("day");
	const day = !daily ? null : value === "today" ? today : parseDay(value);
	if ((daily && (day === null || day > today || day < today - KEEP_DAYS)) ||
		(!daily && params.has("drill") && !Object.hasOwn(DRILLS, params.get("drill")))) {
		return new Response("Leaderboard not found", { status: 404 });
	}
	let active = new Set();
	if (!daily) {
		// If the optional index is unavailable, individual boards can still load.
		try { active = await populated(); } catch { /* leave the dots off */ }
	}
	const id = daily ? dailyDrill(day) : params.get("drill") ?? ids.find((key) => active.has(key)) ?? ids[0];
	const board = daily ? dayBoard(day) : id;
	const drill = DRILLS[id];
	const href = daily ? "?day=" + board.slice(4) : "?drill=" + id;
	const group = daily ? date.format(day * DAY * 1000) + " UTC" : drill.group;
	let rows = [], problem = false;
	try { rows = await load(board); } catch { problem = true; }

	const nonce = crypto.randomUUID().replaceAll("-", "");
	const title = text(drill.name);
	const header = daily ? "Daily challenge" : "All time";
	const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark"><meta name="robots" content="noindex">
<title>${title} · ${header} leaderboard · Aim Trainer</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(logo.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" color="#50dfb9" '))}">
<style nonce="${nonce}">${styles}</style></head>
<body><a class="skip" href="#rankings">Skip to rankings</a>
<header><div class="wrap row"><a class="brand" href="/">${logo}Aim Trainer</a>
	<button class="subtle join">${icon("help")}How to rank</button>
	<a class="button" href="${download}" aria-label="Get Aim Trainer" target="_blank" rel="noopener noreferrer">${icon("download")}<span>Get Aim Trainer</span></a>
</div></header>
<main class="wrap">
	<div class="hero">${range}<h1>Leaderboard</h1><p>Top ${top} players per drill, ranked by best score.</p></div>
	<nav class="tabs" aria-label="Leaderboard type">
		<a href="${daily ? "?drill=" + id : href}"${!daily ? ' aria-current="page"' : ""}>${icon("target")}All time</a>
		<a href="?day=today"${daily ? ' aria-current="page"' : ""}>${icon("calendar")}Daily challenge</a>
	</nav>
	<div class="content">
		${picker(id, active, day, today)}
		<section class="board" id="rankings" aria-labelledby="name">
			<div class="boardhead row">
				<div><div class="eyebrow">${text(group)}</div><h2 id="name">${title}</h2></div>
				${rows.length > 5 ? `<label class="player-search">${icon("search")}<input type="search" id="players" placeholder="Find a player" aria-label="Find a player" autocomplete="off"></label>` : ""}
				<span aria-live="polite" id="notice"></span>
				<button id="copy" class="square" aria-label="Copy leaderboard link" title="Copy leaderboard link">${icon("link")}</button>
				<a id="refresh" href="${href}" class="square" aria-label="Refresh rankings" title="Refresh rankings">${icon("refresh")}</a>
			</div>
			${table(drill, rows, daily, daily && day !== today, problem)}
			<footer>${problem ? "Unable to update" : "Refresh for new scores. Updates can take 30 seconds."}
				<span>${daily ? "New challenge at 00:00 UTC" : "One best run per player"}</span></footer>
		</section>
	</div>
</main>
${help(url.origin)}
<script nonce="${nonce}">${controls}</script></body></html>`;
	return new Response(html, {
		status: problem ? 503 : 200,
		headers: {
			"Content-Type": "text/html; charset=utf-8",
			"Cache-Control": "no-store",
			"Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; img-src data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
			"Referrer-Policy": "no-referrer",
			"X-Content-Type-Options": "nosniff",
		},
	});
}
