import { Hono } from "hono";
import { AzureOpenAI } from "openai";

const app = new Hono();

app.post("/", async (c) => {
  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT ?? "gpt-4o";
  const apiVersion = process.env.AZURE_OPENAI_API_VERSION ?? "2024-12-01-preview";

  if (!apiKey || !endpoint) {
    return c.json(
      { error: "Azure OpenAI not configured. Set AZURE_OPENAI_API_KEY and AZURE_OPENAI_ENDPOINT in .env" },
      500,
    );
  }

  const { schema, sampleRow, totalRows, question } = await c.req.json();

  const client = new AzureOpenAI({ apiKey, endpoint, apiVersion });

  const response = await client.chat.completions.create({
    model: deployment,
    max_tokens: 1024,
    messages: [
      {
        role: "system",
        content:
          "You are a data transformation code generator. You output only JavaScript code, no markdown fences, no explanation.",
      },
      {
        role: "user",
        content: `Given a dataset available as \`env.DATA\` (a JSON string), write JavaScript code to answer the user's question.

**Data schema (field → type):**
${JSON.stringify(schema, null, 2)}

**Sample row:**
${JSON.stringify(sampleRow, null, 2)}

**Total rows:** ${totalRows}

**Rules:**
- The data is in \`env.DATA\` as a JSON string. Parse it with \`JSON.parse(env.DATA)\`.
- Return the result with \`return <value>\`. Do NOT use \`export default\`.
- Return a compact, structured result — not raw rows.
- Only output the JavaScript code, no markdown fences or explanation.

**Question:** ${question}`,
      },
    ],
  });

  const code = response.choices[0]?.message?.content ?? "";
  const cleaned = code
    .replace(/^```(?:javascript|js)?\n/i, "")
    .replace(/\n```$/i, "");

  return c.json({ code: cleaned });
});

export default app;
