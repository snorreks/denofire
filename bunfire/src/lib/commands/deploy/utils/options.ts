import { join } from 'node:path';
import { cwdDir, errors, exitCode, readTextFile } from '../../../node-shim.js';
import { logger } from '../../../utils/logger.js';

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

interface BunfireConfig {
  functionsDirectory?: string;
  flavors?: Record<string, string>;
  region?: string;
  nodeVersion?: string;
}

export async function getOptions(cliOptions: DeployOptions): Promise<DeployOptions> {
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

  const options: DeployOptions = {
    ...cliOptions,
    functionsDirectory:
      cliOptions.functionsDirectory || config.functionsDirectory || 'src/controllers',
    region: cliOptions.region || config.region,
    nodeVersion: cliOptions.nodeVersion || config.nodeVersion || '20',
    projectId: cliOptions.projectId || config.flavors?.[cliOptions.flavor],
  };

  logger.setLogSeverity(options);
  logger.debug('Starting deployment...');
  logger.debug('Options:', options);

  return options;
}
