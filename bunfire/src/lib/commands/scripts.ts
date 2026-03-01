import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Command } from 'commander';
import select from 'prompts';
import { Command as BunCommand, cwdDir, exitCode, readDir, readTextFile } from '../node-shim.js';
import { findProjectRoot } from '../utils/common.js';
import { getScriptEnvironment } from '../utils/env.js';
import { logger } from '../utils/logger.js';

interface ScriptsOptions {
  flavor: string;
  scriptsDirectory?: string;
  verbose?: boolean;
  silent?: boolean;
}

interface BunfireConfig {
  scriptsDirectory?: string;
}

async function getOptions(cliOptions: ScriptsOptions): Promise<ScriptsOptions> {
  const configPath = join(cwdDir(), 'bunfire.json');
  let config: BunfireConfig = {};
  try {
    const configContent = await readTextFile(configPath);
    config = JSON.parse(configContent);
    logger.debug(`Using configuration from ${configPath}`);
  } catch (e) {
    const error = e as Error & { code?: string };
    if (error.code === 'ENOENT') {
      logger.debug('bunfire.json not found, using command-line options.');
    } else {
      logger.error(`Failed to read bunfire.json at ${configPath}: ${error.message}`);
      exitCode(1);
    }
  }

  const options: ScriptsOptions = {
    ...cliOptions,
    scriptsDirectory: cliOptions.scriptsDirectory || config.scriptsDirectory || 'scripts',
  };

  logger.setLogSeverity(cliOptions);
  logger.debug('Starting script command...');
  logger.debug('Options:', options);

  return options;
}

async function findScripts(dir: string): Promise<string[]> {
  const scripts: string[] = [];
  try {
    const entries = await readDir(dir);
    for (const entry of entries) {
      if (entry.isFile() && entry.name.endsWith('.ts')) {
        scripts.push(entry.name.replace('.ts', ''));
      }
    }
  } catch {
    // Directory doesn't exist
  }
  return scripts;
}

async function runScript(scriptName: string, options: ScriptsOptions, projectRoot: string) {
  const scriptsPath = join(cwdDir(), options.scriptsDirectory!);
  const scriptPath = join(scriptsPath, `${scriptName}.ts`);
  const packageJsonPath = join(projectRoot, 'package.json');
  const env = await getScriptEnvironment(options.flavor);

  const args = ['run', scriptPath];

  logger.debug(`Running command: bun ${args.join(' ')}`);

  try {
    const command = new BunCommand('bun', {
      args,
      env,
      stdout: 'inherit',
      stderr: 'inherit',
    });
    const { code, success } = await command.spawn().status;

    if (success) {
      logger.info('\n✅ Script finished successfully!');
    } else {
      logger.error(`\n❌ Error running script. Exit code: ${code}`);
      exitCode(code);
    }
  } catch (error) {
    logger.error(`\n❌ Error running script: ${(error as Error).message}`);
    exitCode(1);
  }
}

export const scriptsCommand = new Command('scripts')
  .description('Run a script from the scripts directory.')
  .option('--flavor <flavor>', 'The flavor to use.', {
    default: 'development',
  })
  .option('--verbose', 'Enable verbose logging.')
  .option('--silent', 'Disable logging.')
  .argument('[scriptName]', 'The name of the script to run.')
  .action(async (scriptName: string | undefined, cliOptions: ScriptsOptions) => {
    const options = await getOptions(cliOptions);
    const scriptsPath = join(cwdDir(), options.scriptsDirectory!);

    let selectedScriptName: string;

    if (scriptName) {
      selectedScriptName = scriptName;
    } else {
      const scriptFiles = await findScripts(scriptsPath);
      if (scriptFiles.length === 0) {
        logger.warn('No scripts found.');
        return;
      }

      const response = await select({
        message: 'Select a script to run',
        choices: scriptFiles.map((s) => ({ title: s, value: s })),
      });
      selectedScriptName = response;
    }

    const projectRoot = await findProjectRoot();
    await runScript(selectedScriptName, options, projectRoot);
  });
