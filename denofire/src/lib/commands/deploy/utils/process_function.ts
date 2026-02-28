import { join } from '@std/path';
import { findProjectRoot } from '$lib/utils/common.ts';
import { deriveFunctionName } from '$lib/utils/function_naming.ts';
import { ensureDir } from '@std/fs';
import { copy } from '@std/fs/copy';
import { buildFunction } from '$lib/utils/build_utils.ts';
import {
	createFirebaseConfig,
	createPackageJson,
	toDotEnvironmentCode,
} from '$lib/utils/firebase_utils.ts';
import { cacheChecksumLocal, checkForChanges } from '$lib/utils/checksum.ts';
import { getEnvironmentNeeded } from '$lib/utils/read-compiled-file.ts';
import { logger } from '$lib/utils/logger.ts';
import type { DeployOptions } from './options.ts';
import { createTemporaryIndexFunctionFile } from './create_deploy_index.ts';

/**
 * Processes a single function for deployment.
 * @param funcPath The path to the function file.
 * @param options The deployment options.
 * @param environment The environment variables.
 * @returns A promise that resolves to the deployment status of the function.
 */
export async function processFunction(
	funcPath: string,
	options: DeployOptions,
	environment: Record<string, string>,
	controllersPath: string,
) {
	const functionName = deriveFunctionName(funcPath, controllersPath);
	logger.info(`\nProcessing function: ${functionName}`);

	const outputDir = join(Deno.cwd(), 'dist', functionName);
	const temporaryDir = join(Deno.cwd(), 'tmp', functionName);
	await ensureDir(join(outputDir, 'src'));
	await ensureDir(temporaryDir);

	await Deno.writeTextFile(
		join(outputDir, 'firebase.json'),
		createFirebaseConfig(options.nodeVersion!),
	);

	await Deno.writeTextFile(
		join(outputDir, 'src', 'package.json'),
		createPackageJson(options.nodeVersion!),
	);

	const outputFile = join(outputDir, 'src', 'index.js');
	logger.debug(`Building ${funcPath} to ${outputFile}...`);

	try {
		const inputFile = await createTemporaryIndexFunctionFile({
			funcPath,
			functionName,
			temporaryDirectory: temporaryDir,
			controllersPath,
		});
		logger.debug('Temporary input file content:', await Deno.readTextFile(inputFile));

		const projectRoot = await findProjectRoot();
		await buildFunction({
			inputFile,
			outputFile,
			configPath: join(projectRoot, 'deno.json'),
			minify: options.minify,
			sourcemap: options.sourcemap,
		});
		logger.debug(`Successfully built ${functionName}.`);
	} catch (buildError) {
		logger.error(
			`Failed to build ${functionName}: ${(buildError as Error).message}`,
		);
		return { functionName, status: 'failed' };
	} finally {
		if (!options.debug) {
			// Clean up temporary directory
			await Deno.remove(temporaryDir, { recursive: true });
		}
	}

	const envNeeded = await getEnvironmentNeeded(outputDir, environment);
	if (envNeeded) {
		const envCode = toDotEnvironmentCode(envNeeded);
		await Deno.writeTextFile(join(outputDir, '.env'), envCode);
	}

	const deployFunctionData = await checkForChanges({
		functionName,
		outputRoot: outputDir,
		flavor: options.flavor,
		force: options.force,
		outputDirectory: join(Deno.cwd(), 'dist'),
		environment: envNeeded,
	});

	if (!deployFunctionData) {
		return { functionName, status: 'skipped' };
	}

	if (!options.dryRun) {
		logger.debug('Copying shared dependencies...');
		try {
			const dependenciesDir = join(Deno.cwd(), 'tmp', 'dependencies');
			const outputNodeModules = join(outputDir, 'node_modules');
			await Deno.remove(outputNodeModules, { recursive: true }).catch(() => { });
			await copy(
				join(dependenciesDir, 'node_modules'),
				outputNodeModules,
				{ overwrite: true },
			);
			await copy(
				join(dependenciesDir, 'package.json'),
				join(outputDir, 'src', 'package.json'),
				{ overwrite: true },
			);
		} catch (error) {
			logger.error('Failed to copy shared dependencies:', error);
			return { functionName, status: 'failed' };
		}

		logger.debug('Installing dependencies...');
		const npmInstall = new Deno.Command('npm', {
			args: ['install'],
			cwd: join(outputDir, 'src'),
		});
		const { code: npmCode, stderr: npmStderr } = await npmInstall.output();
		if (npmCode !== 0) {
			logger.error('Failed to install dependencies:');
			logger.error(new TextDecoder().decode(npmStderr));
			return { functionName, status: 'failed' };
		}
		logger.debug('Dependencies installed successfully.');
	}

	const deployArgs = [
		'deploy',
		'--only',
		`functions:${functionName}`,
		'--project',
		options.projectId!,
	];
	if (options.force) {
		deployArgs.push('--force');
	}

	logger.debug(`> firebase ${deployArgs.join(' ')}`);

	if (!options.dryRun) {
		try {
			const command = new Deno.Command('firebase', {
				args: deployArgs,
				cwd: outputDir,
			});
			const { code, success } = await command.spawn().status;
			if (success) {
				logger.info(`Successfully deployed ${functionName}.`);
				await cacheChecksumLocal(deployFunctionData);
				return { functionName, status: 'deployed' };
			} else {
				logger.error(`Failed to deploy ${functionName}. Exit code: ${code}`);
				return { functionName, status: 'failed' };
			}
		} catch (deployError) {
			logger.error(`Failed to deploy ${functionName}: ${(deployError as Error).message}`);
			return { functionName, status: 'failed' };
		}
	} else {
		logger.info(`Dry run: skipped deployment of ${functionName}.`);
		return { functionName, status: 'dry-run' };
	}
}
