import "dotenv/config";
import { startDocumentWorker, closeDocumentServices } from "../server.js";

const stop = startDocumentWorker();
let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, async () => {
  if (stopping) return;
  stopping = true;
  await stop();
  await closeDocumentServices();
});
console.log("Document worker started.");
