import { Command } from '@cliffy/command';
import { colors } from '@cliffy/ansi/colors';
import { basename, join } from '@std/path';
import { buildFunction } from '$lib/utils/build_utils.ts';

interface BuildOptions {
	outputDirectory: string;
	config?: string;
	functionsDirectory?: string;
}

export const buildCommand = new Command()
	.description('Builds all functions using esbuild.')
	.option(
		'-o, --output-directory <outputDirectory:string>',
		'The output directory.',
		{
			default: 'dist',
		},
	)
	.option(
		'-c, --config <config:string>',
		'Path to the deno.json config file.',
	)
	.option(
		'--functionsDirectory <functionsDirectory:string>',
		'The directory where the functions are located.',
	)
	.action(async (options: BuildOptions) => {
		console.log(colors.bold.green('Starting build with esbuild...'));
		console.log('Options:', options);

		const functionsDirectory = options.functionsDirectory || 'src/controllers';
		const functionsPath = join(Deno.cwd(), functionsDirectory);
		const functionFiles = await findFunctions(functionsPath);

		if (functionFiles.length === 0) {
			console.log(colors.yellow('No functions found to build.'));
			return;
		}

		console.log(
			colors.bold.cyan(`Found ${functionFiles.length} functions to build.`),
		);

		for (const funcPath of functionFiles) {
			const functionName = basename(funcPath).replace(/\.(ts|tsx|js)$/, '');
			const functionOutputDir = join(Deno.cwd(), options.outputDirectory, functionName);
			const outputFile = join(functionOutputDir, 'src', 'index.js');
			const configPath = options.config ? join(Deno.cwd(), options.config) : undefined;

			console.log(`Building function: ${colors.bold.yellow(functionName)}`);
			console.log(`Output file: ${outputFile}`);
			if (configPath) {
				console.log(`Using config file: ${configPath}`);
			}

			try {
				await buildFunction({
					inputFile: funcPath,
					outputFile,
					configPath,
				});
				console.log(colors.green(`Successfully built ${functionName}.`));
			} catch (error) {
				console.error(colors.red(`Failed to build ${functionName}:`));
				console.error(error);
				Deno.exit(1);
			}
		}

		console.log(colors.bold.green('Build complete!'));
	});

async function findFunctions(dir: string): Promise<string[]> {
	const functions: string[] = [];
	for await (const entry of Deno.readDir(dir)) {
		const path = join(dir, entry.name);
		if (entry.isDirectory) {
			functions.push(...(await findFunctions(path)));
		} else if (
			entry.isFile &&
			(entry.name.endsWith('.ts') || entry.name.endsWith('.js'))
		) {
			functions.push(path);
		}
	}
	return functions;
}
