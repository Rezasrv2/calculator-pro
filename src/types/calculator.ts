export type LanguageCode =
  | 'fa'
  | 'en'
  | 'ar'
  | 'de'
  | 'fr'
  | 'es'
  | 'tr'
  | 'ru'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'hi'
  | 'pt'
  | 'it';

export type ThemeMode = 'dark' | 'light';

export type AccentTheme = 'cobalt' | 'emerald' | 'amber' | 'violet' | 'crimson';

export type AngleUnit = 'deg' | 'rad' | 'gra';

export type NumeralFormat = 'latin' | 'persian' | 'arabic';

export type ButtonSize = 'compact' | 'standard' | 'large';

export type FontFamilyOption = 'sans' | 'mono' | 'editorial';

export type AppTab =
  | 'calculator'
  | 'graphing'
  | 'solver'
  | 'tools'
  | 'ai'
  | 'history'
  | 'settings';

export type CalcMode = 'standard' | 'scientific';

export type HistoryCategory =
  | 'standard'
  | 'scientific'
  | 'solver'
  | 'calculus'
  | 'matrix'
  | 'tools';

export interface HistoryItem {
  id: string;
  expression: string;
  result: string;
  exactResult?: string;
  latex?: string;
  category: HistoryCategory;
  timestamp: number;
  favorite: boolean;
  note?: string;
}

export interface SavedFormula {
  id: string;
  name: string;
  expression: string;
  description?: string;
  category: string;
  createdAt: number;
}

export interface AppSettings {
  language: LanguageCode;
  theme: ThemeMode;
  accent: AccentTheme;
  angleUnit: AngleUnit;
  precision: number;
  scientificThreshold: number;
  numeralFormat: NumeralFormat;
  buttonSize: ButtonSize;
  fontFamily: FontFamilyOption;
  soundEnabled: boolean;
  hapticEnabled: boolean;
  showBackdropArt: boolean;
  autoSaveHistory: boolean;
  allowAiTelemetry: boolean;
}

export interface SolveStep {
  title: string;
  expression: string;
  explanation: string;
}

export interface EquationSolveResult {
  success: boolean;
  equationType: string;
  input: string;
  latexInput: string;
  solutions: string[];
  exactSolutions: string[];
  steps: SolveStep[];
  verification: {
    verified: boolean;
    details: string;
  };
  error?: string;
}

export interface GraphFunctionItem {
  id: string;
  expression: string;
  color: string;
  visible: boolean;
  label?: string;
}

export interface FunctionAnalysis {
  roots: number[];
  extrema: Array<{ x: number; y: number; type: 'min' | 'max' }>;
  inflections: Array<{ x: number; y: number }>;
  yIntercept: number | null;
  symmetry: string | null;
  domainNote: string;
  rangeEstimate: [number, number] | null;
}

export interface DisplayBackgroundConfig {
  imageUrl: string | null;
  bgColor: string;
  opacity: number;
  fit: 'cover' | 'contain' | 'fill';
  position: string;
}

export interface RemoteAppConfig {
  configVersion: number;
  updatedAt: string;
  displayBackground: DisplayBackgroundConfig;
  features: {
    aiEnabled: boolean;
    graphing3DEnabled: boolean;
    currencyOnlineEnabled: boolean;
    experimentalLabEnabled: boolean;
  };
  welcomeMessage: string;
  bannerMessage: string;
  maintenanceNotice: string;
  helpTextOverride: string;
}

export interface AppAnnouncement {
  id: string;
  title: string;
  message: string;
  imageUrl?: string;
  linkUrl?: string;
  targetAudience: 'all' | 'active' | 'version' | 'language';
  targetValue?: string;
  scheduledAt?: string;
  createdAt: string;
  status: 'sent' | 'scheduled' | 'cancelled';
  eligibleOptedInCount: number;
}

