import { runCode } from "@nigams/sandcastle";

export async function run() {
  console.log("--- Example 1: Simple arithmetic ---");
  const result = await runCode("export default 2 + 2");
  console.log("Code: export default 2 + 2");
  console.log("Result:", JSON.stringify(result, null, 2));
}
