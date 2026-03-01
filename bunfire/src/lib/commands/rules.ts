import { Command } from 'commander';
import { Command as BunCommand, exitCode } from '../node-shim.js';
import { logger } from '../utils/logger.js';
import { type DeployOptions, getOptions } from './deploy/utils/options.js';

interface RulesOptions extends DeployOptions {
  only?: string;
}

export const rulesCommand = new Command('rules')
  .description('Deploys Firestore and Storage rules.')
  .option('--flavor <flavor>', 'The flavor to use for deployment.', {
    default: 'development',
  })
  .option('--verbose', 'Whether to run the command with verbose logging.')
  .option('--projectId <projectId>', 'The Firebase project ID to deploy to.')
  .option('--only <only>', 'Only deploy the specified components (e.g., "firestore,storage").')
  .action(async (cliOptions: RulesOptions) => {
    const options = await getOptions(cliOptions);

    if (!options.projectId) {
      logger.error(
        'Project ID not found. Please provide it using --projectId option or in bunfire.json.',
      );
      exitCode(1);
    }

    const commandArgs = [
      'deploy',
      '--only',
      cliOptions.only || 'firestore,storage',
      '--project',
      options.projectId!,
    ];

    const command = new BunCommand('firebase', {
      args: commandArgs,
    });
    const { code, stderr } = await command.output();
    if (code !== 0) {
      logger.error('Failed to deploy rules:');
      logger.error(new TextDecoder().decode(stderr));
      exitCode(1);
    }
    logger.info('Rules deployed successfully.');
  });
