import type { LanguageCode } from '../types/moderation';

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  mr: 'मराठी (Marathi)',
};

export interface Translations {
  brandName: string;
  landingTagline: string;
  landingHeroTitle: string;
  landingHeroSubtitle: string;
  openWorkspace: string;
  signInGoogle: string;
  navOverview: string;
  navPlatforms: string;
  navWorkflow: string;
  navDocs: string;
  totalContent: string;
  flaggedContent: string;
  highRiskCases: string;
  pendingCases: string;
  submitContentBtn: string;
  approve: string;
  reject: string;
  escalate: string;
  appeal: string;
  explainableAiTitle: string;
  humanAuthorityNotice: string;
  searchPlaceholder: string;
  pageTitles: {
    landing: string;
    auth: string;
    userDashboard: string;
    adminDashboard: string;
    moderatorDashboard: string;
    submit: string;
    platforms: string;
    inbox: string;
    cases: string;
    appeals: string;
    analytics: string;
    integrations: string;
    monitoring: string;
    settings: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, Translations> = {
  en: {
    brandName: 'VeriGuard',
    landingTagline: 'Multi-Platform Trust & Safety Operations',
    landingHeroTitle: 'Explainable AI Content Moderation Across Every Authorized Channel',
    landingHeroSubtitle:
      'Analyze text, OCR images, and video frames in English, Hindi, and Marathi. Calculate transparent risk scores while keeping human moderators in final authority.',
    openWorkspace: 'Open Moderation Workspace',
    signInGoogle: 'Sign In with Google',
    navOverview: 'Capabilities',
    navPlatforms: 'Platforms',
    navWorkflow: 'Workflow',
    navDocs: 'API & Setup',
    totalContent: 'Total Content Collected',
    flaggedContent: 'Flagged Content',
    highRiskCases: 'High-Risk Cases',
    pendingCases: 'Pending Human Review',
    submitContentBtn: 'Run AI Moderation',
    approve: 'Approve Content',
    reject: 'Reject / Remove',
    escalate: 'Escalate Case',
    appeal: 'Submit Appeal',
    explainableAiTitle: 'Explainable AI Risk Breakdown',
    humanAuthorityNotice: 'AI assists triage; authorized human moderators retain final authority.',
    searchPlaceholder: 'Semantic search by concept, risk, PII, or handle...',
    pageTitles: {
      landing: 'Home',
      auth: 'Account & Role Access',
      userDashboard: 'User Dashboard',
      adminDashboard: 'Admin Dashboard',
      moderatorDashboard: 'Moderator Dashboard',
      submit: 'Content Submission',
      platforms: 'Multi-Platform Hub',
      inbox: 'Unified Moderation Inbox',
      cases: 'Case Management',
      appeals: 'Reports & Appeals',
      analytics: 'Analytics & Reports',
      integrations: 'Connected Accounts',
      monitoring: 'Model Monitoring',
      settings: 'Settings & Profile',
    },
  },
  hi: {
    brandName: 'वेरीगार्ड (VeriGuard)',
    landingTagline: 'बहु-प्लेटफ़ॉर्म ट्रस्ट एवं सुरक्षा संचालन',
    landingHeroTitle: 'हर अधिकृत चैनल पर व्याख्यात्मक AI सामग्री मॉडरेशन',
    landingHeroSubtitle:
      'अंग्रेजी, हिंदी और मराठी में टेक्स्ट, OCR छवियों और वीडियो फ़्रेम का विश्लेषण करें। मानव मॉडरेटर के अंतिम अधिकार के साथ पारदर्शी जोखिम स्कोर प्राप्त करें।',
    openWorkspace: 'मॉडरेशन कार्यक्षेत्र खोलें',
    signInGoogle: 'Google से साइन इन करें',
    navOverview: 'क्षमताएँ',
    navPlatforms: 'प्लेटफ़ॉर्म',
    navWorkflow: 'कार्यप्रणाली',
    navDocs: 'API और सेटअप',
    totalContent: 'कुल एकत्रित सामग्री',
    flaggedContent: 'चिह्नित सामग्री',
    highRiskCases: 'उच्च-जोखिम मामले',
    pendingCases: 'मानव समीक्षा लंबित',
    submitContentBtn: 'AI मॉडरेशन चलाएँ',
    approve: 'सामग्री स्वीकृत करें',
    reject: 'अस्वीकार / हटाएँ',
    escalate: 'मामला एस्केलेट करें',
    appeal: 'अपील दर्ज करें',
    explainableAiTitle: 'व्याख्यात्मक AI जोखिम विश्लेषण',
    humanAuthorityNotice: 'AI सहायता करता है; अंतिम निर्णय अधिकृत मानव मॉडरेटर के पास रहता है।',
    searchPlaceholder: 'अवधारणा, जोखिम, PII या हैंडल से सिमैंटिक खोजें...',
    pageTitles: {
      landing: 'होम',
      auth: 'खाता और भूमिका पहुँच',
      userDashboard: 'उपयोगकर्ता डैशबोर्ड',
      adminDashboard: 'एडमिन डैशबोर्ड',
      moderatorDashboard: 'मॉडरेटर डैशबोर्ड',
      submit: 'सामग्री सबमिशन',
      platforms: 'बहु-प्लेटफ़ॉर्म हब',
      inbox: 'एकीकृत मॉडरेशन इनबॉक्स',
      cases: 'केस प्रबंधन',
      appeals: 'रिपोर्ट और अपील',
      analytics: 'एनालिटिक्स और रिपोर्ट',
      integrations: 'कनेक्टेड खाते',
      monitoring: 'मॉडल मॉनिटरिंग',
      settings: 'सेटिंग्स और प्रोफ़ाइल',
    },
  },
  mr: {
    brandName: 'व्हेरीगार्ड (VeriGuard)',
    landingTagline: 'बहु-प्लॅटफॉर्म ट्रस्ट आणि सुरक्षा नियंत्रण',
    landingHeroTitle: 'प्रत्येक अधिकृत चॅनेलवर स्पष्टीकरणात्मक AI सामग्री नियंत्रण',
    landingHeroSubtitle:
      'इंग्रजी, हिंदी आणि मराठीमध्ये मजकूर, OCR प्रतिमा आणि व्हिडिओ फ्रेम्सचे विश्लेषण करा. मानवी नियंत्रकांच्या अंतिम अधिकारासह पारदर्शक जोखीम गुण मिळवा.',
    openWorkspace: 'नियंत्रण कार्यक्षेत्र उघडा',
    signInGoogle: 'Google द्वारे साइन इन करा',
    navOverview: 'क्षमता',
    navPlatforms: 'प्लॅटफॉर्म्स',
    navWorkflow: 'कार्यप्रणाली',
    navDocs: 'API व सेटअप',
    totalContent: 'एकूण संकलित सामग्री',
    flaggedContent: 'फ्लॅग केलेली सामग्री',
    highRiskCases: 'उच्च-जोखीम प्रकरणे',
    pendingCases: 'मानवी पुनरावलोकन प्रलंबित',
    submitContentBtn: 'AI तपासणी चालवा',
    approve: 'मंजूर करा',
    reject: 'नाकारून काढा',
    escalate: 'पुढे पाठवा (Escalate)',
    appeal: 'अपील दाखल करा',
    explainableAiTitle: 'स्पष्टीकरणात्मक AI जोखीम विश्लेषण',
    humanAuthorityNotice: 'AI सहाय्य करते; अंतिम निर्णय अधिकृत मानवी नियंत्रकांकडे असतो.',
    searchPlaceholder: 'संकल्पना, जोखीम, PII किंवा हँडलनुसार शोध घ्या...',
    pageTitles: {
      landing: 'मुख्यपृष्ठ',
      auth: 'खाते व भूमिका प्रवेश',
      userDashboard: 'वापरकर्ता डॅशबोर्ड',
      adminDashboard: 'प्रशासक डॅशबोर्ड',
      moderatorDashboard: 'नियंत्रक डॅशबोर्ड',
      submit: 'सामग्री सादरीकरण',
      platforms: 'बहु-प्लॅटफॉर्म केंद्र',
      inbox: 'एकत्रित मॉडरेशन इनबॉक्स',
      cases: 'प्रकरण व्यवस्थापन',
      appeals: 'तक्रारी व अपील',
      analytics: 'विश्लेषण व अहवाल',
      integrations: 'जोडलेली खाती',
      monitoring: 'मॉडेल निरीक्षण',
      settings: 'सेटिंग्ज व प्रोफाइल',
    },
  },
};
