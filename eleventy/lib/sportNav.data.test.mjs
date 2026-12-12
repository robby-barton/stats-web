import { createRequire } from 'module';
import { describe, expect, it } from 'vitest';

// Load the data file and utils through the same CJS require graph so setDb()
// patches the instance the data file actually uses.
const require = createRequire(import.meta.url);
const utils = require('./utils.js');
const sportNavData = require('../../src/_data/sportNav.js');

describe('sportNav data', () => {
	it('points ncaaw at the latest season and the Final when it exists', async () => {
		utils.setDb({
			availableRankingsDB: async (sport) => {
				if (sport === 'ncaaf') {
					return [{ year: 2024, weeks: 15, postseason: 1 }];
				}
				if (sport === 'ncaam') {
					return [{ year: 2026, weeks: 18, postseason: 1 }];
				}
				if (sport === 'ncaaw') {
					return [
						{ year: 2026, weeks: 0, postseason: 1 },
						{ year: 2027, weeks: 3, postseason: 0 },
					];
				}
				return [];
			},
		});

		const nav = await sportNavData();
		// The live 2027 season has no Final yet, so the nav links its last week.
		expect(nav.ncaaw).toBe('/ncaaw/ranking/d1/2027/3/');
	});

	it('points ncaaw at the archived Final when it is the only snapshot of the latest season', async () => {
		utils.setDb({
			availableRankingsDB: async (sport) => {
				if (sport === 'ncaaf') {
					return [{ year: 2024, weeks: 15, postseason: 1 }];
				}
				if (sport === 'ncaam') {
					return [{ year: 2026, weeks: 18, postseason: 1 }];
				}
				if (sport === 'ncaaw') {
					return [{ year: 2026, weeks: 0, postseason: 1 }];
				}
				return [];
			},
		});

		const nav = await sportNavData();
		expect(nav.ncaaw).toBe('/ncaaw/ranking/d1/2026/final/');
	});

	it('omits ncaaw when women ranking rows are absent', async () => {
		utils.setDb({
			availableRankingsDB: async (sport) => {
				if (sport === 'ncaaf') {
					return [{ year: 2024, weeks: 15, postseason: 1 }];
				}
				if (sport === 'ncaam') {
					return [{ year: 2026, weeks: 18, postseason: 1 }];
				}
				return [];
			},
		});

		const nav = await sportNavData();
		expect(nav.ncaaw).toBeUndefined();
		expect(Object.keys(nav).sort()).toEqual(['ncaaf', 'ncaam']);
	});
});
