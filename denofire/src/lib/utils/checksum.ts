/**
 * @file This file contains functions for generating, caching, and checking checksums.
 * @license MIT
 */

import { createHash } from 'https://deno.land/std@0.106.0/hash/mod.ts';
import { join } from '@std/path';
import { ensureDir, exists } from '@std/fs';
import type { ChecksumData } from '../types/checksum.ts';

/** The hashing algorithm to use. */
const algorithm = 'md5';
/** The encoding to use for the checksum. */
const encoding = 'hex';
/** The name of the folder where checksums are stored. */
const checksumsFolderName = '.checksums';

/**
 * Returns the path to the checksums folder.
 * @param options The options.
 * @returns The path to the checksums folder.
 */
export const checksumsFolderPath = (options: {
	outputDirectory: string;
	flavor: string;
}): string => join(options.outputDirectory, checksumsFolderName, options.flavor);

/**
 * Checks for changes in a function's code and environment.
 * @param deployFunction The function's data.
 * @returns The function's data if it has changed, otherwise undefined.
 */
export const checkForChanges = async (
	deployFunction: ChecksumData,
): Promise<ChecksumData | undefined> => {
	try {
		const { environment, outputRoot } = deployFunction;

		const newCode = await Deno.readTextFile(join(outputRoot, 'src/index.js'));

		const environmentString = environment
			? Object.entries(environment).map(([key, value]) => `${key}=${value}`).join('')
			: '';
		const cachedChecksum = deployFunction.checksum ??
			(await getCachedChecksum(deployFunction));
		const newChecksum = generateChecksum(newCode + environmentString);

		if (
			!deployFunction.force &&
			cachedChecksum &&
			cachedChecksum === newChecksum
		) {
			console.log(
				`%c${deployFunction.functionName} has not changed, skipping deployment`,
				'color: green',
			);
			return undefined;
		}

		deployFunction.checksum = newChecksum;
		return deployFunction;
	} catch (error) {
		console.warn(
			`%cError checking for local changes with ${deployFunction.functionName}.`,
			'color: yellow',
		);
		console.debug(error);
		return deployFunction;
	}
};

/**
 * Generates a checksum for a given string.
 * @param code The string to generate the checksum for.
 * @returns The checksum.
 */
const generateChecksum = (code: string): string => {
	const hash = createHash(algorithm);
	hash.update(code);
	return hash.toString(encoding);
};

/**
 * Gets the cached checksum for a function.
 * @param options The function's data.
 * @returns The cached checksum, or undefined if it doesn't exist.
 */
const getCachedChecksum = async ({
	outputDirectory,
	functionName,
	flavor,
}: ChecksumData): Promise<string | undefined> => {
	try {
		const checksumFileName = `${functionName}.${algorithm}`;
		const checksumPath = join(
			checksumsFolderPath({ outputDirectory, flavor }),
			checksumFileName,
		);
		if (await exists(checksumPath)) {
			return await Deno.readTextFile(checksumPath);
		}
		return undefined;
	} catch (error) {
		console.debug(error);
		return;
	}
};

/**
 * Caches a checksum locally.
 * @param options The function's data.
 */
export const cacheChecksumLocal = async ({
	outputDirectory,
	checksum,
	flavor,
	functionName,
}: ChecksumData): Promise<void> => {
	try {
		if (!checksum) {
			return;
		}
		const checksumFileName = `${functionName}.${algorithm}`;
		const folderPath = checksumsFolderPath({ outputDirectory, flavor });
		await ensureDir(folderPath);

		await Deno.writeTextFile(
			join(
				folderPath,
				checksumFileName,
			),
			checksum,
		);
	} catch (error) {
		console.debug(error);
	}
};
