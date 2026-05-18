// Fix language codes in seed profiles: "English" → "EN", "Spanish" → "ES"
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

const LANG_MAP = {
  English: "EN",
  Spanish: "ES",
  French: "FR",
  German: "DE",
  Portuguese: "PT",
  Italian: "IT",
  Japanese: "JA",
  Korean: "KO",
  Chinese: "ZH",
};

async function main() {
  // Get all seed profiles
  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id, email, first_name, native_language, learning_languages, proficiency_levels")
    .like("email", "%@languagematch.test");

  if (error) { console.error("Failed:", error.message); process.exit(1); }
  console.log(`Found ${profiles.length} seed profiles to fix\n`);

  for (const p of profiles) {
    const nativeCode = LANG_MAP[p.native_language] || p.native_language;
    const learningCodes = (p.learning_languages || []).map((l) => LANG_MAP[l] || l);

    // Fix proficiency_levels keys
    const newProficiency = {};
    for (const [lang, level] of Object.entries(p.proficiency_levels || {})) {
      const code = LANG_MAP[lang] || lang;
      newProficiency[code] = level;
    }

    // Update profile
    const { error: updateErr } = await supabase
      .from("profiles")
      .update({
        native_language: nativeCode,
        learning_languages: learningCodes,
        proficiency_levels: newProficiency,
      })
      .eq("id", p.id);

    if (updateErr) {
      console.error(`❌ ${p.first_name}: ${updateErr.message}`);
      continue;
    }

    // Fix user_languages entries
    const { data: langs } = await supabase
      .from("user_languages")
      .select("id, language")
      .eq("user_id", p.id);

    for (const lang of langs || []) {
      const code = LANG_MAP[lang.language] || lang.language;
      if (code !== lang.language) {
        await supabase
          .from("user_languages")
          .update({ language: code })
          .eq("id", lang.id);
      }
    }

    console.log(`✅ ${p.first_name}: ${p.native_language}→${nativeCode}, [${p.learning_languages}]→[${learningCodes}]`);
  }

  console.log("\nDone!");
}

main().catch(console.error);
