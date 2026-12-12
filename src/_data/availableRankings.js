const { availableRankings } = require('../../eleventy/lib/utils');
const { SPORTS } = require('../../eleventy/lib/constants');

module.exports = async function () {
	const result = {};
	for (const sport of Object.keys(SPORTS)) {
		const availability = await availableRankings(sport);
		if (Object.keys(availability).length) result[sport] = availability;
	}
	return result;
};
