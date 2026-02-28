import { Command } from '@cliffy/command';
import { basename, join } from '@std/path';
import { runFunctions } from '$lib/utils/run-functions.ts';
import { logger } from '$lib/utils/logger.ts';
import { getOptions, type DeployOptions } from './utils/options.ts';
import { findFunctions } from './utils/find_functions.ts';
import { getEnvironment } from './utils/environment.ts';
import { processFunction } from './utils/process_function.ts';
import { retryFailedFunctions } from './utils/retry_failed_functions.ts';
import { prepareDependencies } from './utils/prepare_dependencies.ts';

export const deployCommand = new Command()
	.description('Builds and deploys all Firebase functions.')
	.option('--flavor <flavor:string>', 'The flavor to use for deployment.', {
		default: 'development',
	})
	.option('--dry-run', 'Show the deployment commands without executing them.')
	.option('--force', 'Force deploy all functions, even if no files changed.')
	.option('--verbose', 'Whether to run the command with verbose logging.')
	.option(
		'--only <only:string>',
		'Only deploy the given function names separated by comma.',
	)
	.option(
		'--region <region:string>',
		'The default region to deploy the functions to.',
	)
	.option(
		'--concurrency <concurrency:number>',
		'The number of functions to deploy in parallel.',
		{ default: 5 },
	)
	.option(
		'--retryAmount <retryAmount:number>',
		'The amount of times to retry a failed deployment.',
		{ default: 0 },
	)
	.option('--minify <minify:boolean>', 'Will minify the functions.', {
		default: true,
	})
	.option('--sourcemap', 'Whether to generate sourcemaps.', { default: true })
	.option(
		'--functionsDirectory <functionsDirectory:string>',
		'The directory where the functions are located.',
	)
	.option(
		'--projectId <projectId:string>',
		'The Firebase project ID to deploy to.',
	)
	.option(
		'--node-version <nodeVersion:string>',
		'The Node.js version to use for the functions.',
	)
	.option('--debug', 'Enable debug mode (keeps temporary files).')
	.action(async (cliOptions: DeployOptions) => {
		const options = await getOptions(cliOptions);

		if (!options.projectId) {
			logger.error(
				`Project ID not found. Please provide it using --projectId option or in denofire.json.`,
			);
			Deno.exit(1);
		}

		await prepareDependencies(Deno.cwd());

		const functionsPath = join(Deno.cwd(), options.functionsDirectory!);
		let functionFiles = await findFunctions(functionsPath);

		if (options.only) {
			const onlyFunctions = options.only.split(',').map((f) => f.trim());
			functionFiles = functionFiles.filter((file) => {
				const functionName = basename(file).replace(/\.(ts|tsx|js)$/, '');
				return onlyFunctions.includes(functionName);
			});
		}

		if (functionFiles.length === 0) {
			logger.warn('No functions found to deploy.');
			return;
		}

		logger.info(`Found ${functionFiles.length} functions to deploy.`);

		const environment = await getEnvironment(options.flavor);

		const results = (
			await runFunctions(
				functionFiles.map((path) =>
					() => processFunction(path, options, environment, functionsPath)
				),
				options.concurrency,
			)
		).filter((r) => r);

		let failedFunctions = results.filter((r) => r?.status === 'failed') as {
			functionName: string;
			status: string;
		}[];

		failedFunctions = await retryFailedFunctions(
			failedFunctions,
			functionFiles,
			options,
			environment,
			functionsPath,
		);

		if (failedFunctions.length > 0) {
			logger.error(
				`\nDeployment failed for ${failedFunctions.length} functions.`,
			);
			Deno.exit(1);
		}

		logger.info('\nDeployment process complete!');
	});
