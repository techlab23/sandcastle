import { quickJS, type RuntimeOptions, type OkResponse, type ErrorResponse } from "@sebastianwessel/quickjs";

export type { RuntimeOptions, OkResponse, ErrorResponse };

export interface SandboxResult {
  ok: boolean;
  data?: unknown;
  error?: { name: string; message: string; stack?: string };
}

export interface RunCodeOptions {
  /** Environment variables available inside the sandbox via `env` */
  env?: Record<string, unknown>;
  /** Allow fetch() inside the sandbox */
  allowFetch?: boolean;
  /** Allow filesystem operations inside the sandbox */
  allowFs?: boolean;
  /** Execution timeout in seconds */
  executionTimeout?: number;
}

let createRuntimeFn: Awaited<ReturnType<typeof quickJS>>["createRuntime"] | null = null;

async function getCreateRuntime() {
  if (!createRuntimeFn) {
    const { createRuntime } = await quickJS();
    createRuntimeFn = createRuntime;
  }
  return createRuntimeFn;
}

/**
 * Execute arbitrary code in a QuickJS WebAssembly sandbox.
 *
 * The code must use `export default <value>` to return a result.
 */
export async function runCode(
  code: string,
  options: RunCodeOptions = {},
): Promise<SandboxResult> {
  const { env = {}, allowFetch = false, allowFs = false, executionTimeout } = options;

  const runtimeOptions: RuntimeOptions = {
    allowFetch,
    allowFs,
    env,
    ...(executionTimeout ? { executionTimeout } : {}),
  };

  const createRuntime = await getCreateRuntime();
  // evalCode disposes the runtime internally after execution
  const { evalCode } = await createRuntime(runtimeOptions);

  const result = await evalCode(code);

  if (result.ok) {
    return { ok: true, data: (result as OkResponse).data };
  }

  return {
    ok: false,
    error: (result as ErrorResponse).error,
  };
}

/**
 * Execute LLM-generated code safely.
 * Wraps the code so bare expressions are returned via `export default`.
 */
export async function runLLMCode(
  code: string,
  options: RunCodeOptions = {},
): Promise<SandboxResult> {
  // If code already has `export default`, run as-is
  if (code.includes("export default")) {
    return runCode(code, options);
  }

  // Wrap the code: capture the last expression as the default export
  const wrapped = `
    const __result = await (async () => {
      ${code}
    })();
    export default __result;
  `;
  return runCode(wrapped, options);
}
