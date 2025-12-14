import { join } from '@std/path';
import { ensureDir } from '@std/fs';
import { logger } from '$lib/utils/logger.ts';

async function getDependencyVersions(
	cwd: string,
): Promise<Record<string, string>> {
	const versions: Record<string, string> = {};
	let currentDir = cwd;

	while (currentDir !== '/') {
		const denoJsonPath = join(currentDir, 'deno.json');
		try {
			const content = await Deno.readTextFile(denoJsonPath);
			const json = JSON.parse(content);
			const imports = json.imports || {};
			if (imports['firebase-admin'] && !versions['firebase-admin']) {
				versions['firebase-admin'] = imports['firebase-admin'].split('@')[1];
			}
			if (imports['firebase-functions'] && !versions['firebase-functions']) {
				versions['firebase-functions'] = imports['firebase-functions'].split('@')[1];
			}
			if (versions['firebase-admin'] && versions['firebase-functions']) {
				return versions;
			}
		} catch (error) {
			if (!(error instanceof Deno.errors.NotFound)) {
				throw error;
			}
		}
		currentDir = join(currentDir, '..');
	}
	return versions;
}

export async function prepareDependencies(cwd: string): Promise<void> {
	const dependenciesDir = join(cwd, 'tmp', 'dependencies');
	await ensureDir(dependenciesDir);

	const nodeModulesPath = join(dependenciesDir, 'node_modules');
	try {
		await Deno.stat(nodeModulesPath);
		logger.debug('Shared dependencies already exist, skipping installation.');
		return;
	} catch (error) {
		if (!(error instanceof Deno.errors.NotFound)) {
			throw error;
		}
	}

	const versions = await getDependencyVersions(cwd);
	if (!versions['firebase-admin'] || !versions['firebase-functions']) {
		throw new Error('Could not find firebase-admin or firebase-functions in deno.json files.');
	}

	const packageJsonContent = {
		dependencies: {
			'firebase-admin': versions['firebase-admin'],
			'firebase-functions': versions['firebase-functions'],
		},
	};

	await Deno.writeTextFile(
		join(dependenciesDir, 'package.json'),
		JSON.stringify(packageJsonContent, null, 2),
	);

	logger.info('Installing shared dependencies...');
	const npmInstall = new Deno.Command('npm', {
		args: ['install'],
		cwd: dependenciesDir,
	});
	const { code, stderr } = await npmInstall.output();
	if (code !== 0) {
		logger.error('Failed to install shared dependencies:');
		logger.error(new TextDecoder().decode(stderr));
		Deno.exit(1);
	}
	logger.info('Shared dependencies installed successfully.');
}
