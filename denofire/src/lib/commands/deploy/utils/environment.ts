import { join } from '@std/path';

/**
 * Gets the environment variables for a given flavor.
 * @param flavor The flavor to get the environment for.
 * @returns A promise that resolves to a record of environment variables.
 */
export async function getEnvironment(
	flavor: string,
): Promise<Record<string, string>> {
	const envPath = join(Deno.cwd(), `.env.${flavor}`);
	try {
		const envContent = await Deno.readTextFile(envPath);
		return envContent.split('\n').reduce(
			(acc, line) => {
				const [key, value] = line.split('=');
				if (key && value && !key.startsWith('FIREBASE_SERVICE_ACCOUNT')) {
					acc[key] = value;
				}
				return acc;
			},
			{} as Record<string, string>,
		);
	} catch (e) {
		if (e instanceof Deno.errors.NotFound) {
			return {};
		}
		throw e;
	}
}
