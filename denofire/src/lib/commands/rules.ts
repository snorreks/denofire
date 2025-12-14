import { Command } from '@cliffy/command';
import { logger } from '$lib/utils/logger.ts';
import { getOptions, type DeployOptions } from './deploy/utils/options.ts';

interface RulesOptions extends DeployOptions {
	only?: string;
}

export const rulesCommand = new Command()
	.description('Deploys Firestore and Storage rules.')
	.option('--flavor <flavor:string>', 'The flavor to use for deployment.', {
		default: 'development',
	})
	.option('--verbose', 'Whether to run the command with verbose logging.')
	.option(
		'--projectId <projectId:string>',
		'The Firebase project ID to deploy to.',
	)
	.option(
		'--only <only:string>',
		'Only deploy the specified components (e.g., "firestore,storage").',
	)
	.action(async (cliOptions: RulesOptions) => {
		const options = await getOptions(cliOptions);

		if (!options.projectId) {
			logger.error(
				`Project ID not found. Please provide it using --projectId option or in denofire.json.`,
			);
			Deno.exit(1);
		}

		const commandArgs = [
			'deploy',
			'--only',
			cliOptions.only || 'firestore,storage',
			'--project',
			options.projectId!,
		];

		const command = new Deno.Command('firebase', {
			args: commandArgs,
		});
		const { code, stderr } = await command.output();
		if (code !== 0) {
			logger.error('Failed to deploy rules:');
			logger.error(new TextDecoder().decode(stderr));
			Deno.exit(1);
		}
		logger.info('Rules deployed successfully.');
	});
