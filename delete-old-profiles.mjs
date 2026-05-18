// Delete old test profiles, keeping @languagematch.test and real users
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

const DELETE_PATTERNS = [
  "@example.com",
  "@test.com",
  "@test.langchat.com",
  "test@langchat.com",
];

const KEEP_PATTERNS = [
  "@languagematch.test",
  "@privaterelay.appleid.com",
];

async function main() {
  const { data: users, error } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (error) { console.error("Failed to list users:", error.message); process.exit(1); }

  const toDelete = users.users.filter((u) => {
    const email = u.email || "";
    if (KEEP_PATTERNS.some((p) => email.includes(p))) return false;
    if (DELETE_PATTERNS.some((p) => email.includes(p))) return true;
    return false;
  });

  console.log(`Found ${toDelete.length} old test profiles to delete out of ${users.users.length} total.\n`);

  for (const u of toDelete) {
    console.log(`Deleting ${u.email} (${u.id.substring(0, 8)}...)...`);
    const { error } = await supabase.auth.admin.deleteUser(u.id);
    if (error) {
      console.error(`  ❌ Failed: ${error.message}`);
    } else {
      console.log(`  ✅ Deleted`);
    }
  }

  console.log(`\nDone. Deleted ${toDelete.length} old test profiles.`);
}

main().catch(console.error);
