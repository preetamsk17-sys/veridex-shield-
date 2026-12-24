import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Mail,
  PhoneCall,
  X,
} from 'lucide-react';
import {
  getGovernanceTopicContent,
  type GovernanceTopicContent,
  type GovernanceTopicId,
} from '../data/governanceContent';
import type { SupportedLanguage } from '../data/veridexData';
import { PRIVACY_CONTACT_EMAIL, buildDataDeletionMailto } from '../utils/privacy';
import { sanitizeSafeHref } from '../utils/urlSanitizer';
import { useLanguage } from '../contexts/LanguageContext';
import { VeridexLogo } from './VeridexLogo';

export type FooterNavTab = 'analyzer' | 'social' | 'matrix' | 'pipeline3d' | 'history' | 'privacy';

export type FooterLegalModalId =
  | GovernanceTopicId
  | 'contact'
  | 'disclaimer'
  | 'privacyModal';

interface ForensicFooterProps {
  enginesOnline: boolean;
  externalTopic?: GovernanceTopicId | null;
  onCloseExternalTopic?: () => void;
  onNavigateTab: (tab: FooterNavTab) => void;
  onOpenSampleAudit: () => void;
}

const ENTITY_VERIFICATION_LINE =
  'VERIDEX SHIELD · MSME Udyam: UDYAM-KR-04-0208033 · Startup India BHASKAR: IN-1226-9593MQ';

const EXTRA_MODAL_CONTENT: Record<
  'contact' | 'disclaimer' | 'privacyModal',
  Record<SupportedLanguage, GovernanceTopicContent>
> = {
  contact: {
    en: {
      badge: 'ENTITY & GRIEVANCE DESK',
      title: 'Contact Veridex Shield',
      subtitle: 'Official support, DPDP data-deletion requests, and institutional verification inquiries.',
      sections: [
        {
          heading: 'Registered Entity & Grievance Officer',
          bullets: [
            'Entity: Veridex Shield · MSME Udyam: UDYAM-KR-04-0208033 · Startup India BHASKAR: IN-1226-9593MQ.',
            `Direct Support & Privacy Desk Email: ${PRIVACY_CONTACT_EMAIL}.`,
            'For active financial fraud or extortion emergencies, immediately call India National Cybercrime Helpline 1930 or file at cybercrime.gov.in before emailing support.',
          ],
        },
      ],
    },
    kn: {
      badge: 'ಸಂಪರ್ಕ ಮತ್ತು ದೂರು ವಿಭಾಗ',
      title: 'Veridex Shield ಸಂಪರ್ಕಿಸಿ',
      subtitle: 'ಅಧಿಕೃತ ಸಹಾಯ, ಡೇಟಾ ಅಳಿಸುವಿಕೆ ವಿನಂತಿಗಳು ಮತ್ತು ಸಂಸ್ಥೆಯ ಪರಿಶೀಲನೆ.',
      sections: [
        {
          heading: 'ನೋಂದಾಯಿತ ಸಂಸ್ಥೆ ಮತ್ತು ಸಹಾಯ ಕೇಂದ್ರ',
          bullets: [
            'ಸಂಸ್ಥೆ: Veridex Shield · MSME Udyam: UDYAM-KR-04-0208033 · Startup India BHASKAR: IN-1226-9593MQ.',
            `ಅಧಿಕೃತ ಇಮೇಲ್: ${PRIVACY_CONTACT_EMAIL}.`,
            'ತುರ್ತು ಹಣಕಾಸು ವಂಚನೆಗಾಗಿ ತಕ್ಷಣ 1930 ಗೆ ಕರೆ ಮಾಡಿ ಅಥವಾ cybercrime.gov.in ನಲ್ಲಿ ದೂರು ದಾಖಲಿಸಿ.',
          ],
        },
      ],
    },
    hi: {
      badge: 'संपर्क एवं शिकायत डेस्क',
      title: 'Veridex Shield से संपर्क करें',
      subtitle: 'आधिकारिक सहायता, डेटा विलोपन अनुरोध और संस्थागत सत्यापन।',
      sections: [
        {
          heading: 'पंजीकृत संस्था एवं सहायता ईमेल',
          bullets: [
            'संस्था: Veridex Shield · MSME Udyam: UDYAM-KR-04-0208033 · Startup India BHASKAR: IN-1226-9593MQ.',
            `सहायता व गोपनीयता ईमेल: ${PRIVACY_CONTACT_EMAIL}.`,
            'सक्रिय वित्तीय धोखाधड़ी के लिए तुरंत राष्ट्रीय साइबर हेल्पलाइन 1930 पर कॉल करें या cybercrime.gov.in पर शिकायत दर्ज करें।',
          ],
        },
      ],
    },
    ta: {
      badge: 'தொடர்பு & புகார் மையம்',
      title: 'Veridex Shield தொடர்பு',
      subtitle: 'அதிகாரப்பூர்வ உதவி, தரவு நீக்க கோரிக்கைகள் மற்றும் நிறுவன சரிபார்ப்பு.',
      sections: [
        {
          heading: 'பதிவு செய்யப்பட்ட நிறுவனம்',
          bullets: [
            'நிறுவனம்: Veridex Shield · MSME Udyam: UDYAM-KR-04-0208033 · Startup India BHASKAR: IN-1226-9593MQ.',
            `அதிகாரப்பூர்வ மின்னஞ்சல்: ${PRIVACY_CONTACT_EMAIL}.`,
            'அவசர நிதி மோசடிக்கு உடனடியாக 1930-க்கு அழைக்கவும் அல்லது cybercrime.gov.in-இல் புகார் அளிக்கவும்.',
          ],
        },
      ],
    },
    te: {
      badge: 'సంప్రదింపు & ఫిర్యాదు డెస్క్',
      title: 'Veridex Shield సంప్రదించండి',
      subtitle: 'అధికారిక సహాయం, డేటా తొలగింపు అభ్యర్థనలు మరియు సంస్థ ధృవీకరణ.',
      sections: [
        {
          heading: 'నమోదైన సంస్థ వివరాలు',
          bullets: [
            'సంస్థ: Veridex Shield · MSME Udyam: UDYAM-KR-04-0208033 · Startup India BHASKAR: IN-1226-9593MQ.',
            `అధికారిక ఇమెయిల్: ${PRIVACY_CONTACT_EMAIL}.`,
            'తక్షణ ఆర్థిక మోసం కోసం ముందుగా 1930 కు కాల్ చేయండి లేదా cybercrime.gov.in లో ఫిర్యాదు చేయండి.',
          ],
        },
      ],
    },
    mr: {
      badge: 'संपर्क आणि तक्रार कक्ष',
      title: 'Veridex Shield संपर्क',
      subtitle: 'अधिकृत मदत, डेटा हटवण्याची विनंती आणि संस्थात्मक पडताळणी.',
      sections: [
        {
          heading: 'नोंदणीकृत संस्था',
          bullets: [
            'संस्था: Veridex Shield · MSME Udyam: UDYAM-KR-04-0208033 · Startup India BHASKAR: IN-1226-9593MQ.',
            `अधिकृत ईमेल: ${PRIVACY_CONTACT_EMAIL}.`,
            'तात्काळ आर्थिक फसवणुकीसाठी 1930 वर कॉल करा किंवा cybercrime.gov.in वर तक्रार नोंदवा.',
          ],
        },
      ],
    },
    bn: {
      badge: 'যোগাযোগ ও অভিযোগ ডেস্ক',
      title: 'Veridex Shield যোগাযোগ',
      subtitle: 'অফিশিয়াল সহায়তা, ডেটা মুছে ফেলার অনুরোধ এবং প্রাতিষ্ঠানিক যাচাইকরণ।',
      sections: [
        {
          heading: 'নিবন্ধিত সংস্থা',
          bullets: [
            'সংস্থা: Veridex Shield · MSME Udyam: UDYAM-KR-04-0208033 · Startup India BHASKAR: IN-1226-9593MQ.',
            `অফিশিয়াল ইমেইল: ${PRIVACY_CONTACT_EMAIL}.`,
            'জরুরি আর্থিক প্রতারণার ক্ষেত্রে অবিলম্বে 1930-এ কল করুন বা cybercrime.gov.in-এ অভিযোগ করুন।',
          ],
        },
      ],
    },
  },
  disclaimer: {
    en: {
      badge: 'LEGAL DISCLAIMER',
      title: 'Forensic Triage & Legal Disclaimer',
      subtitle: 'Informational decision-support notice under Indian law (IT Act & BSA Section 63).',
      sections: [
        {
          heading: 'Scope of Automated Forensics',
          bullets: [
            'Veridex Shield provides automated multi-modal risk indicators, SHA-256 hashing, and structured complaint templates to assist citizens and investigators. It is not a law-enforcement agency, bank, or legal counsel.',
            'Verdicts reflect deterministic rules, threat feeds, and AI heuristics at scan time—always verify urgent financial or legal demands through official government or bank channels.',
            'Users remain responsible for preserving unedited original files and submitting statutory declarations (such as BSA Section 63 certificates) through authorized legal channels.',
          ],
        },
      ],
    },
    kn: {
      badge: 'ಕಾನೂನು ಹಕ್ಕು ನಿರಾಕರಣೆ',
      title: 'ಫೊರೆನ್ಸಿಕ್ ಮತ್ತು ಕಾನೂನು ಹಕ್ಕು ನಿರಾಕರಣೆ',
      subtitle: 'ಸ್ವಯಂಚಾಲಿತ ಅಪಾಯದ ಮೌಲ್ಯಮಾಪನವು ಕಾನೂನು ಸಲಹೆಯಲ್ಲ.',
      sections: [
        {
          heading: 'ಬಳಕೆಯ ವ್ಯಾಪ್ತಿ',
          bullets: [
            'Veridex Shield ಸ್ವಯಂಚಾಲಿತ ವಂಚನೆ ಪತ್ತೆ ಮತ್ತು SHA-256 ಸಾಕ್ಷ್ಯ ಸಹಾಯವನ್ನು ನೀಡುತ್ತದೆ; ಇದು ಪೊಲೀಸ್ ಅಥವಾ ಕಾನೂನು ಸಂಸ್ಥೆಯಲ್ಲ.',
            'ಯಾವುದೇ ಹಣಕಾಸು ಅಥವಾ ಕಾನೂನು ಬೇಡಿಕೆಯನ್ನು ಅಧಿಕೃತ ಬ್ಯಾಂಕ್ ಅಥವಾ 1930 ಮೂಲಕ ದೃಢೀಕರಿಸಿ.',
          ],
        },
      ],
    },
    hi: {
      badge: 'कानूनी अस्वीकरण',
      title: 'फोरेंसिक जांच एवं कानूनी अस्वीकरण',
      subtitle: 'स्वचालित जोखिम संकेतक केवल सहायता के लिए हैं, कानूनी सलाह नहीं।',
      sections: [
        {
          heading: 'उपयोग का दायरा',
          bullets: [
            'Veridex Shield स्वचालित स्कैम विश्लेषण और SHA-256 हैशिंग प्रदान करता है; यह पुलिस, बैंक या कानूनी सलाहकार नहीं है।',
            'किसी भी वित्तीय या कानूनी मांग की पुष्टि हमेशा आधिकारिक बैंक या हेल्पलाइन 1930 से करें।',
          ],
        },
      ],
    },
    ta: {
      badge: 'சட்டப்பூர்வ மறுப்பு',
      title: 'தடயவியல் மற்றும் சட்ட மறுப்பு',
      subtitle: 'தானியங்கி ஆபத்து மதிப்பீடு தகவல் உதவி மட்டுமே; சட்ட ஆலோசனை அல்ல.',
      sections: [
        {
          heading: 'பயன்பாட்டு வரம்பு',
          bullets: [
            'Veridex Shield தானியங்கி மோசடி பகுப்பாய்வு மற்றும் SHA-256 ஹாஷிங் வழங்குகிறது; இது காவல்துறை அல்லது சட்ட நிறுவனம் அல்ல.',
            'அவசர நிதி கோரிக்கைகளை அதிகாரப்பூர்வ வங்கி அல்லது 1930 மூலம் உறுதிப்படுத்தவும்.',
          ],
        },
      ],
    },
    te: {
      badge: 'చట్టపరమైన నిరాకరణ',
      title: 'ఫోరెన్సిక్ & చట్టపరమైన నిరాకరణ',
      subtitle: 'ఆటోమేటెడ్ రిస్క్ ఫలితాలు సమాచార సహాయం మాత్రమే; న్యాయ సలహా కాదు.',
      sections: [
        {
          heading: 'పరిధి',
          bullets: [
            'Veridex Shield ఆటోమేటెడ్ స్కామ్ విశ్లేషణ మరియు SHA-256 హాషింగ్ అందిస్తుంది; ఇది పోలీసు లేదా న్యాయ సంస్థ కాదు.',
            'ఆర్థిక లేదా చట్టపరమైన అభ్యర్థనలను అధికారిక బ్యాంక్ లేదా 1930 ద్వారా ధృవీకరించండి.',
          ],
        },
      ],
    },
    mr: {
      badge: 'कायदेशीर अस्वीकरण',
      title: 'फॉरेन्सिक व कायदेशीर अस्वीकरण',
      subtitle: 'स्वयंचलित धोका मूल्यांकन केवळ मदतीसाठी आहे, कायदेशीर सल्ला नाही.',
      sections: [
        {
          heading: 'वापराची मर्यादा',
          bullets: [
            'Veridex Shield स्वयंचलित फसवणूक तपासणी आणि SHA-256 हॅशिंग देते; ही पोलीस किंवा कायदेशीर संस्था नाही.',
            'आर्थिक किंवा कायदेशीर मागण्यांची खात्री नेहमी अधिकृत बँक किंवा 1930 वरून करा.',
          ],
        },
      ],
    },
    bn: {
      badge: 'আইনি দাবিত্যাগ',
      title: 'ফরেনসিক ও আইনি দাবিত্যাগ',
      subtitle: 'স্বয়ংক্রিয় ঝুঁকি বিশ্লেষণ শুধুমাত্র সহায়তার জন্য, আইনি পরামর্শ নয়।',
      sections: [
        {
          heading: 'ব্যবহারের পরিধি',
          bullets: [
            'Veridex Shield স্বয়ংক্রিয় স্ক্যাম বিশ্লেষণ ও SHA-256 হ্যাশিং প্রদান করে; এটি পুলিশ বা আইনি সংস্থা নয়।',
            'যেকোনো আর্থিক বা আইনি দাবি সর্বদা সরকারি হেল্পলাইন 1930 বা অফিসিয়াল ব্যাংকের মাধ্যমে যাচাই করুন।',
          ],
        },
      ],
    },
  },
  privacyModal: {
    en: {
      badge: 'DPDP ZERO-RETENTION POLICY',
      title: 'Privacy Policy & Data Protection',
      subtitle: 'On-device PII redaction, volatile RAM processing, and instant self-service deletion.',
      sections: [
        {
          heading: 'Zero-Leak Privacy Architecture',
          bullets: [
            'Client-side PII scrubbing masks Aadhaar, PAN, OTP, and bank account digits locally before any text leaves your browser.',
            'Uploaded screenshots, voice clips, videos, and .APK binaries are processed in volatile RAM and never stored on servers.',
            'Guest scans stay strictly in your browser session. Signed-in users can delete individual scans or wipe their entire account anytime.',
          ],
        },
      ],
    },
    kn: {
      badge: 'ಗೌಪ್ಯತಾ ನೀತಿ',
      title: 'ಗೌಪ್ಯತಾ ನೀತಿ ಮತ್ತು ಡೇಟಾ ರಕ್ಷಣೆ',
      subtitle: 'ಸಾಧನದಲ್ಲಿ PII ಮರೆಮಾಚುವಿಕೆ ಮತ್ತು ಶೂನ್ಯ-ಸಂಗ್ರಹಣೆ ವಿನ್ಯಾಸ.',
      sections: [
        {
          heading: 'ಡೇಟಾ ಸುರಕ್ಷತೆ',
          bullets: [
            'ಆಧಾರ್, ಪ್ಯಾನ್, OTP ಮತ್ತು ಬ್ಯಾಂಕ್ ಖಾತೆ ಸಂಖ್ಯೆಗಳನ್ನು ಸಾಧನದಲ್ಲಿಯೇ ಮರೆಮಾಚಲಾಗುತ್ತದೆ.',
            'ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಫೈಲ್‌ಗಳನ್ನು ತಾತ್ಕಾಲಿಕ RAM ನಲ್ಲಿ ಮಾತ್ರ ಪರಿಶೀಲಿಸಲಾಗುತ್ತದೆ; ಸರ್ವರ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗುವುದಿಲ್ಲ.',
          ],
        },
      ],
    },
    hi: {
      badge: 'गोपनीयता नीति',
      title: 'गोपनीयता नीति एवं डेटा सुरक्षा',
      subtitle: 'ऑन-डिवाइस PII मास्किंग और ज़ीरो-रिटेंशन रैम प्रोसेसिंग।',
      sections: [
        {
          heading: 'डेटा सुरक्षा सिद्धांत',
          bullets: [
            'आधार, पैन, OTP और बैंक खाता संख्या को अपलोड से पहले आपके ब्राउज़र में ही मास्क किया जाता है।',
            'अपलोड की गई फ़ाइलें केवल अस्थायी RAM में जांची जाती हैं और सर्वर पर संग्रहीत नहीं होतीं।',
          ],
        },
      ],
    },
    ta: {
      badge: 'தனியுரிமைக் கொள்கை',
      title: 'தனியுரிமைக் கொள்கை & தரவு பாதுகாப்பு',
      subtitle: 'சாதனத்திலேயே PII மறைப்பு மற்றும் பூஜ்ய-சேமிப்பு செயலாக்கம்.',
      sections: [
        {
          heading: 'தரவு பாதுகாப்பு',
          bullets: [
            'ஆதார், பான், OTP மற்றும் வங்கி கணக்கு எண்கள் பதிவேற்றத்திற்கு முன் உலாவியில் மறைக்கப்படும்.',
            'பதிவேற்றப்படும் கோப்புகள் தற்காலிக RAM-இல் மட்டுமே பரிசோதிக்கப்பட்டு அழிக்கப்படும்.',
          ],
        },
      ],
    },
    te: {
      badge: 'గోప్యతా విధానం',
      title: 'గోప్యతా విధానం & డేటా భద్రత',
      subtitle: 'ఆన్-డివైస్ PII మాస్కింగ్ మరియు జీరో-రిటెన్షన్ RAM ప్రాసెసింగ్.',
      sections: [
        {
          heading: 'డేటా రక్షణ',
          bullets: [
            'ఆధార్, పాన్, OTP మరియు బ్యాంక్ ఖాతా సంఖ్యలు అప్‌లోడ్ ముందు బ్రౌజర్‌లోనే మాస్క్ చేయబడతాయి.',
            'అప్‌లోడ్ చేసిన ఫైళ్లు తాత్కాలిక RAM లో మాత్రమే పరిశీలించబడతాయి.',
          ],
        },
      ],
    },
    mr: {
      badge: 'गोपनीयता धोरण',
      title: 'गोपनीयता धोरण आणि डेटा सुरक्षा',
      subtitle: 'ऑन-डिव्हाइस PII मास्किंग आणि झिरो-रिटेन्शन प्रक्रिया.',
      sections: [
        {
          heading: 'डेटा संरक्षण',
          bullets: [
            'आधार, पॅन, OTP आणि बँक खाते क्रमांक अपलोड होण्यापूर्वी ब्राउझरमध्ये लपवले जातात.',
            'अपलोड केलेल्या फाईल्स फक्त तात्पुरत्या RAM मध्ये तपासल्या जातात.',
          ],
        },
      ],
    },
    bn: {
      badge: 'গোপনীয়তা নীতি',
      title: 'গোপনীয়তা নীতি ও ডেটা সুরক্ষা',
      subtitle: 'অন-ডিভাইস PII মাস্কিং এবং জিরো-রিটেনশন RAM প্রসেসিং।',
      sections: [
        {
          heading: 'ডেটা সুরক্ষা',
          bullets: [
            'আধার, প্যান, OTP এবং ব্যাংক অ্যাকাউন্ট নম্বর আপলোডের আগে ব্রাউজারেই মাস্ক করা হয়।',
            'আপলোড করা ফাইল শুধুমাত্র অস্থায়ী RAM-এ যাচাই করা হয় এবং সার্ভারে সংরক্ষিত হয় না।',
          ],
        },
      ],
    },
  },
};

const MODAL_LINK_LABELS: Record<'contact' | 'disclaimer', Record<SupportedLanguage, string>> = {
  contact: {
    en: 'Contact & Grievance Desk',
    kn: 'ಸಂಪರ್ಕ ಮತ್ತು ದೂರು ಕೇಂದ್ರ',
    hi: 'संपर्क एवं शिकायत डेस्क',
    ta: 'தொடர்பு & புகார் மையம்',
    te: 'సంప్రదింపు & ఫిర్యాదు డెస్క్',
    mr: 'संपर्क व तक्रार कक्ष',
    bn: 'যোগাযোগ ও অভিযোগ ডেস্ক',
  },
  disclaimer: {
    en: 'Legal Disclaimer',
    kn: 'ಕಾನೂನು ಹಕ್ಕು ನಿರಾಕರಣೆ',
    hi: 'कानूनी अस्वीकरण',
    ta: 'சட்டப்பூர்வ மறுப்பு',
    te: 'చట్టపరమైన నిరాకరణ',
    mr: 'कायदेशीर अस्वीकरण',
    bn: 'আইনি দাবিত্যাগ',
  },
};

export const ForensicFooter: React.FC<ForensicFooterProps> = ({
  enginesOnline,
  externalTopic = null,
  onCloseExternalTopic,
  onNavigateTab,
  onOpenSampleAudit,
}) => {
  const { t, language } = useLanguage();
  const [localModal, setLocalModal] = useState<FooterLegalModalId | null>(null);

  const activeModal: FooterLegalModalId | null = externalTopic || localModal;

  const closeModal = () => {
    setLocalModal(null);
    onCloseExternalTopic?.();
  };

  useEffect(() => {
    if (!activeModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModal]);

  const modalContent: GovernanceTopicContent | null = activeModal
    ? activeModal === 'contact' || activeModal === 'disclaimer' || activeModal === 'privacyModal'
      ? EXTRA_MODAL_CONTENT[activeModal][language] || EXTRA_MODAL_CONTENT[activeModal].en
      : getGovernanceTopicContent(activeModal, language)
    : null;

  const linkCls =
    'inline-flex items-center gap-1.5 min-h-[36px] text-left text-xs text-[#141413]/70 hover:text-[#1D5FBF] transition-colors cursor-pointer';

  return (
    <>
      <footer
        data-testid="forensic-footer"
        className="no-print border-t border-[#141413]/12 bg-[#faf9f6] text-[#141413]"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-8 pb-24 md:pb-10 md:pr-44 space-y-7">
          {/* Top Editorial Status Strip */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#141413]/12">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white border border-[#141413]/15 flex items-center justify-center shrink-0">
                <VeridexLogo variant="mark" size={24} />
              </div>
              <span className="font-mono text-xs sm:text-sm font-bold tracking-wider text-[#141413]">
                {t('footer.brandBanner')}
              </span>
              <span className="rounded-md border border-[#1D5FBF]/25 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#1D5FBF]">
                v0.2
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span
                data-testid="footer-engine-pill"
                className={`rounded-md border px-2.5 py-1 font-semibold ${
                  enginesOnline
                    ? 'border-[#0F6B45]/30 bg-emerald-50 text-[#0F6B45]'
                    : 'border-[#1D5FBF]/30 bg-white text-[#1D5FBF]'
                }`}
              >
                {enginesOnline ? t('footer.engineOnline') : t('footer.engineStandby')}
              </span>
              <span className="rounded-md border border-[#141413]/12 bg-white px-2.5 py-1 text-[#141413]/70">
                {t('footer.ephemeralPipeline')}
              </span>
            </div>
          </div>

          {/* 3-Column Forensic Directory */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-7">
            {/* Column 1: Platform Modules */}
            <div className="space-y-2.5">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#141413]">
                {t('footer.colPlatform')}
              </h3>
              <ul className="space-y-1">
                <li>
                  <button type="button" onClick={() => onNavigateTab('analyzer')} className={linkCls}>
                    {t('footer.linkScanner')}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigateTab('social')} className={linkCls}>
                    {t('footer.linkSocial')}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigateTab('matrix')} className={linkCls}>
                    {t('footer.linkMatrix')}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigateTab('pipeline3d')} className={linkCls}>
                    {t('footer.linkPipeline')}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigateTab('history')} className={linkCls}>
                    {t('nav.history')}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onOpenSampleAudit} className={linkCls}>
                    {t('footer.linkSampleAudit')}
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 2: National Helplines & Methodology */}
            <div className="space-y-2.5">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#141413]">
                {t('footer.colMethodology')}
              </h3>
              <ul className="space-y-1">
                <li>
                  <a href="tel:1930" className={linkCls}>
                    <PhoneCall className="w-3.5 h-3.5 text-[#1D5FBF] shrink-0" aria-hidden="true" />
                    <span>National Cyber Helpline: 1930</span>
                  </a>
                </li>
                <li>
                  <a
                    href={sanitizeSafeHref('https://sancharsaathi.gov.in/sfc/')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkCls}
                  >
                    <span>Sanchar Saathi Chakshu</span>
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a
                    href={sanitizeSafeHref('https://cybercrime.gov.in/')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkCls}
                  >
                    <span>cybercrime.gov.in</span>
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLocalModal('methodology')}
                    className={linkCls}
                  >
                    {t('footer.linkMethodology')}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLocalModal('zeroRetention')}
                    className={linkCls}
                  >
                    {t('footer.linkZeroRetention')}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLocalModal('helpline1930')}
                    className={linkCls}
                  >
                    {t('footer.linkHelpline1930')}
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 3: Legal, Governance & Contact */}
            <div className="space-y-2.5">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#141413]">
                {t('footer.colKnowledge')}
              </h3>
              <ul className="space-y-1">
                <li>
                  <button
                    type="button"
                    data-testid="footer-legal-about"
                    onClick={() => setLocalModal('about')}
                    className={linkCls}
                  >
                    {t('footer.linkAbout')}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    data-testid="footer-legal-contact"
                    onClick={() => setLocalModal('contact')}
                    className={linkCls}
                  >
                    {MODAL_LINK_LABELS.contact[language] || MODAL_LINK_LABELS.contact.en}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    data-testid="footer-legal-privacy"
                    onClick={() => setLocalModal('privacyModal')}
                    className={linkCls}
                  >
                    {t('footer.privacyPolicy')}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    data-testid="footer-legal-terms"
                    onClick={() => setLocalModal('terms')}
                    className={linkCls}
                  >
                    {t('footer.linkTerms')}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    data-testid="footer-legal-disclaimer"
                    onClick={() => setLocalModal('disclaimer')}
                    className={linkCls}
                  >
                    {MODAL_LINK_LABELS.disclaimer[language] || MODAL_LINK_LABELS.disclaimer.en}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLocalModal('fieldGuide')}
                    className={linkCls}
                  >
                    {t('footer.linkFieldGuide')}
                  </button>
                </li>
              </ul>
            </div>
          </div>

          {/* Official Entity Verification Bar (MSME Udyam & Startup India BHASKAR) */}
          <div
            data-testid="footer-entity-verification"
            className="rounded-xl border border-[#141413]/12 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <Award className="w-4 h-4 text-[#1D5FBF] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span className="font-mono text-[11px] sm:text-xs font-semibold text-[#141413] tracking-wide break-words">
                {ENTITY_VERIFICATION_LINE}
              </span>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#141413]/60 shrink-0">
              VERIFIED INDIAN ENTITY
            </span>
          </div>

          {/* Helplines & Creator Attribution */}
          <div className="border-t border-[#141413]/10 pt-4 space-y-2 text-xs text-[#141413]/70">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                {t('footer.helpline')} <strong className="font-mono text-[#141413]">1930</strong> ·{' '}
                {t('footer.teleManas')} <strong className="font-mono text-[#141413]">14416</strong>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{t('footer.keepOriginals')}</span>
                <span className="text-[#141413]/30" aria-hidden="true">
                  ·
                </span>
                <span className="font-semibold text-[#141413]">{t('footer.builtBy')}</span>
              </div>
            </div>

            <p className="text-[11px] text-[#141413]/68 leading-relaxed">
              <span className="font-semibold text-[#141413]">{t('footer.aboutTitle')}</span>{' '}
              {t('footer.aboutBody')}
            </p>
          </div>
        </div>
      </footer>

      {/* Localized Legal & Governance Modal */}
      {activeModal && modalContent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={modalContent.title}
          data-testid="footer-legal-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#141413]/45 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-[#141413]/15 bg-[#faf9f6] shadow-2xl overflow-hidden my-auto text-[#141413]">
            <div className="flex items-start justify-between gap-4 border-b border-[#141413]/12 bg-white px-5 sm:px-6 py-4">
              <div className="space-y-1 min-w-0">
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-wider text-[#1D5FBF]">
                  <VeridexLogo variant="mono" size={14} className="text-[#1D5FBF]" />
                  <span>{modalContent.badge}</span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-[#141413]">
                  {modalContent.title}
                </h2>
                <p className="text-xs text-[#141413]/68 leading-relaxed">{modalContent.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close legal modal"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#141413]/15 bg-[#faf9f6] text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] shrink-0 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="max-h-[66vh] overflow-y-auto p-5 sm:p-6 space-y-5">
              {modalContent.sections.map((sec, idx) => (
                <section key={idx} className="space-y-2.5">
                  <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#141413]">
                    {sec.heading}
                  </h3>
                  <ul className="space-y-2">
                    {sec.bullets.map((b, bIdx) => (
                      <li
                        key={bIdx}
                        className="flex items-start gap-2.5 rounded-xl border border-[#141413]/12 bg-white px-3.5 py-2.5 text-xs text-[#141413]/85 leading-relaxed"
                      >
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-[#1D5FBF] mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="break-words">{b}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}

              {activeModal === 'contact' && (
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <a
                    href={buildDataDeletionMailto(null)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#1D5FBF]/35 bg-white px-4 py-2 text-xs font-semibold text-[#1D5FBF] hover:bg-[#1D5FBF]/8 transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Email {PRIVACY_CONTACT_EMAIL}</span>
                  </a>
                  <a
                    href="tel:1930"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#B3122F] px-4 py-2 text-xs font-bold text-white hover:bg-[#961028] transition-colors"
                  >
                    <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Call 1930 Helpline</span>
                  </a>
                </div>
              )}

              {activeModal === 'privacyModal' && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      closeModal();
                      onNavigateTab('privacy');
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#1D5FBF]/35 bg-white px-4 py-2 text-xs font-semibold text-[#1D5FBF] hover:bg-[#1D5FBF]/8 transition-colors"
                  >
                    <span>Open Full Privacy Policy Page (/privacy)</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#141413]/12 bg-white px-5 sm:px-6 py-3 text-[11px] text-[#141413]/65">
              <span className="font-mono break-words">{ENTITY_VERIFICATION_LINE}</span>
              <button
                type="button"
                data-testid="footer-legal-modal-close"
                onClick={closeModal}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#141413] px-4 py-2 text-xs font-bold text-[#faf9f6] hover:bg-[#2a2a28] transition-colors shrink-0"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
