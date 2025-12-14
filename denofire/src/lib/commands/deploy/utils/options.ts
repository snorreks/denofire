import { join } from '@std/path';
import { logger } from '$lib/utils/logger.ts';

export interface DeployOptions {
	flavor: string;
	dryRun?: boolean;
	force?: boolean;
	verbose?: boolean;
	only?: string;
	region?: string;
	concurrency?: number;
	retryAmount?: number;
	minify?: boolean;
	sourcemap?: boolean;
	functionsDirectory?: string;
	projectId?: string;
	nodeVersion?: string;
	debug?: boolean;
}

interface DenofireConfig {
	functionsDirectory?: string;
	flavors?: Record<string, string>;
	region?: string;
	nodeVersion?: string;
}

/**
 * Merges CLI options with denofire.json config.
 * @param cliOptions The options from the command line.
 * @returns The merged options.
 */
export async function getOptions(
	cliOptions: DeployOptions,
): Promise<DeployOptions> {
	const configPath = join(Deno.cwd(), 'denofire.json');
	let config: DenofireConfig = {};
	try {
		const configContent = await Deno.readTextFile(configPath);
		config = JSON.parse(configContent);
		logger.debug(`Using configuration from ${configPath}`);
	} catch (e) {
		if (e instanceof Deno.errors.NotFound) {
			logger.debug('denofire.json not found, using command-line options.');
		} else {
			logger.error(
				`Failed to read denofire.json at ${configPath}: ${
					(e as Error).message
				}`,
			);
			Deno.exit(1);
		}
	}

	const options: DeployOptions = {
		...cliOptions,
		functionsDirectory: cliOptions.functionsDirectory ||
			config.functionsDirectory ||
			'src/controllers',
		region: cliOptions.region || config.region,
		nodeVersion: cliOptions.nodeVersion || config.nodeVersion || '20',
		projectId: cliOptions.projectId ||
			(config.flavors && config.flavors[cliOptions.flavor]),
	};

	logger.setLogSeverity(options);
	logger.debug('Starting deployment...');
	logger.debug('Options:', options);

	return options;
}
