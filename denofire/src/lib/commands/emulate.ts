import { Command } from '@cliffy/command';
import { logger } from '$lib/utils/logger.ts';
import { getOptions, type DeployOptions } from './deploy/utils/options.ts';
import { findFunctions } from './deploy/utils/find_functions.ts';
import { runFunctions } from '$lib/utils/run-functions.ts';
import { processFunction } from './deploy/utils/process_function.ts';
import { join } from '@std/path';

interface EmulateOptions extends DeployOptions {
	only?: string;
}

export const emulateCommand = new Command()
	.description('Starts the Firebase emulator.')
	.option('--flavor <flavor:string>', 'The flavor to use for emulation.', {
		default: 'development',
	})
	.option('--verbose', 'Whether to run the command with verbose logging.')
	.option(
		'--projectId <projectId:string>',
		'The Firebase project ID to emulate.',
	)
	.option(
		'--only <only:string>',
		'Only start the emulator for the given services (e.g., "functions,firestore").',
	)
	.action(async (cliOptions: EmulateOptions) => {
		const options = await getOptions(cliOptions);

		if (!options.projectId) {
			logger.error(
				`Project ID not found. Please provide it using --projectId option or in denofire.json.`,
			);
			Deno.exit(1);
		}

		const functionsPath = join(Deno.cwd(), options.functionsDirectory!);
		const functionFiles = await findFunctions(functionsPath);

		if (functionFiles.length === 0) {
			logger.warn('No functions found to emulate.');
			return;
		}

		logger.info(`Found ${functionFiles.length} functions to build.`);

		await runFunctions(
			functionFiles.map((path) =>
				() => processFunction(path, { ...options, dryRun: true }, {})
			),
			options.concurrency,
		);

		const firebaseJson = {
			functions: functionFiles.map((file) => ({
				source: `dist/${file.split('/').pop()?.replace('.ts', '')}`,
				codebase: file.split('/').pop()?.replace('.ts', ''),
			})),
		};

		await Deno.writeTextFile(
			join(Deno.cwd(), 'firebase.json'),
			JSON.stringify(firebaseJson, null, 2),
		);

		const commandArgs = [
			'emulators:start',
			'--project',
			options.projectId!,
		];
		if (cliOptions.only) {
			commandArgs.push('--only', cliOptions.only);
		}

		const command = new Deno.Command('firebase', {
			args: commandArgs,
		});
		await command.spawn().status;
	});
