// Delete old test profiles directly from profiles + user_languages tables
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://ckhukylfoeofvoxvwwin.supabase.co";
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

if (!SUPABASE_SERVICE_KEY) {
  console.error("Set SUPABASE_SERVICE_KEY env var");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// Keep these email patterns
const KEEP_PATTERNS = [
  "@languagematch.test",
  "@privaterelay.appleid.com",
  "blkmrkt.runner@gmail.com",
  "rh@byzyb.ai",
  "appreview@byzyb.ai",
  "ar_user390@icloud.com",
  "destinyfurture64@gmail.com",
  "shalahasibe8@gmail.com",
];

async function main() {
  // Get all profiles
  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id, email, first_name, last_name");

  if (error) { console.error("Failed to list profiles:", error.message); process.exit(1); }

  const toDelete = profiles.filter((p) => {
    const email = p.email || "";
    return !KEEP_PATTERNS.some((pat) => email.includes(pat));
  });

  const toKeep = profiles.filter((p) => {
    const email = p.email || "";
    return KEEP_PATTERNS.some((pat) => email.includes(pat));
  });

  console.log(`Total profiles: ${profiles.length}`);
  console.log(`Keeping: ${toKeep.length}`);
  console.log(`Deleting: ${toDelete.length}\n`);

  console.log("--- KEEPING ---");
  toKeep.forEach((p) => console.log(`  ✅ ${p.email} (${p.first_name} ${p.last_name})`));

  console.log("\n--- DELETING ---");
  toDelete.forEach((p) => console.log(`  ❌ ${p.email} (${p.first_name} ${p.last_name})`));

  const idsToDelete = toDelete.map((p) => p.id);

  // Delete user_languages first (FK)
  const { error: langErr } = await supabase
    .from("user_languages")
    .delete()
    .in("user_id", idsToDelete);
  if (langErr) console.error("user_languages delete error:", langErr.message);
  else console.log(`\n✅ Deleted user_languages for ${idsToDelete.length} users`);

  // Delete profiles
  const { error: profErr } = await supabase
    .from("profiles")
    .delete()
    .in("id", idsToDelete);
  if (profErr) console.error("profiles delete error:", profErr.message);
  else console.log(`✅ Deleted ${idsToDelete.length} profiles`);

  // Also try to delete auth users (some may already be gone)
  let authDeleted = 0;
  for (const id of idsToDelete) {
    const { error } = await supabase.auth.admin.deleteUser(id);
    if (!error) authDeleted++;
  }
  console.log(`✅ Deleted ${authDeleted} auth users (${idsToDelete.length - authDeleted} already gone)`);

  console.log("\nDone!");
}

main().catch(console.error);
