const CHART_MAX_Y = 150;
// `optional` marks a sport the site builds without when the database has no
// rows for it yet (see availableRankings/availableTeams in utils.js). Required
// sports keep failing the build on empty data instead of silently dropping.
const SPORTS = {
	ncaaf: { dbSport: 'ncaaf', divisions: ['fbs', 'fcs'] },
	ncaam: { dbSport: 'ncaam', divisions: ['d1'] },
	ncaaw: { dbSport: 'ncaaw', divisions: ['d1'], optional: true },
};

// Ranking rows are stored per division in the shared `fbs` column: FBS and
// D1 use true, FCS uses false.
function isFbsDivision(division) {
	return division === 'fbs' || division === 'd1';
}

module.exports = {
	CHART_MAX_Y,
	SPORTS,
	isFbsDivision,
};
