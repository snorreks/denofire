import { Command } from '@cliffy/command';
import { join, relative, basename } from '@std/path';
import { exists } from '@std/fs';
import { logger } from '$lib/utils/logger.ts';
import { getOptions, type DeployOptions } from './deploy/utils/options.ts';
import { findFunctions } from './deploy/utils/find_functions.ts';
import { buildFunction } from '$lib/utils/build_utils.ts';
import { findProjectRoot } from '$lib/utils/common.ts';
import { createTemporaryIndexFunctionFile } from './deploy/utils/create_deploy_index.ts';
import { deriveFunctionName } from '$lib/utils/function_naming.ts';

interface EmulateOptions extends DeployOptions {
	only?: string;
	firestoreRules?: string;
	storageRules?: string;
	watch?: boolean;
}

/**
 * Builds all functions into a combined index.js for the emulator.
 * @param functionFiles The list of function files to build.
 * @param outputDir The output directory for the combined build.
 * @param options The emulate options.
 */
async function buildEmulatorFunctions(
	functionFiles: string[],
	outputDir: string,
	options: EmulateOptions,
	controllersPath: string,
): Promise<void> {
	const projectRoot = await findProjectRoot();
	const tempDir = join(Deno.cwd(), 'tmp', 'emulator');
	await Deno.mkdir(tempDir, { recursive: true });
	await Deno.mkdir(join(outputDir, 'src'), { recursive: true });

	// Generate combined index file that exports all functions
	const imports: string[] = [];
	const exports: string[] = [];

	for (const funcFile of functionFiles) {
		const funcName = deriveFunctionName(funcFile, controllersPath);

		const generatedFile = await createTemporaryIndexFunctionFile({
			funcPath: funcFile,
			functionName: funcName,
			temporaryDirectory: tempDir,
			controllersPath,
		});

		// Only include if a wrapper was generated (meaning it's a valid deployable function)
		if (generatedFile !== funcFile) {
			const relativePath = relative(tempDir, generatedFile).replace(/\\/g, '/');
			const importPath = relativePath.startsWith('.') ? relativePath : `./${relativePath}`;
			exports.push(`export * from '${importPath}';`);
		}
	}

	const combinedIndexContent = `${exports.join('\n')}\n`;
	const tempIndexPath = join(tempDir, 'index.ts');
	await Deno.writeTextFile(tempIndexPath, combinedIndexContent);

	logger.debug('Generated combined index file:', combinedIndexContent);

	// Build the combined index
	await buildFunction({
		inputFile: tempIndexPath,
		outputFile: join(outputDir, 'src', 'index.js'),
		configPath: join(projectRoot, 'deno.json'),
		minify: options.minify,
		sourcemap: options.sourcemap,
	});

	// Create package.json for the emulator with firebase dependencies
	const packageJson = {
		name: 'functions',
		type: 'module',
		main: 'index.js',
		engines: { node: `${options.nodeVersion || '20'}` },
		dependencies: {
			'firebase-functions': '^7.0.0',
			'firebase-admin': '^13.6.0',
		},
	};
	await Deno.writeTextFile(
		join(outputDir, 'src', 'package.json'),
		JSON.stringify(packageJson, null, 2),
	);

	// Install dependencies
	logger.info('Installing dependencies...');
	const npmInstall = new Deno.Command('npm', {
		args: ['install'],
		cwd: join(outputDir, 'src'),
		stdout: 'inherit',
		stderr: 'inherit',
	});
	const { code: npmCode } = await npmInstall.output();
	if (npmCode !== 0) {
		throw new Error('Failed to install dependencies');
	}
	logger.info('Dependencies installed.');

	if (!options.debug) {
		await Deno.remove(tempDir, { recursive: true }).catch(() => { });
	}
}

/**
 * Generates firebase.json for the emulator.
 * @param outputDir The output directory.
 * @param options The emulate options.
 */
async function generateFirebaseJson(
	outputDir: string,
	options: EmulateOptions,
): Promise<void> {
	const firebaseConfig: Record<string, unknown> = {
		functions: [
			{
				source: 'src',
				codebase: 'default',
				runtime: `nodejs${options.nodeVersion || '20'}`,
			},
		],
		emulators: {
			functions: { port: 5001 },
			firestore: { port: 8080 },
			ui: { enabled: true, port: 4000 },
			singleProjectMode: true,
		},
	};

	if (options.firestoreRules && await exists(options.firestoreRules)) {
		firebaseConfig.firestore = {
			rules: options.firestoreRules,
		};
	}

	if (options.storageRules && await exists(options.storageRules)) {
		firebaseConfig.storage = {
			rules: options.storageRules,
		};
	}

	await Deno.writeTextFile(
		join(outputDir, 'firebase.json'),
		JSON.stringify(firebaseConfig, null, 2),
	);
}

/**
 * Watches for file changes and rebuilds.
 * @param functionsPath The path to watch.
 * @param functionFiles The list of function files.
 * @param outputDir The output directory.
 * @param options The emulate options.
 */
async function watchAndRebuild(
	functionsPath: string,
	functionFiles: string[],
	outputDir: string,
	options: EmulateOptions,
	controllersPath: string,
): Promise<void> {
	logger.info('Watching for file changes...');
	const watcher = Deno.watchFs(functionsPath);

	for await (const event of watcher) {
		if (event.kind === 'modify' || event.kind === 'create') {
			const changedFile = event.paths[0];
			if (changedFile.endsWith('.ts') || changedFile.endsWith('.tsx')) {
				logger.info(`File changed: ${basename(changedFile)}, rebuilding...`);
				try {
					await buildEmulatorFunctions(functionFiles, outputDir, options, controllersPath);
					logger.info('Rebuild complete.');
				} catch (error) {
					logger.error(`Rebuild failed: ${(error as Error).message}`);
				}
			}
		}
	}
}

export const emulateCommand = new Command()
	.description('Starts the Firebase emulator with live reload.')
	.option('--flavor <flavor:string>', 'The flavor to use for emulation.', {
		default: 'development',
	})
	.option('--verbose', 'Whether to run the command with verbose logging.')
	.option('--debug', 'Enable debug mode (keeps temporary files).')
	.option(
		'--projectId <projectId:string>',
		'The Firebase project ID to emulate.',
	)
	.option(
		'--only <only:string>',
		'Only start the emulator for the given services (e.g., "functions,firestore").',
		{ default: 'functions,firestore' },
	)
	.option(
		'--firestoreRules <firestoreRules:string>',
		'Path to the Firestore rules file.',
		{ default: 'firestore.rules' },
	)
	.option(
		'--storageRules <storageRules:string>',
		'Path to the Storage rules file.',
		{ default: 'storage.rules' },
	)
	.option('--watch', 'Enable file watching for live reload.', {
		default: true,
	})
	.option('--minify <minify:boolean>', 'Will minify the functions.', {
		default: false,
	})
	.option('--sourcemap', 'Whether to generate sourcemaps.', { default: true })
	.option(
		'--functionsDirectory <functionsDirectory:string>',
		'The directory where the functions are located.',
	)
	.option(
		'--node-version <nodeVersion:string>',
		'The Node.js version to use for the functions.',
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

		const outputDir = join(Deno.cwd(), 'dist', 'emulator');
		await Deno.mkdir(outputDir, { recursive: true });

		// Build all functions into combined index
		logger.info('Building functions for emulator...');
		await buildEmulatorFunctions(functionFiles, outputDir, options, functionsPath);
		logger.info('Build complete.');

		// Generate firebase.json
		await generateFirebaseJson(outputDir, options);

		// Start the emulator
		const commandArgs = [
			'emulators:start',
			'--project',
			options.projectId!,
		];
		if (cliOptions.only) {
			commandArgs.push('--only', cliOptions.only);
		}

		logger.info(`Starting Firebase emulator...`);
		logger.debug(`> firebase ${commandArgs.join(' ')}`);

		const emulatorProcess = new Deno.Command('firebase', {
			args: commandArgs,
			cwd: outputDir,
			stdout: 'inherit',
			stderr: 'inherit',
		}).spawn();

		// Start file watcher if enabled
		if (cliOptions.watch) {
			watchAndRebuild(functionsPath, functionFiles, outputDir, options, functionsPath);
		}

		await emulatorProcess.status;
	});
