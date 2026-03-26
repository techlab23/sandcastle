import { runLLMCode } from "@nigams/sandcastle";

export async function run() {
  console.log("--- Example 2: LLM-style code (auto-wrapped) ---");

  const llmCode = `
const numbers = [1, 2, 3, 4, 5];
const sum = numbers.reduce((a, b) => a + b, 0);
const avg = sum / numbers.length;
return { sum, avg };
`;

  const result = await runLLMCode(llmCode);
  console.log("Result:", JSON.stringify(result, null, 2));
}
