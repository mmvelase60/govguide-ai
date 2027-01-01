import "dotenv/config";
import fs from "node:fs";
import { createDocumentStore } from "../lib/document-store.js";

const file = new URL("../data/uploads.json", import.meta.url);
const loadLocal = () => fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
const saveLocal = docs => fs.writeFileSync(file, JSON.stringify(docs, null, 2), "utf8");
export const openStore = () => createDocumentStore({
  connectionString: process.env.DATABASE_URL, loadLocal, saveLocal
});
