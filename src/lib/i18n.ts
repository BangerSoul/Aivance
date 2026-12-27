export interface Lang {
  code: string;
  label: string;
  native: string;
  rtl?: boolean;
}

export const LANGS: Lang[] = [
  { code: 'en', label: 'English (Global)', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'mr', label: 'Marathi', native: 'मराठी' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা' },
  { code: 'es', label: 'Spanish', native: 'Español' },
  { code: 'fr', label: 'French', native: 'Français' },
  { code: 'de', label: 'German', native: 'Deutsch' },
  { code: 'pt', label: 'Portuguese', native: 'Português' },
  { code: 'zh', label: 'Mandarin', native: '中文' },
  { code: 'ar', label: 'Arabic', native: 'العربية', rtl: true },
  { code: 'ja', label: 'Japanese', native: '日本語' },
  { code: 'ko', label: 'Korean', native: '한국어' },
];

export type NavKey =
  | 'home' | 'jobs' | 'assistant' | 'resume' | 'pipeline'
  | 'roadmap' | 'interview' | 'coverLetter' | 'profile' | 'settings';

type Dict = Record<NavKey, string>;

const EN: Dict = {
  home: 'Home', jobs: 'Jobs', assistant: 'Assistant', resume: 'Resume', pipeline: 'Pipeline',
  roadmap: 'Career Roadmap', interview: 'Interview Coach', coverLetter: 'Cover Letter',
  profile: 'Profile', settings: 'Settings',
};

const DICTS: Record<string, Partial<Dict>> = {
  hi: { home: 'होम', jobs: 'नौकरियाँ', assistant: 'सहायक', resume: 'रिज़्यूमे', pipeline: 'पाइपलाइन', roadmap: 'करियर रोडमैप', interview: 'इंटरव्यू कोच', coverLetter: 'कवर लेटर', profile: 'प्रोफ़ाइल', settings: 'सेटिंग्स' },
  ta: { home: 'முகப்பு', jobs: 'வேலைகள்', assistant: 'உதவியாளர்', resume: 'ரெஸ்யூம்', pipeline: 'பைப்லைன்', roadmap: 'தொழில் பாதை', interview: 'நேர்காணல் பயிற்சி', coverLetter: 'கவர் லெட்டர்', profile: 'சுயவிவரம்', settings: 'அமைப்புகள்' },
  te: { home: 'హోమ్', jobs: 'ఉద్యోగాలు', assistant: 'సహాయకుడు', resume: 'రెజ్యూమే', pipeline: 'పైప్‌లైన్', roadmap: 'కెరీర్ రోడ్‌మ్యాప్', interview: 'ఇంటర్వ్యూ కోచ్', coverLetter: 'కవర్ లెటర్', profile: 'ప్రొఫైల్', settings: 'సెట్టింగ్‌లు' },
  kn: { home: 'ಮುಖಪುಟ', jobs: 'ಉದ್ಯೋಗಗಳು', assistant: 'ಸಹಾಯಕ', resume: 'ರೆಸ್ಯೂಮ್', pipeline: 'ಪೈಪ್‌ಲೈನ್', roadmap: 'ವೃತ್ತಿ ಮಾರ್ಗಸೂಚಿ', interview: 'ಸಂದರ್ಶನ ತರಬೇತುದಾರ', coverLetter: 'ಕವರ್ ಲೆಟರ್', profile: 'ಪ್ರೊಫೈಲ್', settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು' },
  mr: { home: 'होम', jobs: 'नोकऱ्या', assistant: 'सहाय्यक', resume: 'रिझ्युमे', pipeline: 'पाइपलाइन', roadmap: 'करिअर रोडमॅप', interview: 'मुलाखत प्रशिक्षक', coverLetter: 'कव्हर लेटर', profile: 'प्रोफाइल', settings: 'सेटिंग्ज' },
  bn: { home: 'হোম', jobs: 'চাকরি', assistant: 'সহায়ক', resume: 'রিজিউমে', pipeline: 'পাইপলাইন', roadmap: 'ক্যারিয়ার রোডম্যাপ', interview: 'ইন্টারভিউ কোচ', coverLetter: 'কভার লেটার', profile: 'প্রোফাইল', settings: 'সেটিংস' },
  es: { home: 'Inicio', jobs: 'Empleos', assistant: 'Asistente', resume: 'Currículum', pipeline: 'Pipeline', roadmap: 'Ruta profesional', interview: 'Coach de entrevistas', coverLetter: 'Carta de presentación', profile: 'Perfil', settings: 'Ajustes' },
  fr: { home: 'Accueil', jobs: 'Offres', assistant: 'Assistant', resume: 'CV', pipeline: 'Pipeline', roadmap: 'Parcours de carrière', interview: 'Coach entretien', coverLetter: 'Lettre de motivation', profile: 'Profil', settings: 'Paramètres' },
  de: { home: 'Start', jobs: 'Jobs', assistant: 'Assistent', resume: 'Lebenslauf', pipeline: 'Pipeline', roadmap: 'Karriereplan', interview: 'Interview-Coach', coverLetter: 'Anschreiben', profile: 'Profil', settings: 'Einstellungen' },
  pt: { home: 'Início', jobs: 'Vagas', assistant: 'Assistente', resume: 'Currículo', pipeline: 'Pipeline', roadmap: 'Trilha de carreira', interview: 'Coach de entrevista', coverLetter: 'Carta de apresentação', profile: 'Perfil', settings: 'Configurações' },
  zh: { home: '首页', jobs: '职位', assistant: '助手', resume: '简历', pipeline: '求职管道', roadmap: '职业路线图', interview: '面试教练', coverLetter: '求职信', profile: '个人资料', settings: '设置' },
  ar: { home: 'الرئيسية', jobs: 'الوظائف', assistant: 'المساعد', resume: 'السيرة الذاتية', pipeline: 'خط التقديم', roadmap: 'خارطة المسار المهني', interview: 'مدرب المقابلات', coverLetter: 'خطاب التغطية', profile: 'الملف الشخصي', settings: 'الإعدادات' },
  ja: { home: 'ホーム', jobs: '求人', assistant: 'アシスタント', resume: '履歴書', pipeline: 'パイプライン', roadmap: 'キャリアロードマップ', interview: '面接コーチ', coverLetter: 'カバーレター', profile: 'プロフィール', settings: '設定' },
  ko: { home: '홈', jobs: '채용', assistant: '어시스턴트', resume: '이력서', pipeline: '파이프라인', roadmap: '커리어 로드맵', interview: '면접 코치', coverLetter: '자기소개서', profile: '프로필', settings: '설정' },
};

export function t(lang: string, key: NavKey): string {
  return DICTS[lang]?.[key] ?? EN[key];
}

