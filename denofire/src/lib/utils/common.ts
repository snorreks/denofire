import { dirname } from "@std/path";

/**
 * Finds the project root by searching upwards from the current directory for a directory containing a 'denofire' directory.
 * @returns The absolute path to the project root.
 * @throws An error if the project root cannot be found.
 */
export async function findProjectRoot(): Promise<string> {
    let current = Deno.cwd();
    while (true) {
        for await (const dirEntry of Deno.readDir(current)) {
            if (dirEntry.isDirectory && dirEntry.name === "denofire") {
                return current;
            }
        }
        const parent = dirname(current);
        if (parent === current) {
            throw new Error("Could not find project root. Make sure you are in a denofire project.");
        }
        current = parent;
    }
}
