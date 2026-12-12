import { describe, expect, it } from 'vitest';

import { divisionTargetUrl, weekTargetUrl, yearTargetUrl } from './selector';

const football = {
	fbs: {
		1936: { regularWeeks: [1, 5, 10], postseason: false },
		2025: { regularWeeks: [1, 3, 5, 10], postseason: true },
		2026: { regularWeeks: [1, 2], postseason: false },
	},
	fcs: {
		2025: { regularWeeks: [1, 4, 5, 9], postseason: false },
	},
};

function fbs(year, week) {
	return { sport: 'ncaaf', division: 'fbs', year, week };
}

const womensRanks = {
	2025: { regularWeeks: [], postseason: true },
	2026: { regularWeeks: [1, 2, 19], postseason: true },
	2027: { regularWeeks: [1, 3], postseason: false },
};

describe('yearTargetUrl', () => {
	it('keeps a published week even if it was the latest in the source season', () => {
		expect(yearTargetUrl(football.fbs, fbs('1936', '10'), '2025')).toBe('/ncaaf/ranking/fbs/2025/10');
	});

	it.each(['5', '10'])('falls back from missing week %s to the latest live snapshot', (week) => {
		expect(yearTargetUrl(football.fbs, fbs('1936', week), '2026')).toBe('/ncaaf/ranking/fbs/2026/2');
	});

	it('falls back to a Final if the destination skipped the selected week', () => {
		expect(yearTargetUrl(football.fbs, fbs('2026', '2'), '2025')).toBe('/ncaaf/ranking/fbs/2025/final');
	});

	it('falls back from Final when the destination has no Final', () => {
		expect(yearTargetUrl(football.fbs, fbs('2025', 'final'), '2026')).toBe('/ncaaf/ranking/fbs/2026/2');
	});

	it.each([
		['2025', '2026', 'final', 'final'],
		['2026', '2025', '19', 'final'],
		['2026', '2027', '1', '1'],
		['2026', '2027', '2', '3'],
		['2026', '2027', 'final', '3'],
	])('selects a published NCAAW snapshot going from %s to %s (%s → %s)', (year, newYear, week, target) => {
		const url = yearTargetUrl(womensRanks, { sport: 'ncaaw', division: 'd1', year, week }, newYear);
		expect(url).toBe(`/ncaaw/ranking/d1/${newYear}/${target}`);
	});
});

describe('weekTargetUrl', () => {
	it('builds the URL for the selected week', () => {
		expect(weekTargetUrl(fbs('2025', '3'), '5')).toBe('/ncaaf/ranking/fbs/2025/5');
	});

	it('builds a Final URL', () => {
		expect(weekTargetUrl(fbs('2025', '3'), 'final')).toBe('/ncaaf/ranking/fbs/2025/final');
	});
});

describe('divisionTargetUrl', () => {
	it('keeps the year and week when both were published in the destination division', () => {
		expect(divisionTargetUrl(football, fbs('2025', '5'), 'fcs')).toBe('/ncaaf/ranking/fcs/2025/5');
	});

	it.each(['3', 'final'])('falls back to the latest snapshot when %s was not published', (week) => {
		expect(divisionTargetUrl(football, fbs('2025', week), 'fcs')).toBe('/ncaaf/ranking/fcs/2025/9');
	});

	it('falls back to the latest year if the destination division has not published the selected year', () => {
		expect(divisionTargetUrl(football, fbs('2026', '2'), 'fcs')).toBe('/ncaaf/ranking/fcs/2025/9');
	});

	it('keeps the current path for an unpublished division', () => {
		expect(divisionTargetUrl({ fbs: football.fbs }, fbs('2026', '1'), 'fcs')).toBe('/ncaaf/ranking/fbs/2026/1');
	});
});
