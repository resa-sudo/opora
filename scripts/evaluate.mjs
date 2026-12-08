import { readFile } from "node:fs/promises";
import { evaluate } from "../src/evaluation.ts";
try {
  if (!process.argv[2]) throw new Error("Использование: npm run evaluate -- validation/private/batch.json");
  const cases = JSON.parse(await readFile(process.argv[2], "utf8"));
  process.stdout.write(JSON.stringify(evaluate(cases), null, 2) + "\n");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
