import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

function loadEnvFile() {
  try {
    const text = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../.env"), "utf8");
    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 1) continue;
      const key = trimmed.slice(0, eq).trim();
      if (!key || process.env[key]) continue;
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      process.env[key] = value;
    }
  } catch {
    // Docker fournit déjà les variables.
  }
}

loadEnvFile();

const appUrl = (process.env.APP_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const secret = process.env.CRON_SECRET?.trim();

async function tick() {
  if (!secret || secret.startsWith("change-me")) {
    console.log("MonitoLove : CRON_SECRET manque. Les rappels et l'évaluation du soir attendent.");
    return;
  }
  try {
    const response = await fetch(`${appUrl}/api/cron`, {
      method: "POST",
      headers: { authorization: `Bearer ${secret}` },
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      console.log(`MonitoLove : vérification ${response.status}`);
      return;
    }
    if (body && body.message && body.message !== "Rien à cette heure.") {
      console.log(`MonitoLove : ${body.message}`);
    }
  } catch {
    console.log("MonitoLove : l'application ne répond pas encore.");
  }
}

console.log("MonitoLove : le planificateur vérifie les rappels et l'évaluation chaque minute.");
void tick();
setInterval(() => {
  void tick();
}, 60 * 1000);
