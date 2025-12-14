// denofire/src/lib/utils/firebase_utils.ts
import { copy } from '@std/fs';

/**
 * Creates the content for the 'firebase.json' file.
 * @param nodeVersion - The Node.js version to use.
 * @returns The firebase.json content as a string.
 */
export function createFirebaseConfig(nodeVersion: string): string {
	const firebaseJsonContent = {
		functions: {
			source: 'src', // Tells Firebase to look in this dir
			runtime: `nodejs${nodeVersion}`,
		},
	};
	return JSON.stringify(firebaseJsonContent, null, 2);
}

/**
 * Creates the content for the 'package.json' file.
 * @param nodeVersion - The Node.js version to use.
 * @returns The package.json content as a string.
 */
export function createPackageJson(nodeVersion: string): string {
	const packageJsonContent = {
		type: 'module',
		main: 'index.js', // Points to our bundled output
		engines: {
			node: nodeVersion, // Specify Node.js version
		},
		// dependencies: {
		//   "firebase-admin": "^13.6.0",
		//   "firebase-functions": "^7.0.0",
		// },
	};
	return JSON.stringify(packageJsonContent, null, 2);
}

/**
 * Converts an environment object to a .env file content string.
 * @param environment - The environment object.
 * @returns The .env file content as a string.
 */
export function toDotEnvironmentCode(
	environment: Record<string, string>,
): string {
	return Object.entries(environment)
		.map(([key, value]) => `${key}=${value}`)
		.join('\n');
}

/**
 * Copies the .env file from the project root to the 'dist' folder.
 * @param sourceDir - The source directory containing the .env file.
 * @param destDir - The destination directory where the .env file should be copied.
 */
export async function copyEnvFile(sourceDir: URL, destDir: URL): Promise<void> {
	const envSourcePath = new URL('.env', sourceDir);
	const envDestPath = new URL('.env', destDir);

	console.warn(
		'🚨 WARNING: Copying .env file. This is NOT recommended for production!',
	);
	console.warn('Consider using `firebase functions:config:set` for secrets.');
	try {
		await copy(envSourcePath.pathname, envDestPath.pathname, {
			overwrite: true,
		});
		console.log(`Copied .env file to ${destDir.pathname}`);
	} catch (error) {
		if (error instanceof Deno.errors.NotFound) {
			console.warn(
				`Could not find .env file at ${envSourcePath.pathname}, skipping copy.`,
			);
		} else {
			throw error;
		}
	}
}
