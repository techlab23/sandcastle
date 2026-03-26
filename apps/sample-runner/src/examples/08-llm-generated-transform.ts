import { createInterface } from "readline/promises";
import { AzureOpenAI } from "openai";
import { runLLMCode } from "@nigams/sandcastle";

// Simulate a large API response — 1000 order records
function generateOrders() {
  return Array.from({ length: 1000 }, (_, i) => ({
    id: `ORD-${String(i + 1).padStart(5, "0")}`,
    customer: `Customer ${(i % 50) + 1}`,
    region: ["North", "South", "East", "West"][i % 4],
    product: ["Widget A", "Widget B", "Gadget X", "Gadget Y", "Service Z"][
      i % 5
    ],
    amount: Math.round(Math.random() * 10000) / 100,
    status: ["completed", "pending", "cancelled", "refunded"][i % 4],
    date: `2026-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`,
  }));
}

// Ask Azure OpenAI to generate transformation code for the given question
async function generateTransformCode(
  client: AzureOpenAI,
  deployment: string,
  dataSchema: Record<string, string>,
  sampleRow: Record<string, unknown>,
  question: string,
): Promise<string> {
  const response = await client.chat.completions.create({
    model: deployment,
    max_tokens: 1024,
    messages: [
      {
        role: "system",
        content: `You are a data transformation code generator. You output only JavaScript code, no markdown fences, no explanation.`,
      },
      {
        role: "user",
        content: `Given a dataset available as \`env.DATA\` (a JSON string), write JavaScript code to answer the user's question.

**Data schema:**
${JSON.stringify(dataSchema, null, 2)}

**Sample row:**
${JSON.stringify(sampleRow, null, 2)}

**Rules:**
- The data is in \`env.DATA\` as a JSON string. Parse it with \`JSON.parse(env.DATA)\`.
- Return the result with \`return <value>\`. Do NOT use \`export default\`.
- Return a compact, structured result — not raw rows.
- Only output the JavaScript code, no markdown fences or explanation.

**Question:** ${question}`,
      },
    ],
  });

  const text = response.choices[0]?.message?.content;
  if (!text) {
    throw new Error("Empty response from LLM");
  }

  // Strip markdown fences if the model wraps them anyway
  return text.replace(/^```(?:javascript|js)?\n/i, "").replace(/\n```$/i, "");
}

export async function run() {
  console.log("--- Example 8: LLM-generated data transformation (Azure OpenAI) ---\n");

  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT ?? "gpt-4o";
  const apiVersion = process.env.AZURE_OPENAI_API_VERSION ?? "2024-12-01-preview";

  if (!apiKey || !endpoint) {
    console.log("Skipped: set AZURE_OPENAI_API_KEY and AZURE_OPENAI_ENDPOINT to run this example.");
    console.log("Optional: AZURE_OPENAI_DEPLOYMENT (default: gpt-4o), AZURE_OPENAI_API_VERSION\n");
    return;
  }

  const client = new AzureOpenAI({
    apiKey,
    endpoint,
    apiVersion,
  });

  const orders = generateOrders();
  const rawSize = JSON.stringify(orders).length;

  // Describe the schema (not the full data) so the LLM knows what fields exist
  const dataSchema: Record<string, string> = {
    id: "string (e.g. ORD-00001)",
    customer: "string (e.g. Customer 1)",
    region: "North | South | East | West",
    product: "Widget A | Widget B | Gadget X | Gadget Y | Service Z",
    amount: "number (dollars)",
    status: "completed | pending | cancelled | refunded",
    date: "string (YYYY-MM-DD)",
  };

  console.log(`Dataset loaded: ${orders.length} records, ${rawSize} chars\n`);
  console.log(`Sample questions you can ask:`);
  console.log(`  - What is the total revenue per region for completed orders?`);
  console.log(`  - Which are the top 5 customers by total spend?`);
  console.log(`  - Show me monthly revenue trends`);
  console.log(`  - What is the average order amount by product?`);
  console.log(`  - Which region has the most cancelled orders?`);
  console.log(`\nType your question (or "exit" to quit).\n`);

  const rl = createInterface({ input: process.stdin, output: process.stdout });

  try {
    while (true) {
      const question = await rl.question("Q: ");
      const trimmed = question.trim();
      if (!trimmed || trimmed.toLowerCase() === "exit") break;

      console.log(`   Generating transform code...`);

      // Step 1: LLM generates the transformation code
      const code = await generateTransformCode(
        client,
        deployment,
        dataSchema,
        orders[0],
        trimmed,
      );
      console.log(`   Generated code:\n${code.split("\n").map((l) => `   | ${l}`).join("\n")}`);

      // Step 2: Execute in sandbox
      const result = await runLLMCode(code, {
        env: { DATA: JSON.stringify(orders) },
        executionTimeout: 5,
      });

      // Step 3: Compact result
      if (result.ok) {
        const resultStr = JSON.stringify(result.data, null, 2);
        console.log(`   Result (${resultStr.length} chars):`);
        console.log(resultStr.split("\n").map((l) => `   ${l}`).join("\n"));
        console.log(`   Reduction: ${rawSize} → ${resultStr.length} chars (${Math.round((1 - resultStr.length / rawSize) * 100)}%)\n`);
      } else {
        console.log(`   Sandbox error: ${result.error?.message}\n`);
      }
    }
  } finally {
    rl.close();
  }

  console.log("Bye!");
}
