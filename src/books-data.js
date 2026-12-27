// Faith & Time — catalogue of the sacred texts offered in the reader.
// Order = order of the chips. `rel` links a book to the religion code used by the profile.
export const BOOKS = [
  { id: "quran", rel: "islam" },
  { id: "bible", rel: "christian" },
  { id: "tanakh", rel: "judaism" },
  { id: "gita", rel: "hindu" },
  { id: "dhammapada", rel: "buddhism" },
  { id: "ggs", rel: "sikh" },
  { id: "tao", rel: "eastasian" }
];

// order: tr en zh hi es fr ar bn pt ru ur id de ja ko
const LANGS = ["tr", "en", "zh", "hi", "es", "fr", "ar", "bn", "pt", "ru", "ur", "id", "de", "ja", "ko"];
const names = rows => Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, Object.fromEntries(LANGS.map((l, i) => [l, v[i]]))]));

export const BOOK_NAMES = names({
  quran: ["Kur'an-ı Kerim", "Quran", "古兰经", "क़ुरआन", "Corán", "Coran", "القرآن الكريم", "কুরআন", "Alcorão", "Коран", "قرآنِ مجید", "Al-Qur'an", "Koran", "クルアーン", "꾸란"],
  bible: ["İncil (Kitab-ı Mukaddes)", "Bible", "圣经", "बाइबिल", "Biblia", "Bible", "الكتاب المقدس", "বাইবেল", "Bíblia", "Библия", "بائبل", "Alkitab", "Bibel", "聖書", "성경"],
  tanakh: ["Tevrat / Tanah", "Tanakh (Hebrew Bible)", "塔纳赫（希伯来圣经）", "तनाख़ (हिब्रू बाइबिल)", "Tanaj (Biblia hebrea)", "Tanakh (Bible hébraïque)", "التناخ (الكتاب المقدس العبري)", "তানাখ (হিব্রু বাইবেল)", "Tanakh (Bíblia Hebraica)", "Танах (Еврейская Библия)", "تناخ (عبرانی بائبل)", "Tanakh (Alkitab Ibrani)", "Tanach (Hebräische Bibel)", "タナハ（ヘブライ語聖書）", "타나크(히브리 성경)"],
  gita: ["Bhagavad Gita", "Bhagavad Gita", "薄伽梵歌", "श्रीमद्भगवद्गीता", "Bhagavad Gita", "Bhagavad-Gîtâ", "البهاغافاد غيتا", "ভগবদ্গীতা", "Bhagavad Gita", "Бхагавад-гита", "بھگوت گیتا", "Bhagavad Gita", "Bhagavad Gita", "バガヴァッド・ギーター", "바가바드 기타"],
  dhammapada: ["Dhammapada", "Dhammapada", "法句经", "धम्मपद", "Dhammapada", "Dhammapada", "الدهمابادا", "ধম্মপদ", "Dhammapada", "Дхаммапада", "دھمپد", "Dhammapada", "Dhammapada", "ダンマパダ（法句経）", "법구경"],
  ggs: ["Guru Granth Sahib", "Guru Granth Sahib", "古鲁·格兰特·萨希卜", "गुरु ग्रंथ साहिब", "Guru Granth Sahib", "Guru Granth Sahib", "غورو غرانث صاحب", "গুরু গ্রন্থ সাহিব", "Guru Granth Sahib", "Гуру Грантх Сахиб", "گرو گرنتھ صاحب", "Guru Granth Sahib", "Guru Granth Sahib", "グル・グラント・サーヒブ", "구루 그란트 사히브"],
  tao: ["Tao Te Ching", "Tao Te Ching", "道德经", "ताओ ते चिंग", "Tao Te Ching", "Tao Te King", "داو دي جينغ", "তাও তে চিং", "Tao Te Ching", "Дао дэ цзин", "تاؤ تے چنگ", "Tao Te Ching", "Tao Te King", "老子道徳経", "도덕경"]
});

// Quran text: King Fahd Complex (Uthmani, Hafs) — shown as the original next to every translation.
export const QURAN_ORIGINAL = "ara-quranuthmanihaf";
// Editions published by fawazahmed0/quran-api (CDN: jsDelivr, mirrors GitHub). [edition id, label]
export const QURAN_ED = {
  tr: [["tur-diyanetisleri", "Diyanet İşleri"], ["tur-elmalilihamdiya", "Elmalılı Hamdi Yazır"], ["tur-abdulbakigolpin", "Abdülbâki Gölpınarlı"], ["tur-alibulac", "Ali Bulaç"], ["tur-edipyuksel", "Edip Yüksel"]],
  en: [["eng-abdelhaleem", "Abdel Haleem"], ["eng-abdullahyusufal", "Abdullah Yusuf Ali"], ["eng-mohammedmarmadu", "Marmaduke Pickthall"], ["eng-muhammadasad", "Muhammad Asad"], ["eng-ajarberry", "A. J. Arberry"]],
  zh: [["zho-majian", "马坚 Ma Jian"], ["zho-mazhonggang", "马仲刚 Ma Zhong Gang"], ["zho-muhammadmakin", "Muhammad Makin"]],
  hi: [["hin-suhelfarooqkhan", "Suhel Farooq Khan & Saifur Rahman Nadwi"], ["hin-muhammadfarooqk", "Muhammad Farooq Khan & Muhammad Ahmed"], ["hin-maulanaazizulha", "Maulana Azizul Haque Al-Umari"]],
  es: [["spa-juliocortes", "Julio Cortés"], ["spa-islamicfoundati", "Islamic Foundation"], ["spa-raulgonzalezbor", "Raúl González Bórnez"], ["spa-muhammadisagarc", "Muhammad Isa García"]],
  fr: [["fra-muhammadhamidul", "Muhammad Hamidullah"], ["fra-rashidmaash", "Rashid Maash"], ["fra-islamicfoundati", "Islamic Foundation"]],
  ar: [["ara-jalaladdinalmah", "تفسير الجلالين"], ["ara-quransimple", "المصحف (رسم مبسّط)"]],
  bn: [["ben-muhiuddinkhan", "Muhiuddin Khan"], ["ben-zohurulhoque", "Zohurul Hoque"], ["ben-abubakrzakaria", "Abu Bakr Zakaria"]],
  pt: [["por-samirelhayek", "Samir El-Hayek"], ["por-helminasr", "Helmi Nasr"]],
  ru: [["rus-elmirkuliev", "Эльмир Кулиев"], ["rus-ignatyyulianovi", "И. Крачковский"], ["rus-vporokhova", "В. Порохова"], ["rus-abuadel", "Абу Адель"], ["rus-magomednuriosma", "М.-Н. Османов"]],
  ur: [["urd-fatehmuhammadja", "فتح محمد جالندھری"], ["urd-abulaalamaududi", "ابو الاعلیٰ مودودی"], ["urd-muhammadjunagar", "محمد جونا گڑھی"], ["urd-muhammadtaqiusm", "محمد تقی عثمانی"]],
  id: [["ind-indonesianislam", "Kementerian Agama RI"], ["ind-muhammadquraish", "Muhammad Quraish Shihab"], ["ind-jalaladdinalmah", "Tafsir Jalalayn"]],
  de: [["deu-asfbubenheimand", "Bubenheim & Elyas"], ["deu-amirzaidan", "Amir Zaidan"], ["deu-adeltheodorkhou", "Adel Theodor Khoury"], ["deu-aburidamuhammad", "Abu Rida"]],
  ja: [["jpn-ryoichimita", "三田了一 Ryoichi Mita"]],
  ko: [["kor-hamidchoi", "Hamid Choi"]]
};

// Hebrew Bible: [Sefaria reference, English name, Hebrew name, chapters]
export const TANAKH = [
  ["Genesis", "Genesis", "בראשית", 50], ["Exodus", "Exodus", "שמות", 40], ["Leviticus", "Leviticus", "ויקרא", 27], ["Numbers", "Numbers", "במדבר", 36], ["Deuteronomy", "Deuteronomy", "דברים", 34],
  ["Joshua", "Joshua", "יהושע", 24], ["Judges", "Judges", "שופטים", 21], ["I Samuel", "1 Samuel", "שמואל א", 31], ["II Samuel", "2 Samuel", "שמואל ב", 24], ["I Kings", "1 Kings", "מלכים א", 22], ["II Kings", "2 Kings", "מלכים ב", 25],
  ["Isaiah", "Isaiah", "ישעיהו", 66], ["Jeremiah", "Jeremiah", "ירמיהו", 52], ["Ezekiel", "Ezekiel", "יחזקאל", 48], ["Hosea", "Hosea", "הושע", 14], ["Joel", "Joel", "יואל", 4], ["Amos", "Amos", "עמוס", 9],
  ["Obadiah", "Obadiah", "עובדיה", 1], ["Jonah", "Jonah", "יונה", 4], ["Micah", "Micah", "מיכה", 7], ["Nahum", "Nahum", "נחום", 3], ["Habakkuk", "Habakkuk", "חבקוק", 3], ["Zephaniah", "Zephaniah", "צפניה", 3],
  ["Haggai", "Haggai", "חגי", 2], ["Zechariah", "Zechariah", "זכריה", 14], ["Malachi", "Malachi", "מלאכי", 3],
  ["Psalms", "Psalms", "תהילים", 150], ["Proverbs", "Proverbs", "משלי", 31], ["Job", "Job", "איוב", 42], ["Song of Songs", "Song of Songs", "שיר השירים", 8], ["Ruth", "Ruth", "רות", 4],
  ["Lamentations", "Lamentations", "איכה", 5], ["Ecclesiastes", "Ecclesiastes", "קהלת", 12], ["Esther", "Esther", "אסתר", 10], ["Daniel", "Daniel", "דניאל", 12], ["Ezra", "Ezra", "עזרא", 10],
  ["Nehemiah", "Nehemiah", "נחמיה", 13], ["I Chronicles", "1 Chronicles", "דברי הימים א", 29], ["II Chronicles", "2 Chronicles", "דברי הימים ב", 36]
];
// Sefaria serves translations by language name; other languages fall back to English.
export const SEFARIA_LANG = { en: "english", es: "spanish", fr: "french", de: "german", ru: "russian", pt: "portuguese", ar: "arabic" };

// Language tags (ISO 639-1 / 639-3) used to match translation lists such as bible.helloao.org
export const LANG_CODES = {
  tr: ["tr", "tur"], en: ["en", "eng"], zh: ["zh", "zho", "chi", "cmn"], hi: ["hi", "hin"], es: ["es", "spa"], fr: ["fr", "fra", "fre"], ar: ["ar", "ara", "arb"],
  bn: ["bn", "ben"], pt: ["pt", "por"], ru: ["ru", "rus"], ur: ["ur", "urd"], id: ["id", "ind"], de: ["de", "deu", "ger"], ja: ["ja", "jpn"], ko: ["ko", "kor"]
};
export const RTL_LANGS = ["ar", "ur", "he"];
