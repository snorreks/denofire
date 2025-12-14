import { join } from '@std/path';

/**
 * Finds all function files in a directory.
 * @param dir The directory to search.
 * @returns A promise that resolves to an array of function file paths.
 */
export async function findFunctions(dir: string): Promise<string[]> {
	const functions: string[] = [];
	for await (const entry of Deno.readDir(dir)) {
		const path = join(dir, entry.name);
		if (entry.isDirectory) {
			functions.push(...(await findFunctions(path)));
		} else if (
			entry.isFile &&
			(entry.name.endsWith('.ts') || entry.name.endsWith('.js'))
		) {
			functions.push(path);
		}
	}
	return functions;
}
