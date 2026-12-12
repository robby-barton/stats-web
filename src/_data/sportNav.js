const { availableRankings, latestRankingSnapshot } = require('../../eleventy/lib/utils');
const { SPORTS } = require('../../eleventy/lib/constants');

module.exports = async function () {
	const nav = {};
	for (const sport of Object.keys(SPORTS)) {
		const snapshot = latestRankingSnapshot(await availableRankings(sport));
		if (snapshot) {
			const { division, year, week } = snapshot;
			nav[sport] = `/${sport}/ranking/${division}/${year}/${week}/`;
		}
	}
	return nav;
};
