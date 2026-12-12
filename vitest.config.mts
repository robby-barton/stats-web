import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
	resolve: {
		alias: {
			'@components': path.resolve(import.meta.dirname, 'components'),
			'@lib': path.resolve(import.meta.dirname, 'lib'),
			'@styles': path.resolve(import.meta.dirname, 'styles'),
		},
	},
	test: {
		include: ['**/*.test.{js,ts,mjs}'],
		exclude: ['node_modules/**', 'src/assets/build/**', '_site/**'],
	},
});
