import { createRequire } from 'module';
import { describe, expect, it } from 'vitest';

// Share the data file's CJS require graph so setDb() changes its utils instance.
const require = createRequire(import.meta.url);
const utils = require('./utils.js');
const availableRankingsData = require('../../src/_data/availableRankings.js');

function setSchedules({ fcs = [], ncaaw = [] } = {}) {
	utils.setDb({
		availableRankingsDB: async (sport, fbs) => {
			if (sport === 'ncaaf') return fbs ? [{ year: 2026, postseason: 0, regular_weeks: [1, 2] }] : fcs;
			if (sport === 'ncaam' && fbs) return [{ year: 2025, postseason: 0, regular_weeks: [1, 2, 3, 4] }];
			if (sport === 'ncaaw' && fbs) return ncaaw;
			return [];
		},
	});
}

describe('availableRankings data', () => {
	it('omits unpublished divisions and optional sports from the 404 catalog', async () => {
		setSchedules();
		const result = await availableRankingsData();
		expect(Object.keys(result)).toEqual(['ncaaf', 'ncaam']);
		expect(Object.keys(result.ncaaf)).toEqual(['fbs']);
		expect(Object.keys(result.ncaam)).toEqual(['d1']);
	});

	it('keys availability per division so unequal schedules stay separate', async () => {
		setSchedules({ fcs: [{ year: 2001, postseason: 0, regular_weeks: [1, 2, 4] }] });
		const result = await availableRankingsData();
		expect(result.ncaaf).toEqual({
			fbs: { 2026: { postseason: false, regularWeeks: [1, 2] } },
			fcs: { 2001: { postseason: false, regularWeeks: [1, 2, 4] } },
		});
	});

	it('includes NCAAW when published, preserving gaps and Final-only seasons', async () => {
		setSchedules({
			ncaaw: [
				{ year: 2026, postseason: 1, regular_weeks: null },
				{ year: 2027, postseason: 0, regular_weeks: [1, 3] },
			],
		});
		const result = await availableRankingsData();
		expect(result.ncaaw).toEqual({
			d1: {
				2026: { postseason: true, regularWeeks: [] },
				2027: { postseason: false, regularWeeks: [1, 3] },
			},
		});
	});
});
