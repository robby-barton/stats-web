module.exports = function (eleventyConfig) {
	const { serializeJson } = require('./eleventy/lib/serialize');
	const { clearManifestCache } = require('./eleventy/lib/manifest');

	if (['serve', 'watch'].includes(process.env.ELEVENTY_RUN_MODE)) {
		// Git ignores the stamp, but Eleventy must see it. Watch the stamp instead
		// of the generated assets, which may still be changing during a Vite build.
		eleventyConfig.setUseGitIgnore(false);
		eleventyConfig.ignores.add('src/assets/build/**');
		eleventyConfig.watchIgnores.add('src/assets/build/**');
		eleventyConfig.addWatchTarget('.vite-assets-stamp');
	}

	eleventyConfig.on('eleventy.before', () => {
		const { clearCaches } = require('./eleventy/lib/utils');
		clearCaches();
		clearManifestCache();
	});

	eleventyConfig.addFilter('json', serializeJson);

	eleventyConfig.addPassthroughCopy({ public: '.' });
	eleventyConfig.addPassthroughCopy({ 'src/assets/build': 'assets/build' });

	return {
		dir: {
			input: 'src',
			output: '_site',
			includes: '_includes',
		},
		markdownTemplateEngine: 'njk',
		htmlTemplateEngine: 'njk',
		templateFormats: ['njk', 'md', 'html', '11ty.js'],
	};
};
