export interface AppLanguage {
  code: string;
  displayName: string;
  nativeName: string;
  bcp47: string;
  greeting: string;
}

export const SUPPORTED_LANGUAGES: AppLanguage[] = [
  { code: 'hi', displayName: 'Hindi', nativeName: 'हिन्दी', bcp47: 'hi-IN', greeting: 'नमस्ते' },
  { code: 'en', displayName: 'English', nativeName: 'English', bcp47: 'en-IN', greeting: 'Hello' },
  { code: 'bn', displayName: 'Bengali', nativeName: 'বাংলা', bcp47: 'bn-IN', greeting: 'নমস্কার' },
  { code: 'ta', displayName: 'Tamil', nativeName: 'தமிழ்', bcp47: 'ta-IN', greeting: 'வணக்கம்' },
  { code: 'te', displayName: 'Telugu', nativeName: 'తెలుగు', bcp47: 'te-IN', greeting: 'నమస్కారం' },
  { code: 'mr', displayName: 'Marathi', nativeName: 'मराठी', bcp47: 'mr-IN', greeting: 'नमस्कार' },
  { code: 'gu', displayName: 'Gujarati', nativeName: 'ગુજરાતી', bcp47: 'gu-IN', greeting: 'નમસ્તે' },
  { code: 'kn', displayName: 'Kannada', nativeName: 'ಕನ್ನಡ', bcp47: 'kn-IN', greeting: 'ನಮಸ್ಕಾರ' },
  { code: 'ml', displayName: 'Malayalam', nativeName: 'മലയാളം', bcp47: 'ml-IN', greeting: 'മലയാളം' },
  { code: 'pa', displayName: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', bcp47: 'pa-IN', greeting: 'ਸਤਿ ਸ਼੍ਰੀ' },
  { code: 'or', displayName: 'Odia', nativeName: 'ଓଡ଼ିଆ', bcp47: 'or-IN', greeting: 'ନମସ୍କାର' },
];

export interface UiStrings {
  appTitle: string;
  selectLanguageTitle: string;
  nextBtn: string;
  chooseAppLanguage: string;
  welcomeBack: string;
  signInToAccess: string;
  mobileOrUserId: string;
  passwordLabel: string;
  forgotPassword: string;
  loginBtn: string;
  newToApp: string;
  createAccountBtn: string;
  limitedConnectivityNote: string;
  createAccountTitle: string;
  createAccountSubtitle: string;
  fullNameLabel: string;
  aadharLabel: string;
  emailLabel: string;
  mobileLabel: string;
  addressLabel: string;
  birthDateLabel: string;
  bloodGroupLabel: string;
  genderLabel: string;
  createPasswordLabel: string;
  confirmPasswordLabel: string;
  roleSelectionTitle: string;
  generalUserRole: string;
  departmentMemberRole: string;
  selectDepartmentLabel: string;
  alreadyHaveAccount: string;
  loginLink: string;
  maleOption: string;
  femaleOption: string;
  otherOption: string;
  tabRadio: string;
  tabDial: string;
  tabSos: string;
  tabTrackMe: string;
  tabChats: string;
  holdPtt: string;
  listening: string;
  sendBtn: string;
  typeMessageHint: string;
  holdSosBtn: string;
  connectedStatus: string;
  disconnectedStatus: string;
  myProfileMenu: string;
  sosHistoryMenu: string;
  notificationsMenu: string;
  topQuestionsMenu: string;
  ttsMenu: string;
  departmentInboxMenu: string;
  linkSettingsMenu: string;
  manageLanguagesMenu: string;
  signOutMenu: string;
}

const DEFAULT_EN: UiStrings = {
  appTitle: 'iTantra',
  selectLanguageTitle: 'Select Language',
  nextBtn: 'Next',
  chooseAppLanguage: 'Select Application Language',
  welcomeBack: 'Welcome Back',
  signInToAccess: 'Sign in to access your offline network',
  mobileOrUserId: 'Mobile Number or User ID',
  passwordLabel: 'Password',
  forgotPassword: 'Forgot Password?',
  loginBtn: 'Login',
  newToApp: 'New to iTantra?',
  createAccountBtn: 'Create Account',
  limitedConnectivityNote: 'Built for limited-connectivity situations',
  createAccountTitle: 'Create Account',
  createAccountSubtitle: 'Register for offline mesh emergency communication',
  fullNameLabel: 'Full Name',
  aadharLabel: 'Aadhar Number',
  emailLabel: 'Email',
  mobileLabel: 'Mobile number',
  addressLabel: 'Address',
  birthDateLabel: 'Birth Date (DD/MM/YYYY)',
  bloodGroupLabel: 'Blood Group',
  genderLabel: 'Gender',
  createPasswordLabel: 'Create Password',
  confirmPasswordLabel: 'Confirm Password',
  roleSelectionTitle: 'I am a',
  generalUserRole: 'General User',
  departmentMemberRole: 'Department Member',
  selectDepartmentLabel: 'Select Department',
  alreadyHaveAccount: 'Already have an account?',
  loginLink: 'Login →',
  maleOption: 'Male',
  femaleOption: 'Female',
  otherOption: 'Other',
  tabRadio: 'Audio',
  tabDial: 'Dial',
  tabSos: 'SOS',
  tabTrackMe: 'Track Me',
  tabChats: 'Chats',
  holdPtt: 'HOLD PTT TO TALK',
  listening: 'Listening...',
  sendBtn: 'Send',
  typeMessageHint: 'Type message text...',
  holdSosBtn: 'SOS (Hold 2s)',
  connectedStatus: 'Connected',
  disconnectedStatus: 'Offline / Local Mode',
  myProfileMenu: 'My Profile',
  sosHistoryMenu: 'SOS History',
  notificationsMenu: 'Notifications',
  topQuestionsMenu: 'Top Questions',
  ttsMenu: 'Text-to-Speech (TTS)',
  departmentInboxMenu: 'Department Inbox',
  linkSettingsMenu: 'Link & Network Settings',
  manageLanguagesMenu: 'Manage Languages',
  signOutMenu: 'Sign Out',
};

const OVERRIDES: Record<string, Partial<UiStrings>> = {
  hi: {
    appTitle: 'आई-तंत्र (iTantra)',
    selectLanguageTitle: 'भाषा चुनें',
    nextBtn: 'आगे बढ़ें',
    chooseAppLanguage: 'ऐप की भाषा चुनें',
    welcomeBack: 'वापसी पर स्वागत है',
    signInToAccess: 'अपने ऑफलाइन नेटवर्क में प्रवेश के लिए साइन इन करें',
    mobileOrUserId: 'मोबाइल नंबर या यूजर आईडी',
    passwordLabel: 'पासवर्ड',
    forgotPassword: 'पासवर्ड भूल गए?',
    loginBtn: 'लॉगिन करें',
    newToApp: 'आई-तंत्र पर नए हैं?',
    createAccountBtn: 'खाता बनाएं',
    limitedConnectivityNote: 'सीमित कनेक्टिविटी स्थिति के लिए निर्मित',
    createAccountTitle: 'खाता बनाएं',
    createAccountSubtitle: 'ऑफलाइन मेश आपातकालीन संचार हेतु पंजीकरण करें',
    fullNameLabel: 'पूरा नाम',
    aadharLabel: 'आधार नंबर',
    emailLabel: 'ईमेल',
    mobileLabel: 'मोबाइल नंबर',
    addressLabel: 'पता',
    birthDateLabel: 'जन्म तिथि (DD/MM/YYYY)',
    bloodGroupLabel: 'रक्त समूह',
    genderLabel: 'लिंग',
    createPasswordLabel: 'पासवर्ड बनाएं',
    confirmPasswordLabel: 'पासवर्ड की पुष्टि करें',
    roleSelectionTitle: 'मेरी भूमिका',
    generalUserRole: 'सामान्य नागरिक',
    departmentMemberRole: 'विभाग सदस्य',
    selectDepartmentLabel: 'विभाग चुनें',
    alreadyHaveAccount: 'क्या पहले से खाता है?',
    loginLink: 'लॉगिन करें →',
    maleOption: 'पुरुष',
    femaleOption: 'महिला',
    otherOption: 'अन्य',
    tabRadio: 'रेडियो',
    tabDial: 'डायल',
    tabSos: 'SOS',
    tabTrackMe: 'ट्रैक मी',
    tabChats: 'चैट',
    holdPtt: 'बोलने के लिए दबाए रखें',
    listening: 'आवाज सुनी जा रही है...',
    sendBtn: 'भेजें',
    typeMessageHint: 'संदेश लिखें...',
    holdSosBtn: 'SOS (2 सेकंड दबाएं)',
    connectedStatus: 'कनेक्टेड',
    disconnectedStatus: 'डिस्कनेक्टेड',
    myProfileMenu: 'मेरी प्रोफाइल',
    sosHistoryMenu: 'SOS इतिहास',
    notificationsMenu: 'सूचनाएं',
    topQuestionsMenu: 'महत्वपूर्ण प्रश्न',
    ttsMenu: 'टेक्स्ट-टू-स्पीच (TTS)',
    departmentInboxMenu: 'विभाग इनबॉक्स',
    linkSettingsMenu: 'लिंक और नेटवर्क सेटिंग्स',
    manageLanguagesMenu: 'भाषाएं प्रबंधित करें',
    signOutMenu: 'साइन आउट',
  },
  mr: {
    appTitle: 'आय-तंत्र (iTantra)',
    selectLanguageTitle: 'भाषा निवडा',
    nextBtn: 'पुढे जा',
    chooseAppLanguage: 'ॲपची भाषा निवडा',
    welcomeBack: 'पुन्हा स्वागत आहे',
    signInToAccess: 'तुमच्या ऑफलाइन नेटवर्कमध्ये प्रवेश करण्यासाठी साइन इन करा',
    mobileOrUserId: 'मोबाईल नंबर किंवा युझर आयडी',
    passwordLabel: 'पासवर्ड',
    forgotPassword: 'पासवर्ड विसरलात?',
    loginBtn: 'लॉगिन करा',
    newToApp: 'आय-तंत्रवर नवीन आहात?',
    createAccountBtn: 'खाते तयार करा',
    limitedConnectivityNote: 'मर्यादित कनेक्टिव्हिटीसाठी तयार केलेले',
    createAccountTitle: 'खाते तयार करा',
    createAccountSubtitle: 'ऑफलाइन मेश आपत्कालीन संपर्कासाठी नोंदणी करा',
    fullNameLabel: 'पूर्ण नाव',
    aadharLabel: 'आधार क्रमांक',
    emailLabel: 'ईमेल',
    mobileLabel: 'मोबाईल नंबर',
    addressLabel: 'पत्ता',
    birthDateLabel: 'जन्मतारीख (DD/MM/YYYY)',
    bloodGroupLabel: 'रक्तगट',
    genderLabel: 'लिंग',
    createPasswordLabel: 'पासवर्ड तयार करा',
    confirmPasswordLabel: 'पासवर्डची पुष्टी करा',
    roleSelectionTitle: 'माझी भूमिका',
    generalUserRole: 'सामान्य नागरिक',
    departmentMemberRole: 'विभाग सदस्य',
    selectDepartmentLabel: 'विभाग निवडा',
    alreadyHaveAccount: 'आधीच खाते आहे का?',
    loginLink: 'लॉगिन करा →',
    maleOption: 'पुरुष',
    femaleOption: 'महिला',
    otherOption: 'इतर',
    tabRadio: 'रेडिओ',
    tabDial: 'डायल',
    tabSos: 'SOS',
    tabTrackMe: 'ट्रॅक मी',
    tabChats: 'चॅट',
    holdPtt: 'बोलण्यासाठी दाबून ठेवा',
    listening: 'ऐकत आहे...',
    sendBtn: 'पाठवा',
    typeMessageHint: 'संदेश टाईप करा...',
    holdSosBtn: 'SOS (२ सेकंद दाबून ठेवा)',
    connectedStatus: 'कनेक्टेड',
    disconnectedStatus: 'डिस्कनेक्टेड',
    myProfileMenu: 'माझे प्रोफाईल',
    sosHistoryMenu: 'SOS इतिहास',
    notificationsMenu: 'सूचना',
    topQuestionsMenu: 'महत्त्वाचे प्रश्न',
    ttsMenu: 'टेक्स्ट-टू-स्पीच (TTS)',
    departmentInboxMenu: 'विभाग इनबॉक्स',
    linkSettingsMenu: 'नेटवर्क व लिंक सेटिंग्स',
    manageLanguagesMenu: 'भाषा व्यवस्थापन',
    signOutMenu: 'साइन आउट',
  },
  bn: {
    appTitle: 'আই-তন্ত্র (iTantra)',
    chooseAppLanguage: 'অ্যাপের ভাষা নির্বাচন করুন',
    tabRadio: 'রেডিও',
    holdPtt: 'কথা বলতে চেপে ধরুন',
    listening: 'শোনা হচ্ছে...',
    sendBtn: 'পাঠান',
    typeMessageHint: 'বার্তা টাইপ করুন...',
    holdSosBtn: 'SOS (২ সেকেন্ড চেপে রাখুন)',
    connectedStatus: 'সংযুক্ত',
    disconnectedStatus: 'সংযোগ বিচ্ছিন্ন',
  },
  ta: {
    appTitle: 'ஐ-தந்திரா (iTantra)',
    chooseAppLanguage: 'செயலி மொழியைத் தேர்வுசெய்க',
    tabRadio: 'ரேடியோ',
    holdPtt: 'பேச அழுத்திப் பிடிக்கவும்',
    listening: 'கேட்கிறது...',
    sendBtn: 'அனுப்பு',
    typeMessageHint: 'செய்தியை தட்டச்சு செய்க...',
    holdSosBtn: 'SOS (2 விநாடி அழுத்துக)',
    connectedStatus: 'இணைக்கப்பட்டது',
    disconnectedStatus: 'இணைப்பில்லை',
  },
  te: {
    appTitle: 'ఐ-తంత్ర (iTantra)',
    chooseAppLanguage: 'యాప్ భాషను ఎంచుకోండి',
    tabRadio: 'రేడియో',
    holdPtt: 'మాట్లాడటానికి పట్టుకోండి',
    listening: 'వింటోంది...',
    sendBtn: 'పంపు',
    typeMessageHint: 'సందేశం టైప్ చేయండి...',
    holdSosBtn: 'SOS (2 సెకన్లు నొక్కండి)',
    connectedStatus: 'కనెక్ట్ అయింది',
    disconnectedStatus: 'కనెక్ట్ కాలేదు',
  },
  gu: {
    appTitle: 'આઈ-તંત્ર (iTantra)',
    chooseAppLanguage: 'એપની ભાષા પસંદ કરો',
    tabRadio: 'રેડિયો',
    holdPtt: 'બોલવા માટે દબાવી રાખો',
    listening: 'સાંભળી રહ્યું છે...',
    sendBtn: 'મોકલો',
    typeMessageHint: 'સંદેશ લખો...',
    holdSosBtn: 'SOS (2 સેકન્ડ દબાવો)',
    connectedStatus: 'જોડાયેલ',
    disconnectedStatus: 'જોડાયેલ નથી',
  },
  kn: {
    appTitle: 'ಐ-ತಂತ್ರ (iTantra)',
    chooseAppLanguage: 'ಅಪ್ಲಿಕೇಶನ್ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    tabRadio: 'ರೇಡಿಯೋ',
    holdPtt: 'ಮಾತನಾಡಲು ಒತ್ತಿ ಹಿಡಿಯಿರಿ',
    listening: 'ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದೆ...',
    sendBtn: 'ಕಳುಹಿಸು',
    typeMessageHint: 'ಸಂದೇಶ ಬರೆಯಿರಿ...',
    holdSosBtn: 'SOS (2 ಸೆಕೆಂಡು ಒತ್ತಿರಿ)',
    connectedStatus: 'ಸಂಪರ್ಕಗೊಂಡಿದೆ',
    disconnectedStatus: 'ಸಂಪರ್ಕ ಕಡಿದಿದೆ',
  },
  ml: {
    appTitle: 'ഐ-തന്ത്ര (iTantra)',
    chooseAppLanguage: 'ആപ്പിന്റെ ഭാഷ തിരഞ്ഞെടുക്കുക',
    tabRadio: 'റേഡിയോ',
    holdPtt: 'സംസാരിക്കാൻ അമർത്തിപ്പിടിക്കുക',
    listening: 'കേൾക്കുന്നു...',
    sendBtn: 'അയക്കുക',
    typeMessageHint: 'സന്ദേശം ടൈപ്പ് ചെയ്യുക...',
    holdSosBtn: 'SOS (2 സെക്കൻഡ് അമർത്തുക)',
    connectedStatus: 'കണക്റ്റഡ്',
    disconnectedStatus: 'കണക്ഷൻ ഇല്ല',
  },
  pa: {
    appTitle: 'ਆਈ-ਤੰਤਰ (iTantra)',
    chooseAppLanguage: 'ਐਪ ਦੀ ਭਾਸ਼ਾ ਚੁਣੋ',
    tabRadio: 'ਰੇਡੀਓ',
    holdPtt: 'ਬੋਲਣ ਲਈ ਦਬਾ ਕੇ ਰੱਖੋ',
    listening: 'ਸੁਣ ਰਿਹਾ ਹੈ...',
    sendBtn: 'ਭੇਜੋ',
    typeMessageHint: 'ਸੁਨੇਹਾ ਲਿਖੋ...',
    holdSosBtn: 'SOS (2 ਸਕਿੰਟ ਦਬਾਓ)',
    connectedStatus: 'ਕਨੈਕਟਡ',
    disconnectedStatus: 'ਕਨੈਕਟ ਨਹੀਂ ਹੈ',
  },
  or: {
    appTitle: 'ଆଇ-ତନ୍ତ୍ର (iTantra)',
    chooseAppLanguage: 'ଆପ ଭାଷା ଚୟନ କରନ୍ତୁ',
    tabRadio: 'ରେଡିଓ',
    holdPtt: 'କହିବା ପାଇଁ ଚାପି ଧରନ୍ତୁ',
    listening: 'ଶୁଣୁଛି...',
    sendBtn: 'ପଠାନ୍ତୁ',
    typeMessageHint: 'ବାର୍ତ୍ତା ଲେଖନ୍ତୁ...',
    holdSosBtn: 'SOS (୨ ସେକେଣ୍ଡ ଚାପନ୍ତୁ)',
    connectedStatus: 'ସଂଯୁକ୍ତ',
    disconnectedStatus: 'ସଂଯୁକ୍ତ ନୁହେଁ',
  },
};

export function getLanguageMeta(code: string): AppLanguage {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) || SUPPORTED_LANGUAGES[1];
}

export function getStrings(langCode: string): UiStrings {
  return {
    ...DEFAULT_EN,
    ...(OVERRIDES[langCode] || {}),
  };
}

export function speakBrowserTts(
  text: string,
  langCode: string,
  callbacks?: { onStart?: () => void; onEnd?: () => void; onError?: () => void }
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const meta = getLanguageMeta(langCode);
    utter.lang = meta.bcp47;
    utter.rate = 1.0;
    utter.onstart = () => callbacks?.onStart?.();
    utter.onend = () => callbacks?.onEnd?.();
    utter.onerror = () => callbacks?.onError?.();
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function stopBrowserTts(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}
