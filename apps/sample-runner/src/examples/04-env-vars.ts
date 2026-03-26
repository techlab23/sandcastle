import { runCode } from "@nigams/sandcastle";

export async function run() {
  console.log("--- Example 4: Environment variables ---");

  const result = await runCode(
    'export default env.GREETING + " " + env.TARGET',
    { env: { GREETING: "Hello", TARGET: "World" } },
  );
  console.log("Result:", JSON.stringify(result, null, 2));
}
