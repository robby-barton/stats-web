module.exports = {
	eleventyComputed: {
		// Only emit the /ncaaw/ redirect stub when women's ranking data exists
		// (sportNav.ncaaw is set by src/_data/sportNav.js). With no data the
		// page is skipped entirely, matching the sportNav gate.
		permalink: (data) => (data.sportNav.ncaaw ? '/ncaaw/' : false),
	},
};
