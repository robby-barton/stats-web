// Smart redirect logic for the 404 page (loaded via
// <script src="/js/404.js" defer>). Reads the serialized per-division
// rankings JSON from #available-rankings and sends stale ranking/team URLs to
// a published page. Fallbacks mirror the ranking island's dropdown targets:
// keep the requested year/week only when the destination division published
// it, otherwise land on the latest published snapshot (Final if present,
// otherwise the highest published regular week).
(function () {
	const path = window.location.pathname.replace(/\/$/, '');
	const parts = path.split('/').filter(Boolean);
	if (parts.length < 1) return;

	if (parts[0] === 'team') {
		window.location.replace('/teams');
		return;
	}

	// Sport and division keys are both derived from the serialized rankings
	// JSON; a division with no published snapshots is not a redirect target.
	var dataEl = document.getElementById('available-rankings');
	if (!dataEl || !dataEl.textContent) return;
	var allAvail;
	try {
		allAvail = JSON.parse(dataEl.textContent);
	} catch (e) {
		return;
	}

	var knownSports = Object.keys(allAvail);
	var sport = '';
	var rankingParts = parts;

	if (knownSports.includes(parts[0])) {
		sport = parts[0];
		rankingParts = parts.slice(1);
	}

	if (rankingParts[0] !== 'ranking' || rankingParts.length < 4) {
		return;
	}

	var prefix = sport || 'ncaaf';
	var sportAvail = allAvail[prefix];
	if (!sportAvail) {
		window.location.replace('/');
		return;
	}

	var requestedDivision = rankingParts[1] ? rankingParts[1].toLowerCase() : '';
	var year = rankingParts[2] || '';
	var week = rankingParts[3] || '';

	// First configured division with data is the sport's default (FBS for
	// football); JSON keys preserve the build's division order.
	var divisions = Object.keys(sportAvail);
	var division = divisions.includes(requestedDivision) ? requestedDivision : divisions[0];
	if (!division) {
		window.location.replace('/');
		return;
	}

	var divisionAvail = sportAvail[division];
	var years = Object.keys(divisionAvail).sort().reverse();
	var targetYear = years.includes(year) ? year : years[0];
	if (!targetYear) {
		window.location.replace('/');
		return;
	}

	var yearInfo = divisionAvail[targetYear];
	if (!yearInfo || !Array.isArray(yearInfo.regularWeeks)) return;
	var weeks = yearInfo.regularWeeks.map(String);
	if (yearInfo.postseason) weeks.push('final');

	// Redirect to the canonical week segment, even for obsolete spellings
	// such as FINAL or 05; never redirect to another unbuilt URL.
	var requestedWeek = /^\d+$/.test(week) ? String(Number(week)) : week.toLowerCase();
	var targetWeek = weeks.includes(requestedWeek) ? requestedWeek : weeks[weeks.length - 1];
	if (!targetWeek) {
		// The season has no published snapshot to fall back to.
		window.location.replace('/');
		return;
	}

	var target = '/' + prefix + '/ranking/' + division + '/' + targetYear + '/' + targetWeek;
	if (path !== target) window.location.replace(target + '/');
})();
