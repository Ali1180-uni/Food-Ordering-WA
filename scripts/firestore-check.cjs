const { loadEnvConfig } = require("@next/env");
const { initializeApp, deleteApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const fs = require("node:fs");
loadEnvConfig(process.cwd());
const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const restaurant = process.env.RESTAURANT_ID || "crave";
const enable = process.argv.includes("--enable");
async function main() {
  if (
    !projectId ||
    !/^[a-z0-9-]{1,64}$/.test(restaurant) ||
    process.env.FIRESTORE_EMULATOR_HOST
  )
    throw Error("config");
  const app = initializeApp({ projectId });
  try {
    await app.options.credential.getAccessToken();
    const db = getFirestore(app);
    const root = db.collection("restaurants").doc(restaurant);
    console.log("Checking", projectId, "(default)", root.path);
    await root.get();
    console.log("Read access verified.");
    if (!enable) return;
    const probe = root.collection("connectionChecks").doc();
    const write = await probe.create({ checkedAt: Date.now() });
    try {
      if (!(await probe.get()).exists) throw Error("probe");
    } finally {
      await probe.delete({ lastUpdateTime: write.writeTime });
    }
    const file = ".env.local";
    const current = fs.readFileSync(file, "utf8");
    const next =
      current.replace(/^FIRESTORE_ENABLED=.*$/gm, "").trimEnd() +
      "\nFIRESTORE_ENABLED=true\n";
    fs.writeFileSync(file, next, { mode: 0o600 });
    console.log(
      "Write, read and cleanup verified. Firestore enabled in .env.local. Restart development or rebuild production.",
    );
  } finally {
    await deleteApp(app);
  }
}
main().catch((e) => {
  console.error(
    "Firestore check failed. No settings changed. Error code:",
    typeof e.code === "number" ? e.code : "configuration or credentials",
  );
  console.error(
    "Check local Application Default Credentials, project ID and Firestore permissions. See FIRESTORE.md.",
  );
  process.exitCode = 1;
});
