// A smoke-test dataset, not an implementation of the SQL queries. The fixture
// deliberately skips FBS week 2 and has no FCS or optional NCAAW rankings.
const teams = {
	ncaaf: [
		{ team_id: 101, name: 'Example State' },
		{ team_id: 102, name: 'Test Tech' },
	],
	ncaam: [{ team_id: 101, name: 'Example State' }],
};

const snapshots = [
	{ sport: 'ncaaf', year: 2026, week: 1, postseason: 0, teamIds: [101, 102] },
	{ sport: 'ncaaf', year: 2026, week: 3, postseason: 0, teamIds: [102, 101] },
	{ sport: 'ncaaf', year: 2026, week: 4, postseason: 1, teamIds: [102, 101] },
	{ sport: 'ncaam', year: 2026, week: 2, postseason: 0, teamIds: [101] },
];

function rankingRows(sport, year) {
	return snapshots
		.filter((snapshot) => snapshot.sport === sport && (year === undefined || snapshot.year === year))
		.flatMap(({ year, week, postseason, teamIds }) =>
			teamIds.map((teamId, index) => ({
				team_id: teamId,
				year,
				week,
				postseason,
				conf: 'TEST',
				final_rank: index + 1,
				final_raw: 100 - index,
				wins: 1,
				losses: 0,
				ties: 0,
				sos_rank: index + 1,
				srs_rank: index + 1,
			})),
		);
}

module.exports = {
	async availableRankingsDB(sport, fbs) {
		if (!fbs) return [];
		if (sport === 'ncaaf') return [{ year: 2026, regular_weeks: [1, 3], postseason: 1 }];
		if (sport === 'ncaam') return [{ year: 2026, regular_weeks: [2], postseason: 0 }];
		return [];
	},
	async availableTeamsDB(sport) {
		return teams[sport] ?? [];
	},
	async getRankingsForYearDB(sport, fbs, year) {
		return fbs ? rankingRows(sport, year) : [];
	},
	async getRankingsForDivisionDB(sport, fbs) {
		return fbs ? rankingRows(sport) : [];
	},
	async getAllTeamRankingsDB(sport) {
		return rankingRows(sport);
	},
	async allGamesDB() {
		return [{ team_id: 101, sun: 0, mon: 0, tue: 0, wed: 0, thu: 0, fri: 0, sat: 1, total: 1 }];
	},
};
