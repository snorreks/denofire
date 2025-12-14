/**
 * @file This file contains the build function for the denofire CLI.
 * @license MIT
 */

import { build } from 'esbuild';
import { denoPlugins } from '@luca/esbuild-deno-loader';
import { join } from '@std/path';
import { ensureDir } from '@std/fs';
import { logger } from './logger.ts';

/**
 * The options for the buildFunction function.
 */
interface BuildFunctionOptions {
	/** The path to the function's source file. */
	inputFile: string;
	/** The path to the output file. */
	outputFile: string;
	/** The path to the deno.json file. */
	configPath?: string;
	/** Whether to minify the output. */
	minify?: boolean;
	/** Whether to generate sourcemaps. */
	sourcemap?: boolean;
}

/**
 * Builds a function using esbuild.
 * @param options The build options.
 */
export async function buildFunction(options: BuildFunctionOptions): Promise<void> {
	const { inputFile, outputFile, configPath, minify, sourcemap } = options;

	await ensureDir(join(outputFile, '..')); // Ensure output directory exists

	const banner = {
		js: `import { createRequire } from 'module'; const require = createRequire(import.meta.url);`,
	};

	try {
		await build({
			plugins: [...denoPlugins({ configPath })],
			entryPoints: [inputFile],
			outfile: outputFile,
			bundle: true,
			format: 'esm',
			platform: 'node', // for firebase functions
			external: ['firebase-functions', 'firebase-admin'],
			minify,
			sourcemap,
			banner,
		});
	} catch (error) {
		logger.error('buildFunction', {
			error,
			options,
		});
		throw error;
	}
}
