// Seed script: creates 23 test profiles in Language Match
// Usage: node seed-profiles.mjs
//
// Requires: SUPABASE_URL, SUPABASE_SERVICE_KEY env vars
// Photos are read from ./output/<FolderName>/*.png

import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

const SUPABASE_URL = "https://ckhukylfoeofvoxvwwin.supabase.co";
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

if (!SUPABASE_SERVICE_KEY) {
  console.error("Set SUPABASE_SERVICE_KEY env var (service_role key from Supabase dashboard)");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const PHOTO_DIR = path.join(import.meta.dirname, "output");
const BUCKET = "user-photos";

const profiles = [
  {
    folder: "Alex - Male - Spain",
    firstName: "Alex", lastName: "Martínez",
    gender: "male", birthYear: 1996,
    location: "Madrid, Spain",
    nativeLang: "Spanish", learningLang: "English", proficiency: "intermediate",
    bio: "Architect by day, guitar player by night. Looking to improve my English for international projects. Love hiking in the Sierra de Guadarrama.",
  },
  {
    folder: "Aviella",
    firstName: "Aviella", lastName: "Cohen",
    gender: "female", birthYear: 1998,
    location: "Tel Aviv, Israel",
    nativeLang: "English", learningLang: "Spanish", proficiency: "beginner",
    bio: "Botanical illustrator and plant nerd. Starting Spanish from scratch — want to travel through South America next year.",
  },
  {
    folder: "Candace",
    firstName: "Candace", lastName: "Brooks",
    gender: "female", birthYear: 1995,
    location: "Atlanta, United States",
    nativeLang: "English", learningLang: "Spanish", proficiency: "intermediate",
    bio: "Librarian and book blogger. Practicing Spanish so I can read García Márquez in the original. Always down for a good conversation.",
  },
  {
    folder: "Carolyn",
    firstName: "Carolyn", lastName: "Tan",
    gender: "female", birthYear: 1997,
    location: "Singapore",
    nativeLang: "English", learningLang: "Spanish", proficiency: "beginner",
    bio: "Urban planner and weekend cyclist. Just started learning Spanish — would love a patient conversation partner!",
  },
  {
    folder: "Chris",
    firstName: "Chris", lastName: "Edwards",
    gender: "male", birthYear: 1994,
    location: "London, United Kingdom",
    nativeLang: "English", learningLang: "Spanish", proficiency: "intermediate",
    bio: "Fitness trainer and reggae enthusiast. Spent a month in Barcelona and fell in love with the language. Let's practice!",
  },
  {
    folder: "Christina",
    firstName: "Christina", lastName: "Osei",
    gender: "female", birthYear: 1997,
    location: "Toronto, Canada",
    nativeLang: "English", learningLang: "Spanish", proficiency: "beginner",
    bio: "Fashion design student. Obsessed with autumn vibes and good coffee. Hoping to study abroad in Madrid next semester.",
  },
  {
    folder: "Derek",
    firstName: "Derek", lastName: "Palmer",
    gender: "male", birthYear: 2002,
    location: "San Diego, United States",
    nativeLang: "English", learningLang: "Spanish", proficiency: "intermediate",
    bio: "College student and surfer. Half my friends speak Spanish so I figured it's time I actually learn it properly.",
  },
  {
    folder: "Dienne",
    firstName: "Dienne", lastName: "Leclerc",
    gender: "female", birthYear: 1998,
    location: "Brussels, Belgium",
    nativeLang: "English", learningLang: "Spanish", proficiency: "beginner",
    bio: "Home chef and food blogger. Learning Spanish to unlock a whole new world of recipes and food culture.",
  },
  {
    folder: "Elena",
    firstName: "Elena", lastName: "Reyes",
    gender: "female", birthYear: 2000,
    location: "Buenos Aires, Argentina",
    nativeLang: "Spanish", learningLang: "English", proficiency: "intermediate",
    bio: "Tennis coach and outdoor enthusiast. Working on my English to get certified internationally. Love meeting people from everywhere.",
  },
  {
    folder: "Harsh",
    firstName: "Harsh", lastName: "Patel",
    gender: "male", birthYear: 1996,
    location: "Bangalore, India",
    nativeLang: "English", learningLang: "Spanish", proficiency: "beginner",
    bio: "Software engineer who loves the beach. Picked up Spanish on a whim — now I'm hooked. Teach me your slang!",
  },
  {
    folder: "Hitomi",
    firstName: "Hitomi", lastName: "Nakamura",
    gender: "female", birthYear: 1997,
    location: "Tokyo, Japan",
    nativeLang: "English", learningLang: "Spanish", proficiency: "beginner",
    bio: "Sommelier in training. Want to learn Spanish so I can visit the vineyards of Rioja and actually talk to the winemakers.",
  },
  {
    folder: "Hooya",
    firstName: "Hooya", lastName: "Kim",
    gender: "male", birthYear: 1995,
    location: "Seoul, South Korea",
    nativeLang: "English", learningLang: "Spanish", proficiency: "beginner",
    bio: "Personal trainer and CrossFit competitor. Trying to learn Spanish before my trip to Mexico. Gym talk welcome.",
  },
  {
    folder: "Janice",
    firstName: "Janice", lastName: "Morrison",
    gender: "female", birthYear: 1997,
    location: "Denver, United States",
    nativeLang: "English", learningLang: "Spanish", proficiency: "intermediate",
    bio: "Ski instructor in winter, trail runner in summer. Learning Spanish to connect with more people on the slopes.",
  },
  {
    folder: "Jesse",
    firstName: "Jesse", lastName: "O'Brien",
    gender: "male", birthYear: 1992,
    location: "Dublin, Ireland",
    nativeLang: "English", learningLang: "Spanish", proficiency: "intermediate",
    bio: "Musician — play guitar in a folk-rock band. We're touring Spain next year and I refuse to just point at menus.",
  },
  {
    folder: "Leyla",
    firstName: "Leyla", lastName: "Demir",
    gender: "female", birthYear: 1999,
    location: "Istanbul, Turkey",
    nativeLang: "English", learningLang: "Spanish", proficiency: "beginner",
    bio: "Grad student and total bookworm. Adding Spanish to my language collection. Let's talk about books and life.",
  },
  {
    folder: "Myo",
    firstName: "Myo", lastName: "Lin",
    gender: "female", birthYear: 1996,
    location: "Taipei, Taiwan",
    nativeLang: "English", learningLang: "Spanish", proficiency: "beginner",
    bio: "Digital nomad and frequent flyer. Currently working from cafés in Lisbon but headed to Colombia soon — need my Spanish ready!",
  },
  {
    folder: "Neelum",
    firstName: "Neelum", lastName: "Sharma",
    gender: "female", birthYear: 1996,
    location: "Mumbai, India",
    nativeLang: "English", learningLang: "Spanish", proficiency: "beginner",
    bio: "Environmental scientist and avid hiker. Want to do fieldwork in Costa Rica so Spanish is a must. Love nature chats.",
  },
  {
    folder: "Paola",
    firstName: "Paola", lastName: "Herrera",
    gender: "female", birthYear: 2001,
    location: "Mexico City, Mexico",
    nativeLang: "Spanish", learningLang: "English", proficiency: "intermediate",
    bio: "Architecture student and weekend explorer. Improving my English for exchange programs. I'll teach you real Mexican Spanish!",
  },
  {
    folder: "Pavel",
    firstName: "Pavel", lastName: "Novák",
    gender: "male", birthYear: 2001,
    location: "Prague, Czech Republic",
    nativeLang: "English", learningLang: "Spanish", proficiency: "beginner",
    bio: "Exchange student and part-time DJ. Starting Spanish because the music and the culture are irresistible.",
  },
  {
    folder: "Praia",
    firstName: "Praia", lastName: "Fernando",
    gender: "female", birthYear: 1993,
    location: "Colombo, Sri Lanka",
    nativeLang: "English", learningLang: "Spanish", proficiency: "beginner",
    bio: "High school teacher and music festival addict. Learning Spanish so I can sing along at concerts instead of just vibing.",
  },
  {
    folder: "Rosalyn",
    firstName: "Rosalyn", lastName: "Campbell",
    gender: "female", birthYear: 2002,
    location: "Edinburgh, United Kingdom",
    nativeLang: "English", learningLang: "Spanish", proficiency: "beginner",
    bio: "Nursing student and swimming enthusiast. Planning a gap year in South America — need to get my Spanish up to speed first.",
  },
  {
    folder: "Talia",
    firstName: "Talia", lastName: "Santos",
    gender: "female", birthYear: 2001,
    location: "Manila, Philippines",
    nativeLang: "English", learningLang: "Spanish", proficiency: "intermediate",
    bio: "Graphic designer and metalhead. The Philippines has Spanish roots so I'm reconnecting with that history. Let's talk music!",
  },
  {
    folder: "Yuze",
    firstName: "Yuze", lastName: "Chen",
    gender: "male", birthYear: 1980,
    location: "Beijing, China",
    nativeLang: "English", learningLang: "Spanish", proficiency: "beginner",
    bio: "University professor and experienced hiker. Starting Spanish later in life because why not? Patient conversations appreciated.",
  },
];

async function uploadPhotos(userId, folderName) {
  const folderPath = path.join(PHOTO_DIR, folderName);
  const files = fs.readdirSync(folderPath).filter((f) => f.endsWith(".png") || f.endsWith(".jpg")).sort();
  const urls = [];

  for (let i = 0; i < files.length; i++) {
    const filePath = path.join(folderPath, files[i]);
    const fileData = fs.readFileSync(filePath);
    const storagePath = `${userId}/photo_${i}_${Date.now()}.png`;

    const { error } = await supabase.storage.from(BUCKET).upload(storagePath, fileData, {
      contentType: "image/png",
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
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email,
    password: `Test1234!${p.firstName}`,
    email_confirm: true,
  });

  if (authError) {
    // If user already exists, look them up
    if (authError.message.includes("already been registered")) {
      console.log(`  ⚠️  Auth user already exists for ${email}, looking up...`);
      const { data: users } = await supabase.auth.admin.listUsers();
      const existing = users.users.find((u) => u.email === email);
      if (!existing) {
        console.error(`  ❌ Could not find existing user ${email}`);
        return;
      }
      authData = { user: existing };
    } else {
      console.error(`  ❌ Auth creation failed: ${authError.message}`);
      return;
    }
  }

  const userId = authData.user.id;
  console.log(`  ✅ Auth user: ${userId.substring(0, 8)}...`);

  // 2. Upload photos
  const photoURLs = await uploadPhotos(userId, p.folder);
  console.log(`  📷 ${photoURLs.length} photos uploaded`);

  // 3. Upsert profile
  const { error: profileError } = await supabase.from("profiles").upsert({
    id: userId,
    email: email,
    first_name: p.firstName,
    last_name: p.lastName,
    bio: p.bio,
    birth_year: p.birthYear,
    location: p.location,
    show_city_in_profile: true,
    native_language: p.nativeLang,
    learning_languages: [p.learningLang],
    proficiency_levels: { [p.learningLang]: p.proficiency },
    profile_photos: photoURLs,
    gender: p.gender,
    is_premium: false,
    onboarding_completed: true,
    strictly_platonic: Math.random() > 0.5,
    blur_photos_until_match: false,
  });

  if (profileError) {
    console.error(`  ❌ Profile upsert failed: ${profileError.message}`);
    return;
  }

  // 4. Insert user_languages entries
  const langs = [
    { user_id: userId, language: p.nativeLang, proficiency: "native", is_native: true, is_learning: false },
    { user_id: userId, language: p.learningLang, proficiency: p.proficiency, is_native: false, is_learning: true },
  ];

  const { error: langError } = await supabase.from("user_languages").upsert(langs, {
    onConflict: "user_id,language",
  });

  if (langError) {
    console.error(`  ⚠️  Language insert: ${langError.message}`);
  }

  console.log(`  ✅ Profile created: ${p.firstName} ${p.lastName}`);
}

async function main() {
  console.log("🌱 Seeding 23 profiles into Language Match...\n");
  console.log(`📁 Photo source: ${PHOTO_DIR}`);
  console.log(`🗄️  Supabase: ${SUPABASE_URL}\n`);

  for (const p of profiles) {
    await createProfile(p);
  }

  console.log("\n✅ Done! 23 profiles seeded.");
}

main().catch(console.error);
