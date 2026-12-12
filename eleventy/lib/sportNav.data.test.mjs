import { createRequire } from 'module';
import { describe, expect, it } from 'vitest';

// Share the data file's CJS require graph so setDb() changes its utils instance.
const require = createRequire(import.meta.url);
const utils = require('./utils.js');
const sportNavData = require('../../src/_data/sportNav.js');

function season(year, regular_weeks, postseason = 0) {
	return { year, regular_weeks, postseason };
}

function setSchedules({ fbs = [season(2026, [1, 2])], fcs = [], ncaaw = [] } = {}) {
	utils.setDb({
		availableRankingsDB: async (sport, isFbs) => {
			if (sport === 'ncaaf') return isFbs ? fbs : fcs;
			if (sport === 'ncaam' && isFbs) return [season(2026, [1, 18], 1)];
			if (sport === 'ncaaw' && isFbs) return ncaaw;
			return [];
		},
	});
}

describe('sportNav data', () => {
	it('points ncaaw at the latest season even when an older season has a Final', async () => {
		setSchedules({ ncaaw: [season(2026, null, 1), season(2027, [1, 3])] });
		const nav = await sportNavData();
		expect(nav.ncaaw).toBe('/ncaaw/ranking/d1/2027/3/');
	});

	it('points ncaaw at the archived Final when it is the only snapshot of the latest season', async () => {
		setSchedules({ ncaaw: [season(2026, null, 1)] });
		const nav = await sportNavData();
		expect(nav.ncaaw).toBe('/ncaaw/ranking/d1/2026/final/');
	});

	it('keeps the FBS preference and never links a week only FCS published', async () => {
		setSchedules({ fcs: [season(2026, [1, 2, 3])] });
		const nav = await sportNavData();
		expect(nav.ncaaf).toBe('/ncaaf/ranking/fbs/2026/2/');
		expect(nav.ncaam).toBe('/ncaam/ranking/d1/2026/final/');
	});

	it('falls back to FCS when FBS has no published snapshots', async () => {
		setSchedules({ fbs: [], fcs: [season(2024, [1, 3, 5], 1)] });
		const nav = await sportNavData();
		expect(nav.ncaaf).toBe('/ncaaf/ranking/fcs/2024/final/');
	});

	it('omits ncaaw when women ranking rows are absent', async () => {
		setSchedules();
		expect(Object.keys(await sportNavData())).toEqual(['ncaaf', 'ncaam']);
	});
});
