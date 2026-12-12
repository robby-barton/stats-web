const CHART_MAX_Y = 150;
// `optional` marks a sport the site builds without when the database has no
// rows for it yet (see availableRankings/availableTeams in utils.js). Required
// sports keep failing the build on empty data instead of silently dropping.
const SPORTS = {
	ncaaf: { dbSport: 'ncaaf', divisions: ['fbs', 'fcs'] },
	ncaam: { dbSport: 'ncaam', divisions: ['d1'] },
	ncaaw: { dbSport: 'ncaaw', divisions: ['d1'], optional: true },
};

module.exports = {
	CHART_MAX_Y,
	SPORTS,
};
