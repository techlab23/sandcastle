import { runLLMCode } from "@nigams/sandcastle";

export async function run() {
  console.log("--- Example 6: Data transformation ---");

  const result = await runLLMCode(`
const data = [
  { name: "Alice", score: 85 },
  { name: "Bob", score: 92 },
  { name: "Charlie", score: 78 },
];

const ranked = data
  .sort((a, b) => b.score - a.score)
  .map((item, i) => ({ ...item, rank: i + 1 }));

return ranked;
`);
  console.log("Result:", JSON.stringify(result, null, 2));
}
