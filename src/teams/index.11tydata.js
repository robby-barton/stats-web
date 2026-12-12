const { getRankedTeams } = require('../../eleventy/lib/utils');
const { assetPath } = require('../../eleventy/lib/manifest');

module.exports = async function () {
	// Keep the existing football directory and add schools ranked in women's
	// basketball. An ESPN school ID maps to one page with per-sport history.
	const byId = new Map();
	for (const sport of ['ncaaf', 'ncaaw']) {
		const teams = await getRankedTeams(sport);
		for (const team of teams) {
			if (!byId.has(team.team_id)) {
				byId.set(team.team_id, team);
			}
		}
	}
	const teams = Array.from(byId.values());
	teams.sort((a, b) => (a.name > b.name ? 1 : a.name < b.name ? -1 : 0));

	return {
		title: 'Teams',
		description: 'Teams included in one or more rankings',
		islandScript: assetPath('src/client/teams.ts'),
		teamsData: {
			teams,
		},
	};
};
