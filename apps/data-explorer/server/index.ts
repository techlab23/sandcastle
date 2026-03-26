import { Hono } from "hono";
import generate from "./routes/generate.js";
import execute from "./routes/execute.js";

const api = new Hono();

api.route("/api/generate", generate);
api.route("/api/execute", execute);

export default api;
