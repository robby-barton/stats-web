const { availableRankings, getRanking, latestRankingSnapshot } = require('../eleventy/lib/utils');
const { isFbsDivision } = require('../eleventy/lib/constants');
const { assetPath } = require('../eleventy/lib/manifest');

module.exports = async function () {
	const sport = 'ncaaf';
	const availRanks = await availableRankings(sport);
	const { division, year, week } = latestRankingSnapshot(availRanks);
	const ranking = await getRanking(sport, isFbsDivision(division), year, week);

	return {
		title: null,
		description: 'Computer rankings for FBS and FCS college football seasons.',
		islandScript: assetPath('src/client/ranking.ts'),
		rankingData: { availRanks, ranking, division, year, week, sport },
	};
};
