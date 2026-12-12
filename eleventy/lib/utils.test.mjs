import { beforeEach, describe, expect, it } from 'vitest';

async function loadUtils() {
	return await import('./utils.js');
}

beforeEach(() => {
	delete process.env.ELEVENTY_ALL_YEARS;
});

describe('caching', () => {
	function makeDb(callCounts) {
		return {
			availableRankingsDB: async () => {
				callCounts.rankings += 1;
				return [{ year: 2024, postseason: 1, regular_weeks: [1, 2, 3, 4, 5] }];
			},
			availableTeamsDB: async () => {
				callCounts.teams += 1;
				return [{ team_id: 1, name: 'Alpha', logo: '', logo_dark: '' }];
			},
			getRankingsForYearDB: async () => [],
			getRankingsForDivisionDB: async () => [],
			getAllTeamRankingsDB: async () => [],
			allGamesDB: async () => [],
		};
	}

	it('shares the cache between two sequential calls (one underlying fetch)', async () => {
		const utils = await loadUtils();
		const calls = { rankings: 0, teams: 0 };
		utils.setDb(makeDb(calls));

		const first = await utils.availableTeams('ncaaf');
		const second = await utils.availableTeams('ncaaf');

		expect(calls.teams).toBe(1);
		expect(second).toBe(first);
	});

	it('shares one in-flight availability load between concurrent callers', async () => {
		const utils = await loadUtils();
		const calls = { rankings: 0, teams: 0 };
		utils.setDb(makeDb(calls));

		const [a, b] = await Promise.all([utils.availableRankings('ncaaf'), utils.availableRankings('ncaaf')]);

		expect(calls.rankings).toBe(2); // Once per division, not once per caller.
		expect(b).toBe(a);
	});

	it('clearCaches forces a refetch on the next call', async () => {
		const utils = await loadUtils();
		const calls = { rankings: 0, teams: 0 };
		utils.setDb(makeDb(calls));

		await utils.availableTeams('ncaaf');
		expect(calls.teams).toBe(1);

		utils.clearCaches();
		await utils.availableTeams('ncaaf');
		expect(calls.teams).toBe(2);
	});
});

describe('rankings', () => {
	it('builds rankings per year', async () => {
		const utils = await loadUtils();
		utils.setDb({
			availableRankingsDB: async () => [],
			availableTeamsDB: async () => [{ team_id: 1, name: 'Alpha', logo: '', logo_dark: '' }],
			getRankingsForYearDB: async () => [
				{
					team_id: 1,
					conf: 'C1',
					final_rank: 1,
					final_raw: 5.5,
					wins: 10,
					losses: 2,
					ties: 0,
					sos_rank: 2,
					srs_rank: 1,
					week: 1,
					postseason: 0,
				},
			],
			getRankingsForDivisionDB: async () => [],
			getAllTeamRankingsDB: async () => [],
			allGamesDB: async () => [],
		});

		const ranking = await utils.getRanking('ncaaf', true, 2024, '1');
		expect(ranking).toHaveLength(1);
		expect(ranking[0].team.name).toBe('Alpha');
		expect(ranking[0].record).toBe('10-2');
	});

	it('builds rankings for all years when enabled', async () => {
		process.env.ELEVENTY_ALL_YEARS = '1';
		const utils = await loadUtils();
		utils.setDb({
			availableRankingsDB: async () => [],
			availableTeamsDB: async () => [{ team_id: 7, name: 'Beta', logo: '', logo_dark: '' }],
			getRankingsForDivisionDB: async () => [
				{
					team_id: 7,
					conf: 'C2',
					final_rank: 3,
					final_raw: 9.1,
					wins: 8,
					losses: 4,
					ties: 1,
					sos_rank: 5,
					srs_rank: 6,
					week: 2,
					postseason: 0,
					year: 2023,
				},
			],
			getRankingsForYearDB: async () => [],
			getAllTeamRankingsDB: async () => [],
			allGamesDB: async () => [],
		});

		const ranking = await utils.getRanking('ncaaf', false, 2023, '2');
		expect(ranking).toHaveLength(1);
		expect(ranking[0].team.name).toBe('Beta');
		expect(ranking[0].record).toBe('8-4-1');
	});

	it('isolates rankings by sport', async () => {
		const utils = await loadUtils();
		utils.setDb({
			availableRankingsDB: async () => [],
			availableTeamsDB: async (sport) => {
				if (sport === 'ncaam') {
					return [{ team_id: 10, name: 'Hoops U', logo: '', logo_dark: '' }];
				}
				return [{ team_id: 1, name: 'Gridiron U', logo: '', logo_dark: '' }];
			},
			getRankingsForYearDB: async (sport) => {
				if (sport === 'ncaam') {
					return [
						{
							team_id: 10,
							conf: 'B10',
							final_rank: 1,
							final_raw: 8.0,
							wins: 25,
							losses: 5,
							ties: 0,
							sos_rank: 3,
							srs_rank: 2,
							week: 5,
							postseason: 0,
						},
					];
				}
				return [];
			},
			getRankingsForDivisionDB: async () => [],
			getAllTeamRankingsDB: async () => [],
			allGamesDB: async () => [],
		});

		const cbbRanking = await utils.getRanking('ncaam', true, 2025, '5');
		expect(cbbRanking).toHaveLength(1);
		expect(cbbRanking[0].team.name).toBe('Hoops U');
		expect(cbbRanking[0].record).toBe('25-5');

		const cfbRanking = await utils.getRanking('ncaaf', true, 2025, '5');
		expect(cfbRanking).toHaveLength(0);
	});
});

describe('optional sports', () => {
	function makeEmptyDb() {
		return {
			availableRankingsDB: async () => [],
			availableTeamsDB: async (sport) =>
				sport === 'ncaaw' ? [] : [{ team_id: 1, name: 'Alpha', logo: '', logo_dark: '' }],
			getRankingsForYearDB: async () => [],
			getRankingsForDivisionDB: async () => [],
			getAllTeamRankingsDB: async () => [],
			allGamesDB: async () => [],
		};
	}

	it('resolves to empty data for an optional sport with no ranking rows', async () => {
		const utils = await loadUtils();
		utils.setDb(makeEmptyDb());

		await expect(utils.availableRankings('ncaaw')).resolves.toEqual({});
	});

	it('does not hide database errors for an optional sport', async () => {
		const utils = await loadUtils();
		utils.setDb({
			...makeEmptyDb(),
			availableRankingsDB: async () => {
				throw new Error('database unavailable');
			},
		});
		await expect(utils.availableRankings('ncaaw')).rejects.toThrow('database unavailable');
	});

	it('rejects missing metadata for an optional sport with published rankings', async () => {
		const utils = await loadUtils();
		utils.setDb({
			...makeEmptyDb(),
			getAllTeamRankingsDB: async () => [{ team_id: 5, final_rank: 1, year: 2027, week: 1, postseason: 0 }],
		});
		await expect(utils.getTeamRankings('ncaaw', 5)).rejects.toThrow(/no teams available/);
	});

	it('still throws for a required sport with no ranking or team rows', async () => {
		const utils = await loadUtils();
		utils.setDb({ ...makeEmptyDb(), availableTeamsDB: async () => [] });

		await expect(utils.availableRankings('ncaaf')).rejects.toThrow(/no rankings available/);
		await expect(utils.getTeamRankings('ncaaf', 1)).rejects.toThrow(/no teams available/);
	});

	it('emits no ncaaw ranking or team paths when the sport has no data', async () => {
		const utils = await loadUtils();
		utils.setDb({
			...makeEmptyDb(),
			availableRankingsDB: async (sport) => {
				if (sport === 'ncaaf') {
					return [{ year: 2024, postseason: 1, regular_weeks: [1, 2, 3, 4, 5] }];
				}
				if (sport === 'ncaam') {
					return [{ year: 2025, postseason: 0, regular_weeks: [1, 2, 3, 4] }];
				}
				return [];
			},
			availableTeamsDB: async () => [{ team_id: 1, name: 'Alpha', logo: '', logo_dark: '' }],
			getAllTeamRankingsDB: async (sport) => {
				if (sport === 'ncaaf') {
					return [{ team_id: 1, final_rank: 5, year: 2024, week: 1, postseason: 0 }];
				}
				return [];
			},
		});

		const rankingPaths = await utils.getRankingPathParams();
		expect(rankingPaths.some((p) => p.params.sport === 'ncaaw')).toBe(false);

		const teamPaths = await utils.getTeamPathParams();
		expect(teamPaths).toHaveLength(1);
		expect(teamPaths[0].params.team).toBe('1');
	});

	it('emits ncaaw d1 paths for actual weeks plus the Final', async () => {
		const utils = await loadUtils();
		utils.setDb({
			...makeEmptyDb(),
			availableRankingsDB: async (sport) => {
				if (sport === 'ncaaw') {
					// Live season (no Final yet) plus an archived season whose
					// only snapshot is the Final.
					return [
						{ year: 2027, postseason: 0, regular_weeks: [1, 3] },
						{ year: 2026, postseason: 1, regular_weeks: null },
					];
				}
				if (sport === 'ncaaf') {
					return [{ year: 2024, postseason: 1, regular_weeks: [1, 2, 3, 4, 5] }];
				}
				return [{ year: 2025, postseason: 0, regular_weeks: [1, 2, 3, 4] }];
			},
			availableTeamsDB: async (sport) => {
				if (sport === 'ncaaw') {
					return [{ team_id: 5, name: 'Womens U', logo: '', logo_dark: '' }];
				}
				return [{ team_id: 1, name: 'Alpha', logo: '', logo_dark: '' }];
			},
			getAllTeamRankingsDB: async (sport) => {
				if (sport === 'ncaaw') {
					return [{ team_id: 5, final_rank: 1, year: 2027, week: 1, postseason: 0 }];
				}
				return [];
			},
		});

		const paths = await utils.getRankingPathParams();
		const ncaawPaths = paths.filter((p) => p.params.sport === 'ncaaw').map((p) => p.params);
		// Year keys iterate in ascending numeric order (JS integer-key semantics).
		expect(ncaawPaths).toEqual([
			{ sport: 'ncaaw', division: 'd1', year: '2026', week: 'final' },
			{ sport: 'ncaaw', division: 'd1', year: '2027', week: '1' },
			{ sport: 'ncaaw', division: 'd1', year: '2027', week: '3' },
		]);

		const teamPaths = await utils.getTeamPathParams();
		expect(teamPaths.map((p) => p.params.team)).toEqual(['5']);
	});

	it('dedupes shared team IDs across sports into one team page', async () => {
		const utils = await loadUtils();
		utils.setDb({
			...makeEmptyDb(),
			availableTeamsDB: async (sport) => {
				if (sport === 'ncaaw') {
					return [
						{ team_id: 7, name: 'Shared U (W)', logo: '', logo_dark: '' },
						{ team_id: 5, name: "Women's College", logo: '', logo_dark: '' },
					];
				}
				if (sport === 'ncaaf') {
					return [
						{ team_id: 7, name: 'Shared U', logo: '', logo_dark: '' },
						{ team_id: 1, name: 'Alpha', logo: '', logo_dark: '' },
					];
				}
				return [{ team_id: 7, name: 'Shared U (M)', logo: '', logo_dark: '' }];
			},
			getAllTeamRankingsDB: async (sport) => {
				if (sport === 'ncaaf') {
					return [
						{ team_id: 7, final_rank: 5, year: 2024, week: 1, postseason: 0 },
						{ team_id: 1, final_rank: 9, year: 2024, week: 1, postseason: 0 },
					];
				}
				if (sport === 'ncaaw') {
					// Team 7 is a shared school (same ESPN id across sports);
					// team 5 is women's-basketball-only.
					return [
						{ team_id: 7, final_rank: 2, year: 2027, week: 1, postseason: 0 },
						{ team_id: 5, final_rank: 4, year: 2027, week: 1, postseason: 0 },
					];
				}
				return [];
			},
		});

		const paths = await utils.getTeamPathParams();
		const teamIds = paths.map((p) => p.params.team).sort();
		expect(teamIds).toEqual(['1', '5', '7']);
	});

	it('returns empty team rankings without a team lookup when a sport has no ranking rows', async () => {
		const utils = await loadUtils();
		let teamsQueried = 0;
		utils.setDb({
			...makeEmptyDb(),
			availableTeamsDB: async () => {
				teamsQueried += 1;
				throw new Error('should not query teams when rankings are empty');
			},
		});

		await expect(utils.getTeamRankings('ncaaw', 1)).resolves.toEqual([]);
		await expect(utils.getRankedTeams('ncaaw')).resolves.toEqual([]);
		expect(teamsQueried).toBe(0);
	});

	it('uses the sport-specific team metadata on ranking rows', async () => {
		const utils = await loadUtils();
		utils.setDb({
			...makeEmptyDb(),
			availableTeamsDB: async (sport) => {
				if (sport === 'ncaaw') {
					return [{ team_id: 7, name: 'Shared U (W)', logo: 'w.png', logo_dark: 'w-dark.png' }];
				}
				return [{ team_id: 7, name: 'Shared U', logo: 'f.png', logo_dark: 'f-dark.png' }];
			},
			getRankingsForYearDB: async (sport) => {
				if (sport === 'ncaaw') {
					return [
						{
							team_id: 7,
							conf: 'B10',
							final_rank: 1,
							final_raw: 3.2,
							wins: 30,
							losses: 3,
							ties: 0,
							sos_rank: 4,
							srs_rank: 1,
							week: 5,
							postseason: 0,
						},
					];
				}
				return [];
			},
			getAllTeamRankingsDB: async (sport) => {
				if (sport === 'ncaaw') {
					return [{ team_id: 7, final_rank: 1, year: 2027, week: 5, postseason: 0 }];
				}
				return [];
			},
		});

		const ranking = await utils.getRanking('ncaaw', true, 2027, '5');
		expect(ranking).toHaveLength(1);
		expect(ranking[0].team.name).toBe('Shared U (W)');
		expect(ranking[0].team.logo).toBe('w.png');

		const rankedTeams = await utils.getRankedTeams('ncaaw');
		expect(rankedTeams).toHaveLength(1);
		expect(rankedTeams[0].name).toBe('Shared U (W)');
	});
});

describe('division-aware ranking paths', () => {
	function makeEmptyDb() {
		return {
			availableRankingsDB: async () => [],
			availableTeamsDB: async (sport) =>
				sport === 'ncaaw' ? [] : [{ team_id: 1, name: 'Alpha', logo: '', logo_dark: '' }],
			getRankingsForYearDB: async () => [],
			getRankingsForDivisionDB: async () => [],
			getAllTeamRankingsDB: async () => [],
			allGamesDB: async () => [],
		};
	}

	function regularWeeksRows(year, weeks) {
		return [{ year, postseason: 0, regular_weeks: weeks }];
	}

	it('generates per-division paths so unequal schedules do not synthesize empty pages', async () => {
		const utils = await loadUtils();
		utils.setDb({
			...makeEmptyDb(),
			availableRankingsDB: async (sport, fbs) => {
				if (sport === 'ncaaf' && fbs === true) {
					return regularWeeksRows(2001, [1, 2, 3]);
				}
				if (sport === 'ncaaf' && fbs === false) {
					return regularWeeksRows(2001, [1, 2, 3, 4]);
				}
				if (sport === 'ncaam' && fbs === true) {
					return regularWeeksRows(2025, [1, 2, 3, 4]);
				}
				return [];
			},
		});

		const paths = await utils.getRankingPathParams();
		const fbsWeeks = paths
			.filter((p) => p.params.sport === 'ncaaf' && p.params.division === 'fbs')
			.map((p) => p.params.week);
		const fcsWeeks = paths
			.filter((p) => p.params.sport === 'ncaaf' && p.params.division === 'fcs')
			.map((p) => p.params.week);
		expect(fbsWeeks).toEqual(['1', '2', '3']);
		expect(fcsWeeks).toEqual(['1', '2', '3', '4']);
	});

	it('does not generate pages for weeks the division never published', async () => {
		const utils = await loadUtils();
		utils.setDb({
			...makeEmptyDb(),
			availableRankingsDB: async (sport, fbs) => {
				if (sport === 'ncaam' && fbs === true) {
					// D1 rows stop at week 15; any week 16-17 rows live outside
					// the division and must not leak into its availability.
					return regularWeeksRows(
						2021,
						Array.from({ length: 15 }, (_, i) => i + 1),
					);
				}
				if (sport === 'ncaam' && fbs === false) {
					return regularWeeksRows(2021, [16, 17]);
				}
				if (sport === 'ncaaf') {
					return regularWeeksRows(2024, [1, 2, 3, 4, 5]);
				}
				return [];
			},
		});

		const paths = await utils.getRankingPathParams();
		const weeks = paths.filter((p) => p.params.sport === 'ncaam').map((p) => p.params.week);
		expect(weeks).toEqual(Array.from({ length: 15 }, (_, i) => String(i + 1)));
	});

	it('emits no Final path when the season has none and honors gaps in published weeks', async () => {
		const utils = await loadUtils();
		utils.setDb({
			...makeEmptyDb(),
			availableRankingsDB: async (sport, fbs) => {
				if (sport === 'ncaaf' && fbs === true) {
					return regularWeeksRows(2026, [1, 3]);
				}
				if (sport === 'ncaaf' && fbs === false) {
					return regularWeeksRows(2026, [1]);
				}
				if (sport === 'ncaam' && fbs === true) {
					return regularWeeksRows(2025, [1, 2, 3, 4]);
				}
				return [];
			},
		});

		const paths = await utils.getRankingPathParams();
		const fbsPaths = paths.filter((p) => p.params.sport === 'ncaaf' && p.params.division === 'fbs');
		expect(fbsPaths.map((p) => p.params.week)).toEqual(['1', '3']);
	});
});

describe('teams', () => {
	it('returns team rankings and ranked teams from a single load', async () => {
		const utils = await loadUtils();
		utils.setDb({
			availableRankingsDB: async () => [],
			availableTeamsDB: async () => [
				{ team_id: 1, name: 'Alpha', logo: '', logo_dark: '' },
				{ team_id: 2, name: 'Gamma', logo: '', logo_dark: '' },
			],
			getAllTeamRankingsDB: async () => [
				{ team_id: 1, final_rank: 5, year: 2020, week: 1, postseason: 0 },
				{ team_id: 2, final_rank: 10, year: 2021, week: 2, postseason: 0 },
			],
			getRankingsForDivisionDB: async () => [],
			getRankingsForYearDB: async () => [],
			allGamesDB: async () => [],
		});

		const alphaRanks = await utils.getTeamRankings('ncaaf', 1);
		const teams = await utils.getRankedTeams('ncaaf');

		expect(alphaRanks).toHaveLength(1);
		expect(alphaRanks[0].team.name).toBe('Alpha');
		expect(teams.map((team) => team.name)).toEqual(['Alpha', 'Gamma']);
	});

	it('returns team path params across all sports', async () => {
		const utils = await loadUtils();
		utils.setDb({
			availableRankingsDB: async () => [],
			availableTeamsDB: async () => [
				{ team_id: 1, name: 'Alpha', logo: '', logo_dark: '' },
				{ team_id: 3, name: 'Delta', logo: '', logo_dark: '' },
			],
			getAllTeamRankingsDB: async (sport) => {
				if (sport === 'ncaaf') {
					return [{ team_id: 1, final_rank: 5, year: 2020, week: 1, postseason: 0 }];
				}
				if (sport === 'ncaam') {
					return [{ team_id: 3, final_rank: 2, year: 2021, week: 1, postseason: 0 }];
				}
				return [];
			},
			getRankingsForDivisionDB: async () => [],
			getRankingsForYearDB: async () => [],
			allGamesDB: async () => [],
		});

		const paths = await utils.getTeamPathParams();
		const teamIds = paths.map((p) => p.params.team).sort();
		expect(teamIds).toEqual(['1', '3']);
	});
});
