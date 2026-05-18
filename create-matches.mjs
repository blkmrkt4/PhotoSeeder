// Create mutual matches between the test user and 4 seed profiles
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

const MY_ID = "f5b6d86a-c1c4-4c05-b7a3-aaf778c7497d"; // blkmrkt.runner@gmail.com

const MATCH_IDS = [
  { id: "e3d8e0b1-a7dc-4056-b50c-bb5fe85ce516", name: "Aviella" },
  { id: "278a3ea4-979d-4080-af53-49937e4bc99b", name: "Emma" },
  { id: "0f3f4277-f9de-4198-8a4a-9a81d15996bc", name: "Praia" },
  { id: "0683cfd6-9efc-471c-9c4f-747f74355bb0", name: "Candace" },
];

async function main() {
  for (const m of MATCH_IDS) {
    console.log(`Creating match with ${m.name}...`);

    // Insert swipes both directions
    const { error: s1 } = await supabase.from("swipes").upsert({
      swiper_id: MY_ID,
      swiped_id: m.id,
      direction: "right",
    }, { onConflict: "swiper_id,swiped_id" });
    if (s1) console.error(`  ⚠️ swipe 1: ${s1.message}`);

    const { error: s2 } = await supabase.from("swipes").upsert({
      swiper_id: m.id,
      swiped_id: MY_ID,
      direction: "right",
    }, { onConflict: "swiper_id,swiped_id" });
    if (s2) console.error(`  ⚠️ swipe 2: ${s2.message}`);

    // Create mutual match — is_mutual is generated from user1_liked AND user2_liked
    const [u1, u2] = [MY_ID, m.id].sort();
    const { error: matchErr } = await supabase.from("matches").upsert({
      user1_id: u1,
      user2_id: u2,
      user1_liked: true,
      user2_liked: true,
      is_active: true,
    }, { onConflict: "user1_id,user2_id" });
    if (matchErr) console.error(`  ⚠️ match: ${matchErr.message}`);
    else console.log(`  ✅ Matched with ${m.name}`);
  }

  console.log("\nDone! 4 mutual matches created.");
}

main().catch(console.error);
