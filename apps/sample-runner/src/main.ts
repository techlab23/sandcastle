import { config } from "dotenv";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, "..", ".env") });

import * as p from "@clack/prompts";
import * as examples from "./examples/index.js";

const exampleList: { value: string; label: string; hint?: string; run: () => Promise<void> }[] = [
  { value: "arithmetic",            label: "Simple arithmetic",            hint: "export default 2 + 2",                  run: examples.arithmetic },
  { value: "llmCode",               label: "LLM-style code (auto-wrapped)", hint: "no export default needed",             run: examples.llmCode },
  { value: "console",               label: "Console output",               hint: "captures sandbox console.log",          run: examples.console },
  { value: "envVars",               label: "Environment variables",        hint: "pass data into sandbox via env",         run: examples.envVars },
  { value: "errorHandling",         label: "Error handling",               hint: "broken code returns error, never throws", run: examples.errorHandling },
  { value: "dataTransform",         label: "Data transformation",          hint: "sort, map, reshape",                    run: examples.dataTransform },
  { value: "largeDataset",          label: "Large dataset reduction",      hint: "136KB → 587 bytes",                     run: examples.largeDataset },
  { value: "llmGeneratedTransform", label: "LLM-generated transform",     hint: "Azure OpenAI + sandbox (interactive)",   run: examples.llmGeneratedTransform },
];

async function main() {
  // Support direct CLI invocation: node main.js <example>
  const arg = process.argv[2];
  if (arg === "--list") {
    for (const ex of exampleList) console.log(`  ${ex.value}`);
    return;
  }
  if (arg) {
    const ex = exampleList.find((e) => e.value === arg);
    if (!ex) {
      console.error(`Unknown example: ${arg}. Run with --list to see options.`);
      process.exit(1);
    }
    await ex.run();
    return;
  }

  // Interactive mode
  p.intro("Sandcastle: QuickJS Sandbox Demo");

  while (true) {
    const selected = await p.select({
      message: "Pick an example to run",
      options: [
        ...exampleList.map((ex) => ({
          value: ex.value,
          label: ex.label,
          hint: ex.hint,
        })),
        { value: "__run_all", label: "Run all examples" },
        { value: "__exit", label: "Exit" },
      ],
    });

    if (p.isCancel(selected) || selected === "__exit") {
      p.outro("Bye!");
      return;
    }

    if (selected === "__run_all") {
      for (const ex of exampleList) {
        p.log.step(ex.label);
        await ex.run();
        console.log();
      }
      p.log.success("All examples completed.\n");
      continue;
    }

    const ex = exampleList.find((e) => e.value === selected);
    if (ex) {
      console.log();
      await ex.run();
      console.log();
    }
  }
}

main().catch(console.error);
