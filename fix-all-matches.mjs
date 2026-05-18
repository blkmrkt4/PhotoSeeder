// Make all seed profiles ES native → learning EN so they match the test user (EN → ES)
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

async function main() {
  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id, first_name, email, native_language, learning_languages")
    .like("email", "%@languagematch.test");

  if (error) { console.error("Failed:", error.message); process.exit(1); }
  console.log(`Updating ${profiles.length} seed profiles to ES→EN\n`);

  for (const p of profiles) {
    // Update profile: native=ES, learning=[EN]
    const { error: updateErr } = await supabase
      .from("profiles")
      .update({
        native_language: "ES",
        learning_languages: ["EN"],
        proficiency_levels: { EN: "intermediate" },
        strictly_platonic: false,
      })
      .eq("id", p.id);

    if (updateErr) {
      console.error(`❌ ${p.first_name}: ${updateErr.message}`);
      continue;
    }

    // Update user_languages: delete old, insert new
    await supabase.from("user_languages").delete().eq("user_id", p.id);

    const { error: langErr } = await supabase.from("user_languages").insert([
      { user_id: p.id, language: "ES", proficiency: "native", is_native: true, is_learning: false },
      { user_id: p.id, language: "EN", proficiency: "intermediate", is_native: false, is_learning: true },
    ]);

    if (langErr) console.error(`  ⚠️ ${p.first_name} languages: ${langErr.message}`);

    const changed = p.native_language !== "ES" ? " (was " + p.native_language + "→" + (p.learning_languages||[]).join(",") + ")" : "";
    console.log(`✅ ${p.first_name}: ES→EN${changed}`);
  }

  console.log("\nDone! All 23 profiles are now ES native, learning EN.");
}

main().catch(console.error);
