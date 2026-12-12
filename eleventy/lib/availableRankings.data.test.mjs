import { createRequire } from 'module';
import { describe, expect, it } from 'vitest';

// Load the data file and utils through the same CJS require graph so setDb()
// patches the instance the data file actually uses.
const require = createRequire(import.meta.url);
const utils = require('./utils.js');
const availableRankingsData = require('../../src/_data/availableRankings.js');

describe('availableRankings data', () => {
	it('omits optional sports with no ranking rows so the 404 known-sport list stays truthful', async () => {
		utils.setDb({
			availableRankingsDB: async (sport) => {
				if (sport === 'ncaaf') {
					return [{ year: 2024, weeks: 5, postseason: 1 }];
				}
				if (sport === 'ncaam') {
					return [{ year: 2025, weeks: 4, postseason: 0 }];
				}
				return [];
			},
		});

		const result = await availableRankingsData();
		expect(Object.keys(result).sort()).toEqual(['ncaaf', 'ncaam']);
	});

	it('includes ncaaw when women ranking rows exist', async () => {
		utils.setDb({
			availableRankingsDB: async (sport) => {
				if (sport === 'ncaaf') {
					return [{ year: 2024, weeks: 5, postseason: 1 }];
				}
				if (sport === 'ncaam') {
					return [{ year: 2025, weeks: 4, postseason: 0 }];
				}
				if (sport === 'ncaaw') {
					return [
						{ year: 2026, weeks: 0, postseason: 1, regular_weeks: null },
						{ year: 2027, weeks: 3, postseason: 0, regular_weeks: [1, 3] },
					];
				}
				return [];
			},
		});

		const result = await availableRankingsData();
		expect(Object.keys(result).sort()).toEqual(['ncaaf', 'ncaam', 'ncaaw']);
		expect(result.ncaaw['2026']).toEqual({ weeks: 0, postseason: true, regularWeeks: [] });
		expect(result.ncaaw['2027']).toEqual({ weeks: 3, postseason: false, regularWeeks: [1, 3] });
	});
});
