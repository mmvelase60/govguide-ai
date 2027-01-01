import fs from "node:fs";
import path from "node:path";
import { createRelease, recordDecision, releaseStatus, RELEASE_GATES } from "../lib/release-record.js";

const [command, version, gate, decision, reviewer, ...evidence] = process.argv.slice(2);
if (!["init", "record", "status", "check"].includes(command) || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(version || "")) {
  console.error('Usage: npm run release -- init|status|check VERSION');
  console.error('       npm run release -- record VERSION GATE approve|reject "Reviewer" "Evidence reference"');
  console.error("Gates: " + RELEASE_GATES.join(", "));
  process.exitCode = 1;
} else {
  const dir = path.resolve("releases");
  const file = path.join(dir, version + ".json");
  try {
    if (command === "init") {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(createRelease(version), null, 2), { flag: "wx" });
      console.log("Release record created with all decisions pending.");
    } else {
      const release = JSON.parse(fs.readFileSync(file, "utf8"));
      if (command === "record") {
        const updated = recordDecision(release, { gate, decision, reviewer, evidence: evidence.join(" ") });
        const temp = file + ".tmp";
        fs.writeFileSync(temp, JSON.stringify(updated, null, 2));
        fs.renameSync(temp, file);
        console.log("Decision recorded.");
      } else {
        const status = releaseStatus(release);
        console.log(JSON.stringify(status, null, 2));
        if (command === "check" && !status.accepted) process.exitCode = 1;
      }
    }
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
