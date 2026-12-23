import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, ShieldAlert } from 'lucide-react';
import type { SupportedLanguage } from '../data/veridexData';
import type { ScamTaxonomyId } from '../utils/scamEngine';
import { useLanguage } from '../contexts/LanguageContext';

interface ScamRewindPlayerProps {
  scamId: ScamTaxonomyId;
  language: SupportedLanguage;
  tone?: 'dark' | 'casefile';
}

type RewindSteps = [
  { label: string; detail: string },
  { label: string; detail: string },
  { label: string; detail: string },
];

const REWIND_SCRIPTS: Record<Exclude<ScamTaxonomyId, 'benign_communication'>, Partial<Record<SupportedLanguage, RewindSteps>> & { en: RewindSteps }> = {
  upi_phishing_bank_fraud: {
    en: [
      { label: 'Fake Bank Login Opens', detail: 'Lookalike page asks for Card, CVV, or UPI PIN.' },
      { label: 'OTP / AutoPay Stolen', detail: 'Scammer captures OTP or approves an AutoPay mandate.' },
      { label: 'Account Drained in Seconds', detail: 'Unauthorized UPI transfers sweep funds to mule accounts.' },
    ],
    kn: [
      { label: 'ನಕಲಿ ಬ್ಯಾಂಕ್ ಪುಟ ತೆರೆಯುತ್ತದೆ', detail: 'ನಿಮ್ಮ ಕಾರ್ಡ್, CVV ಅಥವಾ UPI ಪಿನ್ ಕೇಳುತ್ತದೆ.' },
      { label: 'OTP / ಆಟೋಪೇ ಕಳ್ಳತನ', detail: 'ವಂಚಕರು OTP ಪಡೆದು AutoPay ಅನುಮತಿ ಪಡೆಯುತ್ತಾರೆ.' },
      { label: 'ಕ್ಷಿಪ್ರವಾಗಿ ಹಣ ಕಡಿತ', detail: 'ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಹಣ ನಕಲಿ ಖಾತೆಗೆ ವರ್ಗಾವಣೆಗೊಳ್ಳುತ್ತದೆ.' },
    ],
    hi: [
      { label: 'नकली बैंक पेज खुलता है', detail: 'दिखने में असली जैसा पेज कार्ड, CVV या UPI पिन मांगता है।' },
      { label: 'OTP / AutoPay चोरी', detail: 'ठग OTP चुराते हैं या गुप्त AutoPay मैंडेट चालू करते हैं।' },
      { label: 'कुछ सेकंड में खाता खाली', detail: 'म्यूल खातों में तुरंत UPI से पैसे ट्रांसफर हो जाते हैं।' },
    ],
    ta: [
      { label: 'போலி வங்கி பக்கம் திறக்கும்', detail: 'கார்டு, CVV அல்லது UPI பின் கேட்கப்படும்.' },
      { label: 'OTP / AutoPay திருட்டு', detail: 'மோசடியாளர் OTP அல்லது AutoPay அனுமதியை பெறுவார்.' },
      { label: 'நொடிகளில் பணம் திருடப்படும்', detail: 'கணக்கிலிருந்து பணம் உடனே மாற்றப்படும்.' },
    ],
    te: [
      { label: 'నకిలీ బ్యాంక్ పేజీ ఓపెన్ అవుతుంది', detail: 'కార్డు, CVV లేదా UPI పిన్ అడుగుతుంది.' },
      { label: 'OTP / AutoPay దొంగతనం', detail: 'మోసగాడు OTP తీసుకొని AutoPay ఆన్ చేస్తాడు.' },
      { label: 'సెకన్లలో ఖాతా ఖాళీ', detail: 'డబ్బు వెంటనే నకిలీ ఖాతాలకు బదిలీ అవుతుంది.' },
    ],
    mr: [
      { label: 'बनावट बँक पेज उघडते', detail: 'कार्ड, CVV किंवा UPI पिन मागितला जातो.' },
      { label: 'OTP / AutoPay चोरी', detail: 'फसवणूक करणारा OTP किंवा AutoPay परवानगी घेतो.' },
      { label: 'काही सेकंदांत पैसे गायब', detail: 'खात्यातून रक्कम म्यूल खात्यात पाठवली जाते.' },
    ],
    bn: [
      { label: 'ভুয়া ব্যাংক পেজ খোলে', detail: 'কার্ড, CVV বা UPI পিন চাওয়া হয়।' },
      { label: 'OTP / AutoPay চুরি', detail: 'প্রতারক OTP হাতিয়ে AutoPay চালু করে নেয়।' },
      { label: 'কয়েক সেকেন্ডে অ্যাকাউন্ট খালি', detail: 'টাকা মুহূর্তেই প্রতারকের অ্যাকাউন্টে চলে যায়।' },
    ],
  },
  voice_clone_digital_arrest: {
    en: [
      { label: 'Fake Officer Panic Call', detail: 'Claim of seized parcel or Aadhaar used to spark fear.' },
      { label: 'Fake Video Interrogation', detail: 'Caller demands secrecy and shows a fake warrant.' },
      { label: 'Forced "Verification" Transfer', detail: 'Victim coerced into transferring life savings to clear name.' },
    ],
    kn: [
      { label: 'ನಕಲಿ ಪೊಲೀಸ್ / CBI ಕರೆ', detail: 'ನಿಮ್ಮ ಆಧಾರ್ ಮೇಲೆ ಅಪರಾಧ ಪ್ರಕರಣ ಇದೆ ಎಂದು ಭಯ ಹುಟ್ಟಿಸುತ್ತಾರೆ.' },
      { label: 'ನಕಲಿ ವೀಡಿಯೊ ವಿಚಾರಣೆ', detail: 'ಯಾರಿಗೂ ಹೇಳದಂತೆ ಬೆದರಿಸಿ ನಕಲಿ ವಾರಂಟ್ ತೋರಿಸುತ್ತಾರೆ.' },
      { label: 'ಬಲವಂತದ ಹಣ ವರ್ಗಾವಣೆ', detail: 'ಪರಿಶೀಲನೆ ಹೆಸರಿನಲ್ಲಿ ನಿಮ್ಮ ಹಣವನ್ನು ವರ್ಗಾಯಿಸಿಕೊಳ್ಳುತ್ತಾರೆ.' },
    ],
    hi: [
      { label: 'नकली अधिकारी की धमकी कॉल', detail: 'पार्सल या आधार केस के नाम पर डर पैदा किया जाता है।' },
      { label: 'नकली वीडियो पूछताछ', detail: 'परिवार को न बताने की शर्त और नकली वारंट दिखाया जाता है।' },
      { label: 'जांच के नाम पर पैसे ट्रांसफर', detail: 'डर दिखाकर पूरी बचत ट्रांसफर करवाई जाती है।' },
    ],
    ta: [
      { label: 'போலி போலீஸ் / CBI அழைப்பு', detail: 'ஆதார் அல்லது பார்சல் பெயரில் பயம் காட்டுவார்கள்.' },
      { label: 'போலி வீடியோ விசாரணை', detail: 'யாரிடமும் சொல்லக்கூடாது என மிரட்டி போலி வாரண்ட் காட்டுவார்கள்.' },
      { label: 'கட்டாய பணப் பரிமாற்றம்', detail: 'விசாரணை என்ற பெயரில் பணத்தை திருடுவார்கள்.' },
    ],
    te: [
      { label: 'నకిలీ పోలీస్ / CBI కాల్', detail: 'ఆధార్ లేదా పార్శిల్ పేరుతో భయం సృష్టిస్తారు.' },
      { label: 'నకిలీ వీడియో విచారణ', detail: 'ఎవరికీ చెప్పవద్దని బెదిరించి నకిలీ వారెంట్ చూపిస్తారు.' },
      { label: 'బలవంతంగా డబ్బు బదిలీ', detail: 'వెరిఫికేషన్ పేరుతో డబ్బు దోచుకుంటారు.' },
    ],
    mr: [
      { label: 'बनावट पोलिस / CBI कॉल', detail: 'आधार किंवा पार्सल केसचे नाव सांगून भीती घातली जाते.' },
      { label: 'बनावट व्हिडिओ चौकशी', detail: 'कोणालाही न सांगण्याची धमकी देऊन बनावट वॉरंट दाखवले जाते.' },
      { label: 'तपासणीच्या नावाखाली पैसे उकळणे', detail: 'भीतीने सर्व बचत पाठवायला भाग पाडले जाते.' },
    ],
    bn: [
      { label: 'ভুয়া পুলিশ / CBI কল', detail: 'আধার বা পার্সেলের ভয় দেখিয়ে আতঙ্ক তৈরি করা হয়।' },
      { label: 'ভুয়া ভিডিও জিজ্ঞাসাবাদ', detail: 'কাউকে না বলার হুমকি ও নকল ওয়ারেন্ট দেখানো হয়।' },
      { label: 'যাচাইয়ের নামে টাকা আদায়', detail: 'ভয় দেখিয়ে সমস্ত সঞ্চয় ট্রান্সফার করানো হয়।' },
    ],
  },
  fake_loan_apk: {
    en: [
      { label: 'Sideloaded .APK Installed', detail: 'Bypasses Play Store security warnings under cashback bait.' },
      { label: 'SMS & Contacts Harvested', detail: 'App reads banking OTPs, gallery, and full contact list.' },
      { label: 'Auto-Forwarding & Extortion', detail: 'Forwards OTPs silently or blackmails contacts with fake loans.' },
    ],
    kn: [
      { label: 'ನಕಲಿ .APK ಇನ್‌ಸ್ಟಾಲ್', detail: 'Play Store ಹೊರಗಿನ ಆಪ್ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಲು ಹೇಳುತ್ತದೆ.' },
      { label: 'SMS ಮತ್ತು ಕಾಂಟ್ಯಾಕ್ಟ್ ಕಳ್ಳತನ', detail: 'ನಿಮ್ಮ ಬ್ಯಾಂಕ್ OTP, ಗ್ಯಾಲರಿ ಮತ್ತು ನಂಬರ್‌ಗಳನ್ನು ಕದಿಯುತ್ತದೆ.' },
      { label: 'ಹಣ ಮತ್ತು ಬ್ಲ್ಯಾಕ್‌ಮೇಲ್', detail: 'ಗುಪ್ತವಾಗಿ OTP ಕಳಿಸಿ ಖಾತೆ ದೋಚುತ್ತದೆ ಅಥವಾ ಬೆದರಿಸುತ್ತದೆ.' },
    ],
    hi: [
      { label: 'नकली .APK इंस्टॉल होता है', detail: 'ऑफर के लालच में Play Store से बाहर का ऐप डाउनलोड होता है।' },
      { label: 'SMS व कॉन्टैक्ट्स चोरी', detail: 'ऐप चुपचाप बैंक OTP, फोटो और कॉन्टैक्ट नंबर चुरा लेता है।' },
      { label: 'OTP लीक व ब्लैकमेल', detail: 'पैसे कटते हैं या कॉन्टैक्ट्स को भेजकर ब्लैकमेल किया जाता है।' },
    ],
    ta: [
      { label: 'போலி .APK நிறுவப்படும்', detail: 'Play Store-க்கு வெளியே ஆப் நிறுவச் சொல்கிறது.' },
      { label: 'SMS & தொடர்புகள் திருட்டு', detail: 'வங்கி OTP, படங்கள் மற்றும் எண்களைத் திருடுகிறது.' },
      { label: 'மிரட்டல் & பண இழப்பு', detail: 'OTP-ஐ அனுப்பி பணத்தை எடுக்கிறது.' },
    ],
    te: [
      { label: 'నకిలీ .APK ఇన్‌స్టాల్', detail: 'Play Store బయట యాప్ ఇన్‌స్టాల్ చేయిస్తుంది.' },
      { label: 'SMS & కాంటాక్ట్స్ దొంగతనం', detail: 'బ్యాంక్ OTPలు, ఫోటోలు మరియు నంబర్లు దొంగిలిస్తుంది.' },
      { label: 'బ్లాక్‌మెయిల్ & డబ్బు నష్టం', detail: 'రహస్యంగా OTP పంపి డబ్బు కాజేస్తుంది.' },
    ],
    mr: [
      { label: 'बनावट .APK इन्स्टॉल होते', detail: 'Play Store बाहेरून धोकादायक अ‍ॅप बसवले जाते.' },
      { label: 'SMS आणि संपर्क चोरी', detail: 'बँक OTP, गॅलरी आणि सर्व संपर्क क्रमांक चोरले जातात.' },
      { label: 'बँक चोरी व ब्लॅकमेल', detail: 'लपून OTP पाठवून पैसे काढले जातात.' },
    ],
    bn: [
      { label: 'ভুয়া .APK ইনস্টল', detail: 'Play Store-এর বাইরে থেকে ক্ষতিকর অ্যাপ ইনস্টল হয়।' },
      { label: 'SMS ও কনট্যাক্ট চুরি', detail: 'ব্যাংক OTP, ছবি এবং কনট্যাক্ট লিস্ট চুরি করে।' },
      { label: 'টাকা চুরি ও ব্ল্যাকমেইল', detail: 'গোপনে OTP পাঠিয়ে অ্যাকাউন্ট থেকে টাকা তোলে।' },
    ],
  },
  viral_whatsapp_referral: {
    en: [
      { label: 'Reward Page Appears', detail: 'Promises ₹2,000 cashback and fakes "claimed" comments.' },
      { label: '10-Group Forward Loop', detail: 'Forces you to spam friends so more victims trust the link.' },
      { label: 'Phishing / Malware Redirect', detail: 'Final step pushes a credential form or malicious .APK.' },
    ],
    kn: [
      { label: 'ನಕಲಿ ಬಹುಮಾನ ಪುಟ', detail: '₹2,000 ಕ್ಯಾಶ್‌ಬ್ಯಾಕ್ ಸಿಕ್ಕಿದೆ ಎಂದು ನಕಲಿ ಕಾಮೆಂಟ್ ತೋರಿಸುತ್ತದೆ.' },
      { label: '10 ಗ್ರೂಪ್‌ಗೆ ಫಾರ್ವರ್ಡ್ ಬಲೆ', detail: 'ನಿಮ್ಮ ಸ್ನೇಹಿತರನ್ನು ನಂಬಿಸಲು ಲಿಂಕ್ ಹಂಚುವಂತೆ ಒತ್ತಾಯಿಸುತ್ತದೆ.' },
      { label: 'ಡೇಟಾ ಅಥವಾ .APK ದಾಳಿ', detail: 'ಕೊನೆಯಲ್ಲಿ ಬ್ಯಾಂಕ್ ಮಾಹಿತಿ ಅಥವಾ ಅಪಾಯಕಾರಿ .APK ಡೌನ್‌ಲೋಡ್ ಮಾಡಿಸುತ್ತದೆ.' },
    ],
    hi: [
      { label: 'फर्जी इनाम पेज खुलता है', detail: '₹2,000 कैशबैक का लालच और नकली कमेंट दिखते हैं।' },
      { label: '10 ग्रुप में फॉरवर्ड लूप', detail: 'आपके दोस्तों को फंसाने के लिए शेयर करने को मजबूर करता है।' },
      { label: 'फ़िशिंग या .APK हमला', detail: 'आखिरी चरण में लॉगिन चोरी या खतरनाक .APK डाउनलोड होता है।' },
    ],
  },
  account_takeover_ghostpairing: {
    en: [
      { label: '6-Digit Code / QR Lure', detail: 'Asks for your verification code or scans "group join" QR.' },
      { label: 'Ghost Device Linked', detail: 'Attacker silently attaches their browser to your WhatsApp.' },
      { label: 'Contacts Scammed in Your Name', detail: 'Messages your friends asking for urgent UPI loans.' },
    ],
  },
  deepfake_sextortion: {
    en: [
      { label: 'Public Photo Harvested', detail: 'AI tools morph profile photos into fake explicit media.' },
      { label: 'Threats & Countdown Fear', detail: 'Threatens to send fakes to family within 10 minutes.' },
      { label: 'Endless Extortion Cycle', detail: 'Paying once triggers repeated demands unless blocked.' },
    ],
  },
  fake_ecommerce_crypto_task: {
    en: [
      { label: 'Micro-Payout Hook', detail: 'Pays ₹150 initially to build false trust in Telegram tasks.' },
      { label: 'Prepaid VIP Deposit Trap', detail: 'Demands ₹10,000–₹1,00,000 for "higher commission tiers".' },
      { label: 'Withdrawal Frozen', detail: 'Account locked citing "tax fee" before scammers vanish.' },
    ],
  },
  social_impersonation_clone: {
    en: [
      { label: 'Profile Cloned Identically', detail: 'Copies your name, DP, and bio onto a near-identical ID.' },
      { label: 'Mass Friend Requests Sent', detail: 'Follows your contacts while blocking your real account.' },
      { label: 'Emergency UPI Begging', detail: 'DMs friends claiming a hospital crisis and sharing a scam UPI.' },
    ],
  },
};

export const ScamRewindPlayer: React.FC<ScamRewindPlayerProps> = ({
  scamId,
  language,
  tone = 'casefile',
}) => {
  const { t } = useLanguage();
  const isLight = tone === 'casefile' || tone === 'dark';
  const [stageIndex, setStageIndex] = useState<0 | 1 | 2>(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsedMs, setElapsedMs] = useState(0);

  const isBenign = scamId === 'benign_communication';
  const pack = isBenign
    ? REWIND_SCRIPTS.upi_phishing_bank_fraud
    : REWIND_SCRIPTS[scamId] || REWIND_SCRIPTS.upi_phishing_bank_fraud;
  const steps: RewindSteps = pack[language] || pack.en;

  useEffect(() => {
    if (isBenign) return;
    setStageIndex(0);
    setElapsedMs(0);
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setIsPlaying(!reducedMotion);
  }, [isBenign, scamId, language]);

  useEffect(() => {
    if (isBenign || !isPlaying) return;
    const totalDuration = 10000;
    const interval = window.setInterval(() => {
      setElapsedMs((prev) => {
        const next = prev + 100;
        if (next >= totalDuration) {
          setStageIndex(2);
          setIsPlaying(false);
          return totalDuration;
        }
        if (next < 3300) setStageIndex(0);
        else if (next < 6600) setStageIndex(1);
        else setStageIndex(2);
        return next;
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [isBenign, isPlaying]);

  if (isBenign) return null;

  const handleRestart = () => {
    setElapsedMs(0);
    setStageIndex(0);
    setIsPlaying(true);
  };

  const progressPct = Math.min(100, Math.round((elapsedMs / 10000) * 100));

  return (
    <div
      data-tone={isLight ? 'light' : 'light'}
      className="rounded-xl border border-[#141413]/14 bg-white p-3.5 sm:p-4 space-y-3 text-[#141413]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#B3122F]">
          <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t('rewind.title')}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono text-[11px] tabular-nums whitespace-nowrap mr-1 text-[#141413]/65">
            {(elapsedMs / 1000).toFixed(1)}s / 10.0s
          </span>
          <button
            type="button"
            onClick={() => {
              if (elapsedMs >= 10000) handleRestart();
              else setIsPlaying((p) => !p);
            }}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#141413]/18 bg-[#faf9f6] px-2.5 py-1 text-[11px] font-semibold text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] whitespace-nowrap"
          >
            {isPlaying ? <Pause className="w-3 h-3" aria-hidden="true" /> : <Play className="w-3 h-3" aria-hidden="true" />}
            <span>{isPlaying ? t('rewind.pause') : t('rewind.play')}</span>
          </button>
          <button
            type="button"
            onClick={handleRestart}
            aria-label={t('rewind.replay')}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#141413]/18 bg-[#faf9f6] px-2.5 py-1 text-[11px] font-semibold text-[#141413]/75 hover:border-[#1D5FBF] hover:text-[#141413]"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 10s Playback Bar */}
      <div className="h-1.5 w-full rounded-full overflow-hidden bg-[#f2f0ea]">
        <div
          className="h-full rounded-full transition-all duration-100 bg-[#B3122F]"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* 3-Stage Attack Chain */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {steps.map((step, idx) => {
          const active = stageIndex === idx;
          const passed = stageIndex > idx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStageIndex(idx as 0 | 1 | 2);
                setElapsedMs(idx === 0 ? 1000 : idx === 1 ? 4500 : 8500);
              }}
              className={`text-left border p-3 transition-colors rounded-xl ${
                active
                  ? 'border-[#B3122F] bg-[#B3122F]/6'
                  : passed
                    ? 'border-[#8A5A00]/30 bg-[#8A5A00]/6'
                    : 'border-[#141413]/12 bg-[#faf9f6] hover:border-[#141413]/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono font-bold uppercase tracking-wider">
                <span
                  className={
                    active
                      ? 'text-[#B3122F]'
                      : passed
                        ? 'text-[#8A5A00]'
                        : 'text-[#141413]/60'
                  }
                >
                  {t('rewind.stepPrefix', { n: idx + 1 })}
                </span>
                <span className="text-[#141413]/60 tabular-nums">
                  {idx === 0 ? '0–3s' : idx === 1 ? '4–6s' : '7–10s'}
                </span>
              </div>
              <div className="text-xs font-bold mt-1 text-[#141413]">
                {step.label}
              </div>
              <p className="text-[11px] leading-snug mt-1 text-[#141413]/75">
                {step.detail}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
