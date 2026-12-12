import path from 'path';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [tailwindcss()],
	publicDir: false,
	resolve: {
		alias: {
			'@components': path.resolve(import.meta.dirname, 'components'),
			'@lib': path.resolve(import.meta.dirname, 'lib'),
			'@styles': path.resolve(import.meta.dirname, 'styles'),
		},
	},
	build: {
		// Keep the Vite 7 browser baseline; Vite 8 raises its default target.
		target: ['chrome107', 'edge107', 'firefox104', 'safari16'],
		manifest: true,
		cssCodeSplit: false,
		outDir: 'src/assets/build',
		emptyOutDir: false,
		rolldownOptions: {
			input: {
				ranking: path.resolve(import.meta.dirname, 'src/client/ranking.ts'),
				teams: path.resolve(import.meta.dirname, 'src/client/teams.ts'),
				team: path.resolve(import.meta.dirname, 'src/client/team.ts'),
				gameCount: path.resolve(import.meta.dirname, 'src/client/game-count.ts'),
			},
			output: {
				entryFileNames: '[name]-[hash].js',
				chunkFileNames: 'chunks/[name]-[hash].js',
				assetFileNames: 'assets/[name]-[hash][extname]',
			},
		},
	},
});
