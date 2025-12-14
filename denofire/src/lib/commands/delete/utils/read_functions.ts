import { logger } from '$lib/utils/logger.ts';
import { findFunctions } from '../../deploy/utils/find_functions.ts';
import { basename, join } from '@std/path';
import { type DeployOptions } from '../../deploy/utils/options.ts';
import client from 'firebase-tools';

export async function getLocalFunctionNames(
	options: DeployOptions,
): Promise<string[]> {
	try {
		const functionsPath = join(Deno.cwd(), options.functionsDirectory!);
		const localFunctionFiles = await findFunctions(functionsPath);
		const localFunctionNames = localFunctionFiles.map((file) =>
			basename(file).replace(/\.(ts|tsx|js)$/, '')
		);
		logger.debug('localFunctionNames', localFunctionNames);
		return localFunctionNames;
	} catch (error) {
		logger.error('getLocalFunctionNames', error);
		throw error;
	}
}

export async function getOnlineFunctionNames(
	options: DeployOptions,
): Promise<string[]> {
	try {
		const onlineFunctions = await client.functions.list({
			project: options.projectId,
		});
		const onlineFunctionNames = onlineFunctions.map(
			(functionData: { id: string }) => functionData.id,
		);
		logger.debug('onlineFunctionNames', onlineFunctionNames);
		return onlineFunctionNames;
	} catch (error) {
		logger.error('getOnlineFunctionNames', error);
		throw error;
	}
}

export async function getUnusedFunctionNames(
	options: DeployOptions,
): Promise<string[]> {
	try {
		const [localFunctionNames, onlineFunctionNames] = await Promise.all([
			getLocalFunctionNames(options),
			getOnlineFunctionNames(options),
		]);

		const unusedFunctionNames = onlineFunctionNames.filter(
			(onlineFunctionName) =>
				!localFunctionNames.includes(onlineFunctionName),
		);
		return unusedFunctionNames;
	} catch (error) {
		logger.error('getUnusedFunctionNames', error);
		throw error;
	}
}
