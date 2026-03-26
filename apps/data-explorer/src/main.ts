// --- State ---
let currentData: unknown[] = [];
let currentDataStr = "";
let schema: Record<string, string> = {};
let sampleRow: Record<string, unknown> = {};
const history: { question: string; code: string; result: unknown; chars: { raw: number; result: number } }[] = [];

// --- DOM refs ---
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

const dropZone = $("#drop-zone");
const fileInput = $<HTMLInputElement>("#file-input");
const sampleBtn = $("#sample-data-btn");
const clearBtn = $("#clear-data-btn");
const dataInfo = $("#data-info");
const dataStats = $("#data-stats");
const dataPreviewDetails = $<HTMLDetailsElement>("#data-preview-details");
const dataPreview = $("#data-preview");
const suggestions = $("#suggestions");
const questionInput = $<HTMLInputElement>("#question-input");
const askBtn = $("#ask-btn");
const resultsSection = $("#results-section");
const status = $("#status");
const codeDetails = $<HTMLDetailsElement>("#code-details");
const generatedCode = $("#generated-code");
const resultOutput = $("#result-output");
const resultData = $("#result-data");
const resultStats = $("#result-stats");
const resultError = $("#result-error");
const errorMessage = $("#error-message");
const historySection = $("#history-section");
const historyList = $("#history-list");

// --- Suggestion questions ---
const defaultSuggestions = [
  "Total revenue per region for completed orders",
  "Top 5 customers by total spend",
  "Monthly revenue trends",
  "Orders by status with percentages",
  "Average order amount by product",
];

// --- Data loading ---
function inferSchema(rows: unknown[]): Record<string, string> {
  const row = rows[0] as Record<string, unknown>;
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(row)) {
    if (typeof val === "number") result[key] = "number";
    else if (typeof val === "boolean") result[key] = "boolean";
    else {
      const str = String(val);
      // Check for common patterns
      if (/^\d{4}-\d{2}-\d{2}/.test(str)) result[key] = "date string";
      else {
        // Sample unique values
        const uniques = new Set(rows.slice(0, 100).map((r) => String((r as Record<string, unknown>)[key])));
        if (uniques.size <= 10) result[key] = [...uniques].join(" | ");
        else result[key] = `string (e.g. ${str})`;
      }
    }
  }
  return result;
}

function parseCSV(text: string): unknown[] {
  const lines = text.trim().split("\n");
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
  return lines.slice(1).map((line) => {
    const values = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
    const row: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      const v = values[i] ?? "";
      const num = Number(v);
      row[h] = v !== "" && !isNaN(num) ? num : v;
    });
    return row;
  });
}

function loadData(rows: unknown[]) {
  if (!rows.length || typeof rows[0] !== "object") {
    alert("Could not parse data. Expected an array of objects.");
    return;
  }

  currentData = rows;
  currentDataStr = JSON.stringify(rows);
  schema = inferSchema(rows);
  sampleRow = rows[0] as Record<string, unknown>;

  // Update UI
  dataStats.textContent = `${rows.length} rows, ${Object.keys(schema).length} fields, ${(currentDataStr.length / 1024).toFixed(1)} KB`;
  dataInfo.classList.remove("hidden");
  dataPreview.textContent = JSON.stringify(rows.slice(0, 3), null, 2) + (rows.length > 3 ? "\n..." : "");
  dataPreviewDetails.classList.remove("hidden");
  dropZone.classList.add("hidden");
  sampleBtn.classList.add("hidden");

  // Enable ask
  questionInput.disabled = false;
  askBtn.disabled = false;
  renderSuggestions();
}

function clearData() {
  currentData = [];
  currentDataStr = "";
  schema = {};
  sampleRow = {};
  dataInfo.classList.add("hidden");
  dataPreviewDetails.classList.add("hidden");
  dropZone.classList.remove("hidden");
  sampleBtn.classList.remove("hidden");
  questionInput.disabled = true;
  askBtn.disabled = true;
  questionInput.value = "";
  resultsSection.classList.add("hidden");
  suggestions.innerHTML = "";
}

function generateSampleOrders(): unknown[] {
  return Array.from({ length: 1000 }, (_, i) => ({
    id: `ORD-${String(i + 1).padStart(5, "0")}`,
    customer: `Customer ${(i % 50) + 1}`,
    region: ["North", "South", "East", "West"][i % 4],
    product: ["Widget A", "Widget B", "Gadget X", "Gadget Y", "Service Z"][i % 5],
    amount: Math.round(Math.random() * 10000) / 100,
    status: ["completed", "pending", "cancelled", "refunded"][i % 4],
    date: `2026-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`,
  }));
}

// --- Suggestions ---
function renderSuggestions() {
  suggestions.innerHTML = "";
  for (const q of defaultSuggestions) {
    const chip = document.createElement("button");
    chip.className = "suggestion-chip";
    chip.textContent = q;
    chip.addEventListener("click", () => {
      questionInput.value = q;
      handleAsk();
    });
    suggestions.appendChild(chip);
  }
}

// --- API calls ---
async function generateCode(question: string): Promise<string> {
  const res = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      schema,
      sampleRow,
      totalRows: currentData.length,
      question,
    }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.code;
}

async function executeCode(code: string): Promise<{ ok: boolean; data?: unknown; error?: { message: string } }> {
  const res = await fetch("/api/execute", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, data: currentDataStr }),
  });
  return res.json();
}

// --- Ask flow ---
async function handleAsk() {
  const question = questionInput.value.trim();
  if (!question) return;

  // Show results section, set loading
  resultsSection.classList.remove("hidden");
  resultOutput.classList.add("hidden");
  resultError.classList.add("hidden");
  generatedCode.textContent = "";

  setStatus("loading", "Generating transformation code...");
  askBtn.disabled = true;
  questionInput.disabled = true;

  try {
    // Step 1: Generate code
    const code = await generateCode(question);
    generatedCode.textContent = code;

    // Step 2: Execute in sandbox
    setStatus("loading", "Executing in QuickJS sandbox...");
    const result = await executeCode(code);

    if (result.ok) {
      const resultStr = JSON.stringify(result.data, null, 2);
      resultData.textContent = resultStr;
      const reduction = Math.round((1 - resultStr.length / currentDataStr.length) * 100);
      resultStats.innerHTML = `
        <span class="stat">Input: <span class="stat-value">${(currentDataStr.length / 1024).toFixed(1)} KB</span></span>
        <span class="stat">Output: <span class="stat-value">${resultStr.length} chars</span></span>
        <span class="stat">Reduction: <span class="stat-value">${reduction}%</span></span>
      `;
      resultOutput.classList.remove("hidden");
      resultError.classList.add("hidden");
      setStatus("done", "Done!");

      // Add to history
      history.unshift({ question, code, result: result.data, chars: { raw: currentDataStr.length, result: resultStr.length } });
      renderHistory();
    } else {
      errorMessage.textContent = result.error?.message ?? "Unknown error";
      resultError.classList.remove("hidden");
      resultOutput.classList.add("hidden");
      setStatus("error", "Sandbox execution failed");
    }
  } catch (err) {
    errorMessage.textContent = (err as Error).message;
    resultError.classList.remove("hidden");
    resultOutput.classList.add("hidden");
    setStatus("error", "Failed");
  } finally {
    askBtn.disabled = false;
    questionInput.disabled = false;
    questionInput.focus();
  }
}

function setStatus(type: "loading" | "done" | "error", message: string) {
  status.className = `status ${type}`;
  status.textContent = message;
}

// --- History ---
function renderHistory() {
  if (!history.length) {
    historySection.classList.add("hidden");
    return;
  }
  historySection.classList.remove("hidden");
  historyList.innerHTML = "";
  for (const entry of history) {
    const div = document.createElement("div");
    div.className = "history-entry";
    div.innerHTML = `
      <div class="history-question">${entry.question}</div>
      <div class="history-meta">${entry.chars.raw.toLocaleString()} → ${entry.chars.result.toLocaleString()} chars</div>
    `;
    div.querySelector(".history-question")!.addEventListener("click", () => {
      questionInput.value = entry.question;
      questionInput.focus();
    });
    historyList.appendChild(div);
  }
}

// --- Event listeners ---

// File drop
dropZone.addEventListener("click", () => fileInput.click());
dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("dragover");
});
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  const file = e.dataTransfer?.files[0];
  if (file) readFile(file);
});
fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  if (file) readFile(file);
});

function readFile(file: File) {
  const reader = new FileReader();
  reader.onload = () => {
    const text = reader.result as string;
    try {
      if (file.name.endsWith(".csv")) {
        loadData(parseCSV(text));
      } else {
        const parsed = JSON.parse(text);
        loadData(Array.isArray(parsed) ? parsed : [parsed]);
      }
    } catch {
      alert("Failed to parse file. Ensure it's valid JSON or CSV.");
    }
  };
  reader.readAsText(file);
}

// Sample data
sampleBtn.addEventListener("click", () => loadData(generateSampleOrders()));

// Clear
clearBtn.addEventListener("click", clearData);

// Ask
askBtn.addEventListener("click", handleAsk);
questionInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !askBtn.disabled) handleAsk();
});
