import { Command } from "@cliffy/command";
import { join } from "@std/path";
import { Select } from "@cliffy/prompt/select";
import { logger } from "$lib/utils/logger.ts";
import { findProjectRoot } from "$lib/utils/common.ts";
import { getScriptEnvironment } from "$lib/utils/env.ts";

interface ScriptsOptions {
  flavor: string;
  scriptsDirectory?: string;
  verbose?: boolean;
  silent?: boolean;
}

interface DenofireConfig {
  scriptsDirectory?: string;
}

/**
 * Merges CLI options with denofire.json config.
 * @param cliOptions The options from the command line.
 * @returns The merged options.
 */
async function getOptions(cliOptions: ScriptsOptions): Promise<ScriptsOptions> {
  const configPath = join(Deno.cwd(), "denofire.json");
  let config: DenofireConfig = {};
  try {
    const configContent = await Deno.readTextFile(configPath);
    config = JSON.parse(configContent);
    logger.debug(`Using configuration from ${configPath}`);
  } catch (e) {
    if (e instanceof Deno.errors.NotFound) {
      logger.debug("denofire.json not found, using command-line options.");
    } else {
      logger.error(
        `Failed to read denofire.json at ${configPath}: ${(e as Error).message}`,
      );
      Deno.exit(1);
    }
  }

  const options: ScriptsOptions = {
    ...cliOptions,
    scriptsDirectory: cliOptions.scriptsDirectory || config.scriptsDirectory || "scripts",
  };

  logger.setLogSeverity(cliOptions);
  logger.debug("Starting script command...");
  logger.debug("Options:", options);

  return options;
}

/**
 * Finds all script files in a directory.
 * @param dir The directory to search.
 * @returns A promise that resolves to an array of script file names.
 */
async function findScripts(dir: string): Promise<string[]> {
  const scripts: string[] = [];
  for await (const entry of Deno.readDir(dir)) {
    if (entry.isFile && entry.name.endsWith(".ts")) {
      scripts.push(entry.name.replace(".ts", ""));
    }
  }
  return scripts;
}

/**
 * Runs the selected script.
 * @param scriptName The name of the script to run.
 * @param options The script options.
 * @param projectRoot The project root directory.
 */
async function runScript(
  scriptName: string,
  options: ScriptsOptions,
  projectRoot: string,
) {
  const scriptsPath = join(Deno.cwd(), options.scriptsDirectory!);
  const scriptPath = join(scriptsPath, `${scriptName}.ts`);
  const denoJsonPath = join(projectRoot, "deno.json");
  const env = await getScriptEnvironment(options.flavor);

  const args = [
    "run",
    "-A",
    `--config=${denoJsonPath}`,
    scriptPath,
  ];

  logger.debug(`Running command: deno ${args.join(" ")}`);

  try {
    const command = new Deno.Command("deno", {
      args,
      env,
      stdout: "inherit",
      stderr: "inherit",
    });
    const { code, success } = await command.spawn().status;

    if (success) {
      logger.info("\n✅ Script finished successfully!");
    } else {
      logger.error(`\n❌ Error running script. Exit code: ${code}`);
      Deno.exit(code);
    }
  } catch (error) {
    logger.error(`\n❌ Error running script: ${(error as Error).message}`);
    Deno.exit(1);
  }
}

export const scriptsCommand = new Command()
  .description("Run a script from the scripts directory.")
  .option("--flavor <flavor:string>", "The flavor to use.", {
    default: "development",
  })
  .option("--verbose", "Enable verbose logging.")
  .option("--silent", "Disable logging.")
  .arguments("[scriptName:string]")
  .action(async (cliOptions: ScriptsOptions, scriptName?: string) => {
    const options = await getOptions(cliOptions);
    const scriptsPath = join(Deno.cwd(), options.scriptsDirectory!);

    let selectedScriptName: string;

    if (scriptName) {
      selectedScriptName = scriptName;
    } else {
      const scriptFiles = await findScripts(scriptsPath);
      if (scriptFiles.length === 0) {
        logger.warn("No scripts found.");
        return;
      }

      selectedScriptName = await Select.prompt({
        message: "Select a script to run",
        options: scriptFiles,
      });
    }

    const projectRoot = await findProjectRoot();
    await runScript(selectedScriptName, options, projectRoot);
  });