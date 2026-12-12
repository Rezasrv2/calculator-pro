import { LanguageCode, NumeralFormat } from '../types/calculator';

export interface LanguageMeta {
  code: LanguageCode;
  name: string;
  nativeName: string;
  dir: 'rtl' | 'ltr';
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'fa', name: 'Persian', nativeName: 'فارسی', dir: 'rtl' },
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', dir: 'ltr' },
  { code: 'fr', name: 'French', nativeName: 'Français', dir: 'ltr' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', dir: 'ltr' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', dir: 'ltr' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', dir: 'ltr' },
  { code: 'zh', name: 'Chinese', nativeName: '中文', dir: 'ltr' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', dir: 'ltr' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', dir: 'ltr' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', dir: 'ltr' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', dir: 'ltr' },
];

export type TranslationKeys = {
  appName: string;
  appTagline: string;
  navCalculator: string;
  navGraphing: string;
  navSolver: string;
  navTools: string;
  navAi: string;
  navHistory: string;
  navSettings: string;
  modeStandard: string;
  modeScientific: string;
  copyResult: string;
  copied: string;
  exactForm: string;
  approxForm: string;
  memoryCleared: string;
  memoryStored: string;
  clear: string;
  backspace: string;
  evaluate: string;
  solve: string;
  solutions: string;
  steps: string;
  verification: string;
  verifiedTrue: string;
  equationSolver: string;
  expressionLab: string;
  tabBasic: string;
  tabCalculus: string;
  tabAlgebra: string;
  tabMatrix: string;
  graph2D: string;
  graph3D: string;
  drawGraph: string;
  zoomIn: string;
  zoomOut: string;
  resetView: string;
  exportPng: string;
  addFunction: string;
  roots: string;
  extrema: string;
  inflections: string;
  intersections: string;
  symmetry: string;
  domain: string;
  range: string;
  moreTools: string;
  toolUnit: string;
  toolCurrency: string;
  toolDate: string;
  toolFinance: string;
  toolPrimes: string;
  toolMatrix: string;
  toolStats: string;
  toolComplex: string;
  toolBase: string;
  toolBmi: string;
  toolGeometry: string;
  toolTime: string;
  toolPhysics: string;
  backToTools: string;
  aiTitle: string;
  aiSubtitle: string;
  aiPlaceholder: string;
  aiSend: string;
  aiUploadImage: string;
  aiConvertToFormula: string;
  aiVerifyNote: string;
  historyTitle: string;
  savedFormulasTitle: string;
  searchHistory: string;
  allCategories: string;
  favoritesOnly: string;
  clearHistory: string;
  exportHistory: string;
  noHistory: string;
  saveFormula: string;
  formulaName: string;
  settingsTitle: string;
  settingLanguage: string;
  settingTheme: string;
  themeDark: string;
  themeLight: string;
  settingAccent: string;
  settingNumeral: string;
  settingPrecision: string;
  settingButtonSize: string;
  settingFont: string;
  settingSound: string;
  settingHaptic: string;
  settingBackdrop: string;
  settingPrivacy: string;
  clearAllLocalData: string;
  dataCleared: string;
  helpGuideTitle: string;
  fullscreen: string;
  exitFullscreen: string;
  offlineReady: string;
  errorInvalidInput: string;
  errorDivByZero: string;
};

const EN: TranslationKeys = {
  appName: 'Advanced Calculator Pro',
  appTagline: 'The entire world of calculation, in one app.',
  navCalculator: 'Calculator',
  navGraphing: 'Graphing',
  navSolver: 'Math & Solver',
  navTools: 'Tools',
  navAi: 'Math AI',
  navHistory: 'History',
  navSettings: 'Settings',
  modeStandard: 'Standard',
  modeScientific: 'Scientific',
  copyResult: 'Copy',
  copied: 'Copied',
  exactForm: 'Exact',
  approxForm: 'Approx',
  memoryCleared: 'Memory cleared',
  memoryStored: 'Memory updated',
  clear: 'Clear',
  backspace: 'Backspace',
  evaluate: 'Evaluate',
  solve: 'Solve',
  solutions: 'Solutions',
  steps: 'Step-by-Step Solution',
  verification: 'Verification',
  verifiedTrue: 'Verified by math engine',
  equationSolver: 'Equation Solver',
  expressionLab: 'Expression & Calculus',
  tabBasic: 'Basic',
  tabCalculus: 'Calculus',
  tabAlgebra: 'Algebra',
  tabMatrix: 'Matrix',
  graph2D: '2D Plot',
  graph3D: '3D Surface',
  drawGraph: 'Draw',
  zoomIn: 'Zoom In',
  zoomOut: 'Zoom Out',
  resetView: 'Reset View',
  exportPng: 'Export PNG',
  addFunction: 'Add Function',
  roots: 'Roots',
  extrema: 'Extrema',
  inflections: 'Inflections',
  intersections: 'Intersections',
  symmetry: 'Symmetry',
  domain: 'Domain',
  range: 'Range',
  moreTools: 'Specialized Tools',
  toolUnit: 'Unit Converter',
  toolCurrency: 'Currency',
  toolDate: 'Date Calc',
  toolFinance: 'Percentage & Finance',
  toolPrimes: 'Prime Numbers',
  toolMatrix: 'Matrix & Linear Alg',
  toolStats: 'Statistics & Prob',
  toolComplex: 'Complex Numbers',
  toolBase: 'Base Converter',
  toolBmi: 'BMI & Health',
  toolGeometry: 'Geometry & Trig',
  toolTime: 'Time Calc',
  toolPhysics: 'Physics & Engineering',
  backToTools: 'Back to Tools',
  aiTitle: 'Math AI Tutor & OCR',
  aiSubtitle: 'Step-by-step explanations, word-to-formula translation, and image formula recognition',
  aiPlaceholder: 'Ask a math or physics question, paste a word problem, or describe a formula...',
  aiSend: 'Ask Math AI',
  aiUploadImage: 'Scan Formula Image',
  aiConvertToFormula: 'Open in Solver',
  aiVerifyNote: 'Numerical values are cross-checked with the deterministic math engine.',
  historyTitle: 'Calculation History',
  savedFormulasTitle: 'Saved Formulas',
  searchHistory: 'Search expressions or results...',
  allCategories: 'All',
  favoritesOnly: 'Favorites',
  clearHistory: 'Clear History',
  exportHistory: 'Export JSON',
  noHistory: 'No calculations recorded yet.',
  saveFormula: 'Save Formula',
  formulaName: 'Formula Title',
  settingsTitle: 'Preferences & Settings',
  settingLanguage: 'Language',
  settingTheme: 'Appearance Theme',
  themeDark: 'Dark Obsidian',
  themeLight: 'Daylight Clean',
  settingAccent: 'Accent Color',
  settingNumeral: 'Digit Format',
  settingPrecision: 'Decimal Precision',
  settingButtonSize: 'Keypad Size',
  settingFont: 'Typography',
  settingSound: 'Key Click Sound',
  settingHaptic: 'Vibration Feedback',
  settingBackdrop: 'Display Landscape Art',
  settingPrivacy: 'Privacy & Local Storage',
  clearAllLocalData: 'Wipe All Local Data',
  dataCleared: 'All local history and saved formulas cleared.',
  helpGuideTitle: 'Capabilities & Quick Guide',
  fullscreen: 'Fullscreen',
  exitFullscreen: 'Exit Fullscreen',
  offlineReady: 'Offline Core Engine Active',
  errorInvalidInput: 'Invalid mathematical expression',
  errorDivByZero: 'Division by zero is undefined',
};

const FA: TranslationKeys = {
  appName: 'ماشین حساب پیشرفته',
  appTagline: 'تمام دنیای محاسبات، در یک برنامه.',
  navCalculator: 'ماشین‌حساب',
  navGraphing: 'نمودار',
  navSolver: 'ریاضی و حل‌مسئله',
  navTools: 'ابزارها',
  navAi: 'هوش مصنوعی',
  navHistory: 'تاریخچه',
  navSettings: 'تنظیمات',
  modeStandard: 'معمولی',
  modeScientific: 'علمی',
  copyResult: 'کپی',
  copied: 'کپی شد',
  exactForm: 'دقیق',
  approxForm: 'تقریبی',
  memoryCleared: 'حافظه پاک شد',
  memoryStored: 'در حافظه ذخیره شد',
  clear: 'پاک کردن',
  backspace: 'حذف',
  evaluate: 'محاسبه',
  solve: 'حل مسئله',
  solutions: 'پاسخ‌ها',
  steps: 'مراحل حل گام‌به‌گام',
  verification: 'کنترل صحت پاسخ',
  verifiedTrue: 'تأیید شده با موتور ریاضی',
  equationSolver: 'حل‌کننده هوشمند معادلات',
  expressionLab: 'آزمایشگاه عبارت و دیفرانسیل',
  tabBasic: 'پایه',
  tabCalculus: 'حسابان',
  tabAlgebra: 'جبر',
  tabMatrix: 'ماتریس',
  graph2D: 'نمودار دوبعدی',
  graph3D: 'سطح سه‌بعدی',
  drawGraph: 'رسم',
  zoomIn: 'بزرگ‌نمایی',
  zoomOut: 'کوچک‌نمایی',
  resetView: 'نمای پیش‌فرض',
  exportPng: 'خروجی تصویر',
  addFunction: 'افزودن تابع',
  roots: 'ریشه‌ها',
  extrema: 'اکسترمم‌ها',
  inflections: 'نقاط عطف',
  intersections: 'برخوردها',
  symmetry: 'محور تقارن',
  domain: 'دامنه',
  range: 'برد',
  moreTools: 'ابزارهای تخصصی',
  toolUnit: 'تبدیل واحد',
  toolCurrency: 'تبدیل ارز',
  toolDate: 'محاسبه تاریخ',
  toolFinance: 'درصد و مالی',
  toolPrimes: 'اعداد اول',
  toolMatrix: 'ماتریس و جبر خطی',
  toolStats: 'آمار و احتمال',
  toolComplex: 'اعداد مختلط',
  toolBase: 'تبدیل مبنا',
  toolBmi: 'شاخص توده بدنی',
  toolGeometry: 'هندسه و مثلثات',
  toolTime: 'محاسبه زمان',
  toolPhysics: 'فیزیک و مهندسی',
  backToTools: 'بازگشت به ابزارها',
  aiTitle: 'دستیار هوشمند ریاضی و OCR',
  aiSubtitle: 'آموزش گام‌به‌گام، تبدیل متن به فرمول و تشخیص فرمول از تصویر',
  aiPlaceholder: 'سؤال ریاضی یا فیزیک بپرسید، یا مسئله متنی خود را بنویسید...',
  aiSend: 'ارسال به دستیار',
  aiUploadImage: 'تشخیص فرمول از تصویر',
  aiConvertToFormula: 'اجرا در حل‌کننده',
  aiVerifyNote: 'پاسخ‌های عددی با موتور محاسباتی دقیق بررسی می‌شوند.',
  historyTitle: 'تاریخچه محاسبات',
  savedFormulasTitle: 'فرمول‌های شخصی',
  searchHistory: 'جست‌وجو در فرمول‌ها و نتایج...',
  allCategories: 'همه',
  favoritesOnly: 'موردعلاقه‌ها',
  clearHistory: 'پاک‌کردن تاریخچه',
  exportHistory: 'خروجی JSON',
  noHistory: 'هنوز محاسبه‌ای ثبت نشده است.',
  saveFormula: 'ذخیره فرمول',
  formulaName: 'عنوان فرمول',
  settingsTitle: 'تنظیمات و شخصی‌سازی',
  settingLanguage: 'زبان برنامه',
  settingTheme: 'حالت نمایش',
  themeDark: 'تیره کیهانی',
  themeLight: 'روشن شفاف',
  settingAccent: 'رنگ اصلی',
  settingNumeral: 'فرمت اعداد',
  settingPrecision: 'دقت ارقام اعشار',
  settingButtonSize: 'اندازه دکمه‌ها',
  settingFont: 'نوع فونت',
  settingSound: 'صدای دکمه‌ها',
  settingHaptic: 'لرزش لمسی',
  settingBackdrop: 'تصویر زمینه نمایشگر',
  settingPrivacy: 'حریم خصوصی و داده‌های محلی',
  clearAllLocalData: 'حذف کامل اطلاعات محلی',
  dataCleared: 'تمامی تاریخچه و فرمول‌های محلی پاک شدند.',
  helpGuideTitle: 'راهنما و معرفی امکانات',
  fullscreen: 'تمام‌صفحه',
  exitFullscreen: 'خروج از تمام‌صفحه',
  offlineReady: 'موتور محاسباتی آفلاین فعال',
  errorInvalidInput: 'عبارت ریاضی نامعتبر است',
  errorDivByZero: 'تقسیم بر صفر تعریف‌نشده است',
};

const AR: TranslationKeys = {
  ...EN,
  appName: 'الآلة الحاسبة المتقدمة',
  appTagline: 'عالم الحسابات بأكمله في تطبيق واحد.',
  navCalculator: 'الحاسبة',
  navGraphing: 'الرسوم البيانية',
  navSolver: 'الرياضيات والحل',
  navTools: 'الأدوات',
  navAi: 'الذكاء الاصطناعي',
  navHistory: 'السجل',
  navSettings: 'الإعدادات',
  modeStandard: 'قياسي',
  modeScientific: 'علمي',
  solve: 'حل',
  solutions: 'الحلول',
  steps: 'خطوات الحل',
  moreTools: 'أدوات متخصصة',
  settingsTitle: 'الإعدادات',
  settingLanguage: 'اللغة',
  settingTheme: 'المظهر',
  themeDark: 'داكن',
  themeLight: 'فاتح',
  historyTitle: 'السجل',
  evaluate: 'حساب',
  copyResult: 'نسخ',
  copied: 'تم النسخ',
  clear: 'مسح',
  errorDivByZero: 'القسمة على صفر غير معرفة',
};

const DE: TranslationKeys = {
  ...EN,
  appName: 'Erweiterter Rechner Pro',
  appTagline: 'Die ganze Welt der Mathematik in einer App.',
  navCalculator: 'Rechner',
  navGraphing: 'Graphen',
  navSolver: 'Mathe-Löser',
  navTools: 'Werkzeuge',
  navAi: 'Mathe-KI',
  navHistory: 'Verlauf',
  navSettings: 'Einstellungen',
  modeStandard: 'Standard',
  modeScientific: 'Wissenschaftlich',
  solve: 'Lösen',
  solutions: 'Lösungen',
  steps: 'Lösungsweg',
  moreTools: 'Spezialwerkzeuge',
  settingsTitle: 'Einstellungen',
  settingLanguage: 'Sprache',
  settingTheme: 'Design',
  themeDark: 'Dunkel',
  themeLight: 'Hell',
  evaluate: 'Berechnen',
};

const FR: TranslationKeys = {
  ...EN,
  appName: 'Calculatrice Avancée Pro',
  appTagline: 'Tout l’univers du calcul dans une seule application.',
  navCalculator: 'Calculatrice',
  navGraphing: 'Graphiques',
  navSolver: 'Solveur Maths',
  navTools: 'Outils',
  navAi: 'IA Maths',
  navHistory: 'Historique',
  navSettings: 'Paramètres',
  modeStandard: 'Standard',
  modeScientific: 'Scientifique',
  solve: 'Résoudre',
  solutions: 'Solutions',
  steps: 'Étapes de résolution',
  moreTools: 'Outils Spécialisés',
  settingsTitle: 'Paramètres',
  settingLanguage: 'Langue',
  settingTheme: 'Thème',
  themeDark: 'Sombre',
  themeLight: 'Clair',
  evaluate: 'Évaluer',
};

const ES: TranslationKeys = {
  ...EN,
  appName: 'Calculadora Avanzada Pro',
  appTagline: 'Todo el mundo del cálculo en una sola aplicación.',
  navCalculator: 'Calculadora',
  navGraphing: 'Gráficas',
  navSolver: 'Solucionador',
  navTools: 'Herramientas',
  navAi: 'IA Matemática',
  navHistory: 'Historial',
  navSettings: 'Ajustes',
  modeStandard: 'Estándar',
  modeScientific: 'Científica',
  solve: 'Resolver',
  solutions: 'Soluciones',
  steps: 'Pasos de solución',
  moreTools: 'Más Herramientas',
  settingsTitle: 'Ajustes',
  settingLanguage: 'Idioma',
  settingTheme: 'Tema',
  themeDark: 'Oscuro',
  themeLight: 'Claro',
  evaluate: 'Evaluar',
};

const TR: TranslationKeys = {
  ...EN,
  appName: 'Gelişmiş Hesap Makinesi Pro',
  appTagline: 'Tüm hesaplama dünyası tek bir uygulamada.',
  navCalculator: 'Hesap Makinesi',
  navGraphing: 'Grafik',
  navSolver: 'Matematik Çözücü',
  navTools: 'Araçlar',
  navAi: 'Matematik YZ',
  navHistory: 'Geçmiş',
  navSettings: 'Ayarlar',
  modeStandard: 'Standart',
  modeScientific: 'Bilimsel',
  solve: 'Çöz',
  solutions: 'Çözümler',
  steps: 'Adım Adım Çözüm',
  moreTools: 'Uzman Araçlar',
  settingsTitle: 'Ayarlar',
  settingLanguage: 'Dil',
  settingTheme: 'Tema',
  themeDark: 'Koyu',
  themeLight: 'Açık',
  evaluate: 'Hesapla',
};

const RU: TranslationKeys = {
  ...EN,
  appName: 'Продвинутый Калькулятор Pro',
  appTagline: 'Весь мир вычислений в одном приложении.',
  navCalculator: 'Калькулятор',
  navGraphing: 'Графики',
  navSolver: 'Решатель',
  navTools: 'Инструменты',
  navAi: 'Матем. ИИ',
  navHistory: 'История',
  navSettings: 'Настройки',
  modeStandard: 'Обычный',
  modeScientific: 'Инженерный',
  solve: 'Решить',
  solutions: 'Решения',
  steps: 'Пошаговое решение',
  moreTools: 'Инструменты',
  settingsTitle: 'Настройки',
  settingLanguage: 'Язык',
  settingTheme: 'Тема',
  themeDark: 'Тёмная',
  themeLight: 'Светлая',
  evaluate: 'Вычислить',
};

const ZH: TranslationKeys = {
  ...EN,
  appName: '高级智能计算器 Pro',
  appTagline: '全能计算世界，尽在掌握。',
  navCalculator: '计算器',
  navGraphing: '函数图像',
  navSolver: '数学求解',
  navTools: '专业工具',
  navAi: '数学 AI',
  navHistory: '历史记录',
  navSettings: '设置',
  modeStandard: '标准',
  modeScientific: '科学',
  solve: '求解',
  solutions: '解',
  steps: '分步解答',
  moreTools: '更多工具',
  settingsTitle: '设置',
  settingLanguage: '语言',
  settingTheme: '主题外观',
  themeDark: '深邃黑',
  themeLight: '明亮白',
  evaluate: '计算',
};

const JA: TranslationKeys = {
  ...EN,
  appName: '高度スマート電卓 Pro',
  appTagline: 'すべての計算をひとつのアプリに。',
  navCalculator: '電卓',
  navGraphing: 'グラフ',
  navSolver: '数式ソルバー',
  navTools: 'ツール',
  navAi: '数学 AI',
  navHistory: '履歴',
  navSettings: '設定',
  modeStandard: '標準',
  modeScientific: '関数',
  solve: '解く',
  solutions: '解',
  steps: 'ステップ解説',
  moreTools: '専門ツール',
  settingsTitle: '設定',
  settingLanguage: '言語',
  settingTheme: 'テーマ',
  themeDark: 'ダーク',
  themeLight: 'ライト',
  evaluate: '計算',
};

const KO: TranslationKeys = {
  ...EN,
  appName: '고급 스마트 계산기 Pro',
  appTagline: '모든 계산의 세계를 하나의 앱에서.',
  navCalculator: '계산기',
  navGraphing: '그래프',
  navSolver: '수학 풀이',
  navTools: '도구',
  navAi: '수학 AI',
  navHistory: '기록',
  navSettings: '설정',
  modeStandard: '표준',
  modeScientific: '공학용',
  solve: '풀기',
  solutions: '해',
  steps: '단계별 풀이',
  moreTools: '전문 도구',
  settingsTitle: '설정',
  settingLanguage: '언어',
  settingTheme: '테마',
  themeDark: '다크',
  themeLight: '라이트',
  evaluate: '계산',
};

const HI: TranslationKeys = {
  ...EN,
  appName: 'एडवांस्ड कैलकुलेटर प्रो',
  appTagline: 'गणना की पूरी दुनिया, एक ही ऐप में।',
  navCalculator: 'कैलकुलेटर',
  navGraphing: 'ग्राफ़',
  navSolver: 'गणित सॉल्वर',
  navTools: 'टूल्स',
  navAi: 'गणित AI',
  navHistory: 'इतिहास',
  navSettings: 'सेटिंग्स',
  modeStandard: 'सामान्य',
  modeScientific: 'वैज्ञानिक',
  solve: 'हल करें',
  solutions: 'हल',
  steps: 'चरण-दर-चरण हल',
  moreTools: 'विशेष उपकरण',
  settingsTitle: 'सेटिंग्स',
  settingLanguage: 'भाषा',
  settingTheme: 'थीम',
  themeDark: 'डार्क',
  themeLight: 'लाइट',
  evaluate: 'गणना करें',
};

const PT: TranslationKeys = {
  ...EN,
  appName: 'Calculadora Avançada Pro',
  appTagline: 'Todo o mundo dos cálculos em um só aplicativo.',
  navCalculator: 'Calculadora',
  navGraphing: 'Gráficos',
  navSolver: 'Solucionador',
  navTools: 'Ferramentas',
  navAi: 'IA Matemática',
  navHistory: 'Histórico',
  navSettings: 'Configurações',
  modeStandard: 'Padrão',
  modeScientific: 'Científica',
  solve: 'Resolver',
  solutions: 'Soluções',
  steps: 'Passo a passo',
  moreTools: 'Ferramentas',
  settingsTitle: 'Configurações',
  settingLanguage: 'Idioma',
  settingTheme: 'Tema',
  themeDark: 'Escuro',
  themeLight: 'Claro',
  evaluate: 'Calcular',
};

const IT: TranslationKeys = {
  ...EN,
  appName: 'Calcolatrice Avanzata Pro',
  appTagline: 'Tutto il mondo del calcolo in una sola app.',
  navCalculator: 'Calcolatrice',
  navGraphing: 'Grafici',
  navSolver: 'Risolutore',
  navTools: 'Strumenti',
  navAi: 'IA Matematica',
  navHistory: 'Cronologia',
  navSettings: 'Impostazioni',
  modeStandard: 'Standard',
  modeScientific: 'Scientifica',
  solve: 'Risolvi',
  solutions: 'Soluzioni',
  steps: 'Passaggi',
  moreTools: 'Strumenti',
  settingsTitle: 'Impostazioni',
  settingLanguage: 'Lingua',
  settingTheme: 'Tema',
  themeDark: 'Scuro',
  themeLight: 'Chiaro',
  evaluate: 'Calcola',
};

export const TRANSLATIONS: Record<LanguageCode, TranslationKeys> = {
  fa: FA,
  en: EN,
  ar: AR,
  de: DE,
  fr: FR,
  es: ES,
  tr: TR,
  ru: RU,
  zh: ZH,
  ja: JA,
  ko: KO,
  hi: HI,
  pt: PT,
  it: IT,
};

export function getTranslation(lang: LanguageCode): TranslationKeys {
  return TRANSLATIONS[lang] ?? EN;
}

export function getLanguageDir(lang: LanguageCode): 'rtl' | 'ltr' {
  return lang === 'fa' || lang === 'ar' ? 'rtl' : 'ltr';
}

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function formatDigits(value: string, format: NumeralFormat): string {
  if (format === 'latin') return value;
  const map = format === 'persian' ? PERSIAN_DIGITS : ARABIC_DIGITS;
  return value.replace(/\d/g, (d) => map[Number(d)] ?? d);
}

export function formatDisplayNumber(
  numStr: string,
  format: NumeralFormat,
  groupThousands = true
): string {
  let formatted = numStr;
  if (groupThousands && /^-?\d+(\.\d+)?$/.test(numStr)) {
    const [intPart, decPart] = numStr.split('.');
    const sign = intPart.startsWith('-') ? '-' : '';
    const digits = sign ? intPart.slice(1) : intPart;
    const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    formatted = decPart !== undefined ? `${sign}${grouped}.${decPart}` : `${sign}${grouped}`;
  }
  return formatDigits(formatted, format);
}
