import { runLLMCode } from "@nigams/sandcastle";

export async function run() {
  console.log("--- Example 7: Large dataset → LLM-friendly summary ---");

  // Simulate a large API response (e.g., 1000 order records from a CRM/ERP)
  const largeDataset = Array.from({ length: 1000 }, (_, i) => ({
    id: `ORD-${String(i + 1).padStart(5, "0")}`,
    customer: `Customer ${(i % 50) + 1}`,
    region: ["North", "South", "East", "West"][i % 4],
    product: ["Widget A", "Widget B", "Gadget X", "Gadget Y", "Service Z"][i % 5],
    amount: Math.round(Math.random() * 10000) / 100,
    status: ["completed", "pending", "cancelled", "refunded"][i % 4],
    date: `2026-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`,
  }));

  const rawSize = JSON.stringify(largeDataset).length;
  console.log(`Raw dataset size: ${rawSize} chars (${largeDataset.length} records)`);

  // LLM generates this transformation code to answer:
  // "Summarize sales by region and product"
  const llmTransformCode = `
const orders = JSON.parse(env.ORDERS);

// Only look at completed orders
const completed = orders.filter(o => o.status === "completed");

// Group by region → product
const summary = {};
for (const order of completed) {
  if (!summary[order.region]) summary[order.region] = {};
  if (!summary[order.region][order.product]) {
    summary[order.region][order.product] = { count: 0, total: 0 };
  }
  summary[order.region][order.product].count++;
  summary[order.region][order.product].total += order.amount;
}

// Round totals
for (const region of Object.keys(summary)) {
  for (const product of Object.keys(summary[region])) {
    summary[region][product].total = Math.round(summary[region][product].total * 100) / 100;
    summary[region][product].avg = Math.round(
      (summary[region][product].total / summary[region][product].count) * 100
    ) / 100;
  }
}

return {
  totalOrders: orders.length,
  completedOrders: completed.length,
  byRegionAndProduct: summary,
};
`;

  const result = await runLLMCode(llmTransformCode, {
    env: { ORDERS: JSON.stringify(largeDataset) },
  });

  const summaryStr = JSON.stringify(result.data, null, 2);
  console.log(`Transformed result size: ${summaryStr.length} chars`);
  console.log(`Reduction: ${Math.round((1 - summaryStr.length / rawSize) * 100)}%`);
  console.log("Result:", summaryStr);
}
