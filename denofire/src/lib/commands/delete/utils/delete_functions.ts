import { logger } from '$lib/utils/logger.ts';
import { type DeployOptions } from '../../deploy/utils/options.ts';

export async function deleteFunctions(
	options: DeployOptions,
	functionNames: string[],
): Promise<void> {
	try {
		await executeFirebaseFunctionsDelete(options, functionNames);
	} catch (error) {
		logger.error('deleteFunctions', error);
		throw error;
	}
}

async function executeFirebaseFunctionsDelete(
	options: DeployOptions,
	functionNames: string[],
) {
	const command = new Deno.Command('firebase', {
		args: [
			'functions:delete',
			...functionNames,
			'--project',
			options.projectId!,
			'--force',
		],
	});
	const { code, stderr } = await command.output();
	if (code !== 0) {
		logger.error('Failed to delete functions:');
		logger.error(new TextDecoder().decode(stderr));
		Deno.exit(1);
	}
}
