import { Command } from '@cliffy/command';
import { logger } from '$lib/utils/logger.ts';
import { getOptions, type DeployOptions } from './deploy/utils/options.ts';
import {
	getOnlineFunctionNames,
	getUnusedFunctionNames,
} from './delete/utils/read_functions.ts';
import { deleteFunctions } from './delete/utils/delete_functions.ts';

interface DeleteOptions extends DeployOptions {
	all?: boolean;
}

export const deleteCommand = new Command()
	.description('Deletes all unused Firebase functions.')
	.option('--flavor <flavor:string>', 'The flavor to use for deletion.', {
		default: 'development',
	})
	.option('--dry-run', 'Show the deletion commands without executing them.')
	.option('--verbose', 'Whether to run the command with verbose logging.')
	.option(
		'--projectId <projectId:string>',
		'The Firebase project ID to delete from.',
	)
	.option('--all', 'Delete all functions in the project.')
	.action(async (cliOptions: DeleteOptions) => {
		const options = await getOptions(cliOptions);

		if (!options.projectId) {
			logger.error(
				`Project ID not found. Please provide it using --projectId option or in denofire.json.`,
			);
			Deno.exit(1);
		}

		const functionsToDelete = cliOptions.all
			? await getOnlineFunctionNames(options)
			: await getUnusedFunctionNames(options);

		logger.info('Functions to delete:', functionsToDelete);

		if (functionsToDelete.length > 0) {
			if (cliOptions.dryRun) {
				logger.info('Dry run: skipping deletion.');
			} else {
				await deleteFunctions(options, functionsToDelete);
				logger.info('Deletion complete.');
			}
		} else {
			logger.info('No unused functions found.');
		}
	});
