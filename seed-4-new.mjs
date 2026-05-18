// Seed 4 new profiles: Emma, Roxy, Danny, Deborah
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

const SUPABASE_URL = "https://ckhukylfoeofvoxvwwin.supabase.co";
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

if (!SUPABASE_SERVICE_KEY) {
  console.error("Set SUPABASE_SERVICE_KEY env var");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const PHOTO_DIR = path.join(import.meta.dirname, "output");
const BUCKET = "user-photos";

const profiles = [
  {
    folder: "Emma",
    firstName: "Emma", lastName: "Laurent",
    gender: "female", birthYear: 1997,
    location: "Lyon, France",
    bio: "Yoga instructor and vintage shop lover. Improving my English through conversations about travel and wellness. Always up for a good chat!",
  },
  {
    folder: "Roxy",
    firstName: "Roxy", lastName: "Vega",
    gender: "female", birthYear: 1999,
    location: "Medellín, Colombia",
    bio: "Graphic designer and street art fan. Want to polish my English for freelance clients abroad. Let's talk design and culture!",
  },
  {
    folder: "Danny",
    firstName: "Danny", lastName: "Rojas",
    gender: "male", birthYear: 1995,
    location: "Santiago, Chile",
    bio: "Music producer and coffee snob. Working on my English so I can collaborate with artists worldwide. Always down for creative conversations.",
  },
  {
    folder: "Deborah",
    firstName: "Deborah", lastName: "Mendoza",
    gender: "female", birthYear: 1998,
    location: "Lima, Peru",
    bio: "Marine biologist and scuba diver. Learning English for research conferences and to connect with fellow ocean lovers around the world.",
  },
];

async function uploadPhotos(userId, folderName) {
  const folderPath = path.join(PHOTO_DIR, folderName);
  const files = fs.readdirSync(folderPath).filter((f) => f.endsWith(".png") || f.endsWith(".jpg")).sort();
  const urls = [];

  for (let i = 0; i < files.length; i++) {
    const filePath = path.join(folderPath, files[i]);
    const fileData = fs.readFileSync(filePath);
    const ext = path.extname(files[i]).slice(1);
    const storagePath = `${userId}/photo_${i}_${Date.now()}.${ext}`;

    const { error } = await supabase.storage.from(BUCKET).upload(storagePath, fileData, {
      contentType: `image/${ext === "jpg" ? "jpeg" : ext}`,
      upsert: true,
    });

    if (error) {
      console.error(`  ❌ Photo upload failed for ${files[i]}: ${error.message}`);
      continue;
    }

    const url = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${storagePath}`;
    urls.push(url);
    console.log(`  📷 Uploaded ${files[i]} (${i + 1}/${files.length})`);
  }

  return urls;
}

async function createProfile(p) {
  const email = `${p.firstName.toLowerCase()}@languagematch.test`;
  console.log(`\n👤 Creating ${p.firstName} ${p.lastName} (${p.location})...`);

  // 1. Create auth user
  let authData;
  const { data: ad, error: authError } = await supabase.auth.admin.createUser({
    email,
    password: `Test1234!${p.firstName}`,
    email_confirm: true,
  });

  if (authError) {
    if (authError.message.includes("already been registered")) {
      console.log(`  ⚠️  Auth user already exists for ${email}, looking up...`);
      const { data: users } = await supabase.auth.admin.listUsers();
      const existing = users.users.find((u) => u.email === email);
      if (!existing) { console.error(`  ❌ Could not find existing user ${email}`); return; }
      authData = { user: existing };
    } else {
      console.error(`  ❌ Auth creation failed: ${authError.message}`);
      return;
    }
  } else {
    authData = ad;
  }

  const userId = authData.user.id;
  console.log(`  ✅ Auth user: ${userId.substring(0, 8)}...`);

  // 2. Upload photos
  const photoURLs = await uploadPhotos(userId, p.folder);
  console.log(`  📷 ${photoURLs.length} photos uploaded`);

  // 3. Upsert profile — ES native, learning EN (to match test user)
  const { error: profileError } = await supabase.from("profiles").upsert({
    id: userId,
    email: email,
    first_name: p.firstName,
    last_name: p.lastName,
    bio: p.bio,
    birth_year: p.birthYear,
    location: p.location,
    show_city_in_profile: true,
    native_language: "ES",
    learning_languages: ["EN"],
    proficiency_levels: { EN: "intermediate" },
    profile_photos: photoURLs,
    gender: p.gender,
    is_premium: false,
    onboarding_completed: true,
    strictly_platonic: false,
    blur_photos_until_match: false,
    gender_preference: "all",
    min_age: 18,
    max_age: 99,
    location_preference: "anywhere",
  });

  if (profileError) {
    console.error(`  ❌ Profile upsert failed: ${profileError.message}`);
    return;
  }

  // 4. Insert user_languages
  const { error: langError } = await supabase.from("user_languages").upsert([
    { user_id: userId, language: "ES", proficiency: "native", is_native: true, is_learning: false },
    { user_id: userId, language: "EN", proficiency: "intermediate", is_native: false, is_learning: true },
  ], { onConflict: "user_id,language" });

  if (langError) console.error(`  ⚠️  Language insert: ${langError.message}`);

  console.log(`  ✅ Profile created: ${p.firstName} ${p.lastName}`);
}

async function main() {
  console.log("🌱 Seeding 4 new profiles...\n");

  for (const p of profiles) {
    await createProfile(p);
  }

  console.log("\n✅ Done! 4 new profiles seeded.");
}

main().catch(console.error);
