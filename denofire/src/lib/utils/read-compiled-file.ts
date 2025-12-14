// denofire/src/lib/utils/read-compiled-file.ts
import { join } from "@std/path";

export const getEnvironmentNeeded = async (
    outputRoot: string,
    environment: Record<string, string>,
): Promise<Record<string, string> | undefined> => {
    try {
        if (!environment) {
            return;
        }
        const outputPath = join(outputRoot, 'src/index.js');
        const code = await Deno.readTextFile(outputPath);

        return Object.fromEntries(
            Object.entries(environment).filter(([key]) => code.includes(key)),
        );
    } catch (error) {
        console.error('getEnvironmentKeysNeeded', error);
        return;
    }
};
