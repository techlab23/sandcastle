import { runCode } from "@nigams/sandcastle";

export async function run() {
  console.log("--- Example 3: Console output ---");

  const result = await runCode(`
    console.log("Hello from the sandbox!");
    console.log("This runs in QuickJS WASM");
    export default "done";
  `);
  console.log("Result:", JSON.stringify(result, null, 2));
}
