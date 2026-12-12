const { availableRankings } = require('../../eleventy/lib/utils');
const { SPORTS } = require('../../eleventy/lib/constants');

module.exports = async function () {
	const result = {};
	for (const [sportKey, sportConfig] of Object.entries(SPORTS)) {
		const avail = await availableRankings(sportConfig.dbSport);
		// Optional sports with no ranking rows resolve to {}; omit those keys so
		// consumers (e.g. the 404 redirect script's known-sport list) only see
		// sports that actually have generated pages.
		if (Object.keys(avail).length) {
			result[sportKey] = avail;
		}
	}
	return result;
};
