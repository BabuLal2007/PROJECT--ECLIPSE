import fs from "node:fs";
import path from "node:path";
import { DIALOGUES } from "../src/data/story.js";
import { DIALOGUES_HI } from "../src/core/i18n.js";

const CAST_META = {
  kael:      { name: "Kael Ryder",            gender: "male",   age: "29",           voiceBase: "Microsoft David", emotionRule: "young_adult_recon" },
  lena:      { name: "Dr. Lena Morrow",       gender: "female", age: "adult",        voiceBase: "Microsoft Zira",  emotionRule: "adult_scientist" },
  darius:    { name: "Commander Darius Vale", gender: "male",   age: "senior_adult", voiceBase: "Microsoft Mark",  emotionRule: "senior_commander" },
  voss:      { name: "Dr. Elias Voss",        gender: "male",   age: "mature_adult", voiceBase: "Microsoft Mark",  emotionRule: "mature_director" },
  architect: { name: "The Architect",         gender: "ai",     age: "ageless_ai",   voiceBase: "Microsoft Mark",  emotionRule: "ancient_ai_matrix" }
};

const lines = [];
for (const [dlgKey, arr] of Object.entries(DIALOGUES)) {
  const hiArr = DIALOGUES_HI[dlgKey] || [];
  const chMatch = dlgKey.match(/^ch(\d+)_/);
  const chapter = chMatch ? Number(chMatch[1]) : 0;
  arr.forEach((item, idx) => {
    const id = `${dlgKey}_${idx}`;
    const meta = CAST_META[item.char] || CAST_META.kael;
    lines.push({
      id,
      dialogueKey: dlgKey,
      lineIndex: idx,
      chapter,
      char: item.char,
      characterName: meta.name,
      gender: meta.gender,
      ageSpec: meta.age,
      voiceBase: meta.voiceBase,
      speakerLabel: item.speaker,
      emotion: item.expr || "neutral",
      textEn: item.text,
      textHi: hiArr[idx] || item.text,
      wavPath: `assets/audio/voices/${id}.wav`
    });
  });
}

// Also add dedicated audio/combat/test cues
const extraCues = [
  { id: "sys_test_en", dialogueKey: "sys_test", lineIndex: 0, chapter: 0, char: "kael", speakerLabel: "KAEL RYDER // RECON", emotion: "talk", textEn: "Project Eclipse telemetry and audio systems nominal.", textHi: "प्रोजेक्ट एक्लिप्स टेलीमेट्री और ऑडियो सिस्टम तैयार है।" },
  { id: "kael_hurt_0", dialogueKey: "combat_kael_hurt", lineIndex: 0, chapter: 0, char: "kael", speakerLabel: "KAEL RYDER", emotion: "intense", textEn: "Armor hit—holding position!", textHi: "कवच पर प्रहार—स्थिति संभाल रहा हूं!" },
  { id: "kael_victory_0", dialogueKey: "combat_victory", lineIndex: 0, chapter: 0, char: "kael", speakerLabel: "KAEL RYDER", emotion: "talk", textEn: "Target neutralized. Sector clear.", textHi: "लक्ष्य निष्क्रिय। क्षेत्र सुरक्षित है।" }
];
for (const ex of extraCues) {
  const meta = CAST_META[ex.char];
  lines.push({
    ...ex,
    characterName: meta.name,
    gender: meta.gender,
    ageSpec: meta.age,
    voiceBase: meta.voiceBase,
    wavPath: `assets/audio/voices/${ex.id}.wav`
  });
}

const db = {
  project: "PROJECT: ECLIPSE",
  version: "2.0",
  totalLines: lines.length,
  castProfiles: CAST_META,
  lines
};

fs.writeFileSync(path.resolve("D:/scifi game/CHARACTER_DIALOGUE_DATABASE.json"), JSON.stringify(db, null, 2), "utf8");
console.log(`Generated CHARACTER_DIALOGUE_DATABASE.json with ${lines.length} mapped lines.`);
