import { Hono } from "hono";
import { runLLMCode } from "@nigams/sandcastle";

const app = new Hono();

app.post("/", async (c) => {
  const { code, data } = await c.req.json();

  const result = await runLLMCode(code, {
    env: { DATA: data },
    executionTimeout: 10,
  });

  return c.json(result);
});

export default app;
