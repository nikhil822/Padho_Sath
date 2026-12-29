// Languages for books and for parents. A new one needs a voice in sarvam/tts.js,
// messages here, a prompt in sarvam/llm.js and app text in client/src/strings.js.
export const BOOK_LANGS = ["hi-IN", "en-IN"];
export const PARENT_LANGS = [...BOOK_LANGS, "od-IN"]; // Odia is for the parent only, so far
export const isBookLang = (value) => BOOK_LANGS.includes(value);
export const isParentLang = (value) => PARENT_LANGS.includes(value);

// Every sentence we say to a parent. Short parts, spoken one after another, so most can be
// made once and reused. The wording works for a boy or a girl.
export const MESSAGES = {
  "hi-IN": {
    praise: (name) => `${name} ने यह वाक्य बहुत अच्छा पढ़ा। शाबाशी दीजिए!`,
    oneWord: (name) => `${name} ने अच्छा पढ़ा! बस एक शब्द मुश्किल था।`,
    twoWords: (name) => `${name} ने अच्छा पढ़ा! बस दो शब्द मुश्किल थे।`,
    word: (word) => `${word}।`,
    meaning: (meaning) => `यानी, ${meaning}।`,
    practiseOne: "इसे साथ में तीन बार बोलिए, फिर यह वाक्य दोबारा पढ़वाइए।",
    practiseTwo: "इन्हें साथ में तीन-तीन बार बोलिए, फिर यह वाक्य दोबारा पढ़वाइए।",
    pageDone: (name) => `${name} ने पूरा पन्ना पढ़ लिया! बहुत बढ़िया!`,
    pagePart: (name) => `${name} ने आज अच्छी कोशिश की!`,
    allWell: "सारे शब्द अच्छे से पढ़े। शाबाशी दीजिए!",
    moreOne: "इस शब्द का थोड़ा और अभ्यास कीजिए।",
    moreTwo: "इन दो शब्दों का थोड़ा और अभ्यास कीजिए।",
    together: "साथ में तीन बार बोलिए।",
    remembered: (name) => `${name} को पन्ने की बातें याद हैं! बहुत बढ़िया!`,
    retellTried: (name) => `${name} ने अपनी बात बताई। अच्छी कोशिश!`,
    askThis: "अब उनसे यह सवाल पूछिए।",
    anythingElse: "पन्ने में और क्या-क्या हुआ था?",
  },
  "en-IN": {
    praise: (name) => `${name} read this sentence very well. Tell them, well done!`,
    oneWord: (name) => `${name} read well! Just one word was hard.`,
    twoWords: (name) => `${name} read well! Just two words were hard.`,
    word: (word) => `${word}.`,
    meaning: (meaning) => `It means, ${meaning}.`,
    practiseOne: "Say it together three times, then ask them to read the sentence again.",
    practiseTwo: "Say each one together three times, then ask them to read the sentence again.",
    pageDone: (name) => `${name} finished the whole page! Wonderful!`,
    pagePart: (name) => `${name} made a good effort today!`,
    allWell: "Every word was read well. Tell them, well done!",
    moreOne: "Practise this word a little more.",
    moreTwo: "Practise these two words a little more.",
    together: "Say it together three times.",
    remembered: (name) => `${name} remembers what was on the page! Wonderful!`,
    retellTried: (name) => `${name} told you about it. Good effort!`,
    askThis: "Now ask them this question.",
    anythingElse: "What else happened on the page?",
  },
  "od-IN": {
    praise: (name) => `${name} ଏହି ବାକ୍ୟଟି ବହୁତ ଭଲ ପଢ଼ିଲା। ସାବାସି ଦିଅନ୍ତୁ!`,
    oneWord: (name) => `${name} ଭଲ ପଢ଼ିଲା! କେବଳ ଗୋଟିଏ ଶବ୍ଦ କଷ୍ଟ ଥିଲା।`,
    twoWords: (name) => `${name} ଭଲ ପଢ଼ିଲା! କେବଳ ଦୁଇଟି ଶବ୍ଦ କଷ୍ଟ ଥିଲା।`,
    word: (word) => `${word}।`,
    meaning: (meaning) => `ମାନେ, ${meaning}।`,
    practiseOne: "ଏହାକୁ ମିଶିକି ତିନି ଥର କୁହନ୍ତୁ, ତାପରେ ଏହି ବାକ୍ୟଟି ଆଉ ଥରେ ପଢ଼ାନ୍ତୁ।",
    practiseTwo: "ଦୁଇଟି ଯାକ ଶବ୍ଦକୁ ମିଶିକି ତିନି ତିନି ଥର କୁହନ୍ତୁ, ତାପରେ ଏହି ବାକ୍ୟଟି ଆଉ ଥରେ ପଢ଼ାନ୍ତୁ।",
    pageDone: (name) => `${name} ପୂରା ପୃଷ୍ଠାଟି ପଢ଼ି ସାରିଲା! ବହୁତ ବଢ଼ିଆ!`,
    pagePart: (name) => `${name} ଆଜି ଭଲ ଚେଷ୍ଟା କଲା!`,
    allWell: "ସବୁ ଶବ୍ଦ ଭଲ ଭାବରେ ପଢ଼ିଲା। ସାବାସି ଦିଅନ୍ତୁ!",
    moreOne: "ଏହି ଶବ୍ଦଟି ଆଉ ଟିକେ ଅଭ୍ୟାସ କରନ୍ତୁ।",
    moreTwo: "ଏହି ଦୁଇଟି ଶବ୍ଦ ଆଉ ଟିକେ ଅଭ୍ୟାସ କରନ୍ତୁ।",
    together: "ମିଶିକି ତିନି ଥର କୁହନ୍ତୁ।",
    remembered: (name) => `${name}ର ପୃଷ୍ଠାର କଥା ମନେ ଅଛି! ବହୁତ ବଢ଼ିଆ!`,
    retellTried: (name) => `${name} ନିଜ କଥା କହିଲା। ଭଲ ଚେଷ୍ଟା!`,
    askThis: "ଏବେ ତାକୁ ଏହି ପ୍ରଶ୍ନଟି ପଚାରନ୍ତୁ।",
    anythingElse: "ପୃଷ୍ଠାରେ ଆଉ କଣ କଣ ହେଲା?",
  },
};
