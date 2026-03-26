import { runCode } from "@nigams/sandcastle";

export async function run() {
  console.log("--- Example 5: Error handling ---");

  const result = await runCode(`
    throw new Error("Something went wrong!");
    export default "unreachable";
  `);
  console.log("Result:", JSON.stringify(result, null, 2));
}
