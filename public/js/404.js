// Smart redirect logic for the 404 page (loaded via
// <script src="/js/404.js" defer>). Reads the serialized rankings JSON from
// #available-rankings and sends stale ranking/team URLs to a valid page.
(function () {
	const path = window.location.pathname.replace(/\/$/, '');
	const parts = path.split('/').filter(Boolean);
	if (parts.length < 1) return;

	if (parts[0] === 'team') {
		window.location.replace('/teams');
		return;
	}

	// Sport keys are derived from the serialized rankings JSON rather than a
	// hard-coded list. (Divisions are not present in that JSON, so the
	// per-sport division lists below stay hard-coded.)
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

	var division = rankingParts[1] ? rankingParts[1].toLowerCase() : '';
	var year = rankingParts[2] || '';
	var week = rankingParts[3] || '';

	var avail = sport ? allAvail[sport] : allAvail['ncaaf'];
	var prefix = sport || 'ncaaf';

	if (!avail || !(year in avail)) {
		window.location.replace('/');
		return;
	}

	var sportDivisions = {
		ncaaf: ['fbs', 'fcs'],
		ncaam: ['d1'],
		ncaaw: ['d1'],
	};
	var validDivisions = sportDivisions[prefix] || ['fbs', 'fcs'];
	if (!validDivisions.includes(division)) {
		window.location.replace('/');
		return;
	}

	var yearInfo = avail[year];
	var weeks = Number(yearInfo.weeks);
	var postseason = Boolean(yearInfo.postseason);

	if (Array.isArray(yearInfo.regularWeeks)) {
		var weekNumber = Number(week);
		var targetWeek = yearInfo.regularWeeks.includes(weekNumber)
			? String(weekNumber)
			: postseason
				? 'final'
				: String(weeks);
		var target = '/' + prefix + '/ranking/' + division + '/' + year + '/' + targetWeek;
		if (path !== target) window.location.replace(target + '/');
		return;
	}

	if (week.toLowerCase() === 'final' && !postseason) {
		window.location.replace('/' + prefix + '/ranking/' + division + '/' + year + '/' + weeks);
		return;
	}

	if (week.toLowerCase() !== 'final') {
		var weekNum = Number(week);
		if (!Number.isInteger(weekNum)) {
			window.location.replace(
				'/' + prefix + '/ranking/' + division + '/' + year + '/' + (postseason ? 'final' : weeks),
			);
			return;
		}
		if (weekNum > weeks) {
			window.location.replace(
				'/' + prefix + '/ranking/' + division + '/' + year + '/' + (postseason ? 'final' : weeks),
			);
			return;
		}
		if (weekNum < 1) {
			window.location.replace('/' + prefix + '/ranking/' + division + '/' + year + '/1');
			return;
		}
	}
})();
