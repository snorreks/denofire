/**
 * @file This is the main entry point for the Denofire CLI.
 * @version 0.1.0
 * @license MIT
 */

import { Command } from '@cliffy/command';
import { buildCommand } from './lib/commands/build.ts';
import { deployCommand } from './lib/commands/deploy/index.ts';
import { scriptsCommand } from './lib/commands/scripts.ts';
import { deleteCommand } from './lib/commands/delete.ts';
import { emulateCommand } from './lib/commands/emulate.ts';
import { rulesCommand } from './lib/commands/rules.ts';

const denofire = new Command()
	.name('denofire')
	.version('0.1.0')
	.description('A CLI for building and deploying Deno Firebase functions.')
	.command('build', buildCommand)
	.command('deploy', deployCommand)
	.command('scripts', scriptsCommand)
	.command('delete', deleteCommand)
	.command('emulate', emulateCommand)
	.command('rules', rulesCommand);

if (import.meta.main) {
	await denofire.parse(Deno.args);
}
