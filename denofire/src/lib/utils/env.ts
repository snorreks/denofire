import { join } from "@std/path";
import { logger } from "./logger.ts";

/**
 * Gets the environment variables for a given flavor, supporting multiline variables.
 * @param flavor The flavor to get the environment for.
 * @returns A promise that resolves to a record of environment variables.
 */
export async function getScriptEnvironment(flavor: string): Promise<Record<string, string>> {
    const envPath = join(Deno.cwd(), `.env.${flavor}`);
    try {
        const envContent = await Deno.readTextFile(envPath);
        const env: Record<string, string> = {};
        let currentKey = "";
        let currentValue = "";

        for (const line of envContent.split("\n")) {
            const match = line.match(/^([A-Za-z0-9_]+)=(.*)$/);
            if (match) {
                if (currentKey) {
                    env[currentKey] = currentValue;
                }
                currentKey = match[1];
                currentValue = match[2];
            } else {
                currentValue += `\n${line}`;
            }
        }
        if (currentKey) {
            env[currentKey] = currentValue;
        }
        return env;
    } catch (e) {
        if (e instanceof Deno.errors.NotFound) {
            logger.warn(`No .env.${flavor} file found, continuing without it.`);
            return {};
        }
        throw e;
    }
}
