import type { TFunction } from 'i18next';

const STATUS_KEYS: Record<string, string> = {
  all: 'all',
  pending: 'pending',
  pending_review: 'pending_review',
  scheduled: 'scheduled',
  confirmed: 'confirmed',
  delivered: 'delivered',
  inspected: 'inspected',
  completed: 'completed',
  cancelled: 'cancelled',
  approved: 'approved',
  rejected: 'rejected',
  paid: 'paid',
  active: 'active',
  inactive: 'inactive',
  suspended: 'suspended',
  received: 'received',
  failed: 'failed',
  growing: 'growing',
  harvested: 'harvested',
  sold: 'sold',
  credit: 'credit',
  debit: 'debit',
  available: 'available_status',
  full: 'full',
  maintenance: 'maintenance',
  overdue: 'overdue',
  unassigned: 'unassigned',
};

const ROLE_KEYS: Record<string, string> = {
  super_admin: 'role_super_admin',
  admin: 'role_admin',
  manager: 'role_manager',
  farmer: 'role_farmer',
};

const CATEGORY_KEYS: Record<string, string> = {
  seed_purchase: 'seed_purchase',
  grain_sale: 'grain_sale',
  billing: 'billing',
  other: 'other',
  farm_visit: 'farm_visit',
  bank_change_request: 'bank_requests',
  booking_slot: 'booking_slot',
  transaction: 'transaction',
};

export function translateStatus(t: TFunction, status?: string | null): string {
  if (!status) return t('unknown', 'Unknown');
  const norm = String(status).trim().toLowerCase();
  const key = STATUS_KEYS[norm];
  if (key) return t(key, status.replace(/_/g, ' '));
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function translateRole(t: TFunction, role?: string | null): string {
  if (!role) return t('role_manager', 'Manager');
  const norm = String(role).trim().toLowerCase();
  const key = ROLE_KEYS[norm];
  return key ? t(key, role) : role;
}

export function translateCategory(t: TFunction, category?: string | null): string {
  if (!category) return t('other', 'Other');
  const norm = String(category).trim().toLowerCase();
  const key = CATEGORY_KEYS[norm];
  if (key) return t(key, category.replace(/_/g, ' '));
  return category.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getIntlLocale(lang?: string | null): string {
  if (lang === 'te') return 'te-IN-u-nu-latn';
  if (lang === 'hi') return 'hi-IN-u-nu-latn';
  return 'en-IN';
}

export function formatLocalizedDate(
  input: string | number | Date | null | undefined,
  lang?: string | null,
  options: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' }
): string {
  if (!input) return '-';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  return d.toLocaleDateString(getIntlLocale(lang), options);
}

export function formatLocalizedDateTime(
  input: string | number | Date | null | undefined,
  lang?: string | null,
  options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }
): string {
  if (!input) return '-';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  return d.toLocaleString(getIntlLocale(lang), options);
}

export function formatAsciiNumber(value: unknown, options?: Intl.NumberFormatOptions): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '0';
  return num.toLocaleString('en-IN', options);
}

export const localizeStatus = translateStatus;
export const localizeCategory = translateCategory;

const CROP_TRANSLATIONS: Record<string, { te: string; hi: string }> = {
  rice: { te: 'వరి', hi: 'चावल' },
  paddy: { te: 'వరి', hi: 'धान' },
  'paddy / rice': { te: 'వరి / బియ్యం', hi: 'धान / चावल' },
  cotton: { te: 'పత్తి', hi: 'कपास' },
  'cotton (kapus)': { te: 'పత్తి (కపాస్)', hi: 'कपास' },
  maize: { te: 'మొక్కజొన్న', hi: 'मक्का' },
  groundnut: { te: 'వేరుశనగ', hi: 'मूंगफली' },
  'groundnut (pods)': { te: 'వేరుశనగ (కాయలు)', hi: 'मूंगफली (फली)' },
  sugarcane: { te: 'చెరకు', hi: 'गन्ना' },
  wheat: { te: 'గోధుమ', hi: 'गेहूँ' },
  chilli: { te: 'మిరప', hi: 'मिर्च' },
  chili: { te: 'మిరప', hi: 'मिर्च' },
  pulses: { te: 'పప్పుధాన్యాలు', hi: 'दालें' },
  pules: { te: 'పప్పుధాన్యాలు', hi: 'दालें' },
  turmeric: { te: 'పసుపు', hi: 'हल्दी' },
  bajra: { te: 'సజ్జలు', hi: 'बाजरा' },
  barley: { te: 'బార్లీ', hi: 'जौ' },
  standard: { te: 'సాధారణ', hi: 'मानक' },
};

const API_VALUE_TRANSLATIONS: Record<string, { te: string; hi: string }> = {
  'field photo': { te: 'పొలం ఫోటో', hi: 'खेत की फोटो' },
  unassigned: { te: 'కేటాయించలేదు', hi: 'आवंटित नहीं' },
  'crop not specified': { te: 'పంట పేర్కొనబడలేదు', hi: 'फसल निर्दिष्ट नहीं' },
  'seed purchase': { te: 'విత్తన కొనుగోలు', hi: 'बीज खरीद' },
  'grain sale': { te: 'ధాన్యం అమ్మకం', hi: 'अनाज बिक्री' },
  'system': { te: 'సిస్టమ్', hi: 'सिस्टम' },
  'warehouse': { te: 'గిడ్డంగి', hi: 'गोदाम' },
};

const KNOWN_PROPER_NAMES: Record<string, { te: string; hi: string }> = {
  shichan: { te: 'షిచాన్', hi: 'शिचान' },
  dev: { te: 'దేవ్', hi: 'देव' },
  john: { te: 'జాన్', hi: 'जॉन' },
  raju: { te: 'రాజు', hi: 'राजू' },
  abhi: { te: 'అభి', hi: 'अभि' },
  abhishek: { te: 'అభిషేక్', hi: 'अभिषेक' },
  prasad: { te: 'ప్రసాద్', hi: 'प्रसाद' },
  kalluru: { te: 'కల్లూరు', hi: 'कल्लूरू' },
  kurnool: { te: 'కర్నూలు', hi: 'कर्नूल' },
  guntur: { te: 'గుంటూరు', hi: 'गुंटूर' },
  hyderabad: { te: 'హైదరాబాద్', hi: 'हैदराबाद' },
  kakinada: { te: 'కాకినాడ', hi: 'काकीनाडा' },
  sri: { te: 'శ్రీ', hi: 'श्री' },
  siva: { te: 'శివ', hi: 'शिव' },
  sai: { te: 'సాయి', hi: 'साई' },
  seeds: { te: 'సీడ్స్', hi: 'सीड्स' },
};

const ROLE_WORD_MAP: Record<string, { te: string; hi: string }> = {
  manager: { te: 'మేనేజర్', hi: 'प्रबंधक' },
  admin: { te: 'అడ్మిన్', hi: 'एडमिन' },
  'super admin': { te: 'సూపర్ అడ్మిన్', hi: 'सुपर एडमिन' },
  farmer: { te: 'రైతు', hi: 'किसान' },
};

function isExactIdentifier(token: string): boolean {
  const s = token.trim();
  if (!s) return true;
  if (/^M\d+$/i.test(s)) return true;
  if (/^#[0-9a-f-]+$/i.test(s)) return true;
  if (/^(SP|GS|BK|INV|TX|FV)-/i.test(s)) return true;
  if (/^[0-9+\-()\s./:]+$/.test(s)) return true;
  if (s.includes('@') || /^https?:\/\//i.test(s)) return true;
  if (/^QA[-_ ]/i.test(s) || /^PM[-_ ]/i.test(s)) return true;
  return false;
}

function transliterateWord(word: string, lang: 'te' | 'hi'): string {
  const clean = word.trim();
  if (!clean || isExactIdentifier(clean)) return word;
  const known = KNOWN_PROPER_NAMES[clean.toLowerCase()];
  if (known) return known[lang];

  const vFull = lang === 'te'
    ? { aa: 'ఆ', a: 'అ', ii: 'ఈ', ee: 'ఈ', i: 'ఇ', uu: 'ఊ', oo: 'ఊ', u: 'ఉ', e: 'ఎ', o: 'ఒ', ai: 'ఐ', au: 'ఔ' }
    : { aa: 'आ', a: 'अ', ii: 'ई', ee: 'ई', i: 'इ', uu: 'ऊ', oo: 'ऊ', u: 'उ', e: 'ए', o: 'ओ', ai: 'ऐ', au: 'औ' };
  const vMatra = lang === 'te'
    ? { aa: 'ా', a: '', ii: 'ీ', ee: 'ీ', i: 'ి', uu: 'ూ', oo: 'ూ', u: 'ు', e: 'ె', o: 'ొ', ai: 'ై', au: 'ౌ' }
    : { aa: 'ा', a: '', ii: 'ी', ee: 'ी', i: 'ि', uu: 'ू', oo: 'ू', u: 'ु', e: 'े', o: 'ो', ai: 'ै', au: 'ौ' };
  const virama = lang === 'te' ? '్' : '्';
  const cons: Record<string, string> = lang === 'te'
    ? {
        kh: 'ఖ', gh: 'ఘ', ch: 'చ', jh: 'ఝ', th: 'థ', dh: 'ధ', ph: 'ఫ', bh: 'భ', sh: 'ష', zh: 'జ',
        k: 'క', g: 'గ', c: 'క', j: 'జ', t: 'ట', d: 'డ', n: 'న', p: 'ప', b: 'బ', m: 'మ',
        y: 'య', r: 'ర', l: 'ల', v: 'వ', w: 'వ', s: 'స', h: 'హ', f: 'ఫ', z: 'జ', q: 'క', x: 'క్స',
      }
    : {
        kh: 'ख', gh: 'घ', ch: 'च', jh: 'झ', th: 'थ', dh: 'ध', ph: 'फ', bh: 'भ', sh: 'श', zh: 'झ',
        k: 'क', g: 'ग', c: 'क', j: 'ज', t: 'ट', d: 'ड', n: 'न', p: 'प', b: 'ब', m: 'म',
        y: 'य', r: 'र', l: 'ल', v: 'व', w: 'व', s: 'स', h: 'ह', f: 'फ', z: 'ज़', q: 'क', x: 'क्स',
      };

  const lower = clean.toLowerCase();
  let i = 0;
  let out = '';
  let prevWasCons = false;

  while (i < lower.length) {
    const two = lower.slice(i, i + 2);
    const one = lower[i];
    if (two in cons) {
      if (prevWasCons) out += virama;
      out += cons[two];
      prevWasCons = true;
      i += 2;
      continue;
    }
    if (two in vMatra) {
      out += prevWasCons ? (vMatra as any)[two] : (vFull as any)[two];
      prevWasCons = false;
      i += 2;
      continue;
    }
    if (one in cons) {
      if (prevWasCons) out += virama;
      out += cons[one];
      prevWasCons = true;
      i += 1;
      continue;
    }
    if (one in vMatra) {
      out += prevWasCons ? (vMatra as any)[one] : (vFull as any)[one];
      prevWasCons = false;
      i += 1;
      continue;
    }
    out += clean[i];
    prevWasCons = false;
    i += 1;
  }
  return out;
}

export function localizeName(value?: string | null, language?: string | null): string {
  if (!value) return '';
  const lang = language === 'te' || language === 'hi' ? language : 'en';
  if (lang === 'en') return value;
  const raw = String(value).trim();
  if (!raw || isExactIdentifier(raw)) return raw;

  const lower = raw.toLowerCase();
  if (lower in ROLE_WORD_MAP) return ROLE_WORD_MAP[lower][lang];
  if (lower in KNOWN_PROPER_NAMES) return KNOWN_PROPER_NAMES[lower][lang];

  return raw
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part) || isExactIdentifier(part)) return part;
      const pLower = part.toLowerCase();
      if (pLower in ROLE_WORD_MAP) return ROLE_WORD_MAP[pLower][lang];
      if (pLower in KNOWN_PROPER_NAMES) return KNOWN_PROPER_NAMES[pLower][lang];
      return transliterateWord(part, lang);
    })
    .join('');
}

const ADDRESS_TERMS: Record<string, { te: string; hi: string }> = {
  village: { te: 'గ్రామం', hi: 'गाँव' },
  district: { te: 'జిల్లా', hi: 'ज़िला' },
  mandal: { te: 'మండలం', hi: 'मंडल' },
  state: { te: 'రాష్ట్రం', hi: 'राज्य' },
  road: { te: 'రోడ్', hi: 'रोड' },
  hub: { te: 'హబ్', hi: 'हब' },
  ap: { te: 'ఆంధ్రప్రదేశ్', hi: 'आंध्र प्रदेश' },
  ts: { te: 'తెలంగాణ', hi: 'तेलंगाना' },
};

export function localizeAddress(value?: string | null, language?: string | null): string {
  if (!value) return '';
  const lang = language === 'te' || language === 'hi' ? language : 'en';
  if (lang === 'en') return value;
  return String(value)
    .split(/([,\s]+)/)
    .map((part) => {
      if (/^[,\s]+$/.test(part) || isExactIdentifier(part)) return part;
      const lower = part.toLowerCase();
      if (lower in ADDRESS_TERMS) return ADDRESS_TERMS[lower][lang];
      if (lower in KNOWN_PROPER_NAMES) return KNOWN_PROPER_NAMES[lower][lang];
      return transliterateWord(part, lang);
    })
    .join('');
}

export function localizeApiValue(t: TFunction, value?: string | null, language?: string | null): string {
  if (value == null) return '';
  const raw = String(value).trim();
  if (!raw) return '';
  const lang = language === 'te' || language === 'hi' ? language : 'en';
  if (lang === 'en') return raw;

  const lower = raw.toLowerCase();
  if (lower in API_VALUE_TRANSLATIONS) return API_VALUE_TRANSLATIONS[lower][lang];
  if (lower in CROP_TRANSLATIONS) return CROP_TRANSLATIONS[lower][lang];

  const cropIdMatch = raw.match(/^Crop\s+(#[0-9a-zA-Z-]+)$/i);
  if (cropIdMatch) {
    return `${t('crop_label', 'Crop')} ${cropIdMatch[1]}`;
  }
  const monthMatch = raw.match(/^Month\s+(\d+)$/i);
  if (monthMatch) {
    return `${t('month', 'Month')} ${monthMatch[1]}`;
  }
  const photoMatch = raw.match(/^(\d+)\s+photos?$/i);
  if (photoMatch) {
    const count = Number(photoMatch[1]);
    return `${count} ${count === 1 ? t('photo_singular', 'photo') : t('photos_plural', 'photos')}`;
  }
  return raw;
}

export function formatLocalizedTime(
  input: string | number | Date | null | undefined,
  lang?: string | null
): string {
  if (!input) return '-';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  return d.toLocaleTimeString(getIntlLocale(lang), { hour: '2-digit', minute: '2-digit' });
}

export function formatLocalizedNumber(
  value: unknown,
  lang?: string | null,
  options?: Intl.NumberFormatOptions
): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '0';
  return num.toLocaleString(getIntlLocale(lang), options);
}

export function formatLocalizedCurrency(value: unknown, lang?: string | null): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '₹0';
  return `₹${num.toLocaleString(getIntlLocale(lang))}`;
}

const dynamicTextCache = new Map<string, { text: string; translated: boolean; unavailable: boolean; original: string }>();

export function translateDynamicText(
  value?: string | null,
  recordId?: string | number | null,
  language?: string | null
): { text: string; translated: boolean; unavailable: boolean; original: string } {
  const original = String(value ?? '').trim();
  const lang = language === 'te' || language === 'hi' ? language : 'en';
  if (!original || lang === 'en') {
    return { text: original, translated: false, unavailable: false, original };
  }
  const cacheKey = `${lang}:${recordId ?? 'anon'}:${original}`;
  const cached = dynamicTextCache.get(cacheKey);
  if (cached) return cached;

  const lower = original.toLowerCase();
  let result: { text: string; translated: boolean; unavailable: boolean; original: string };
  if (lower in API_VALUE_TRANSLATIONS) {
    result = { text: API_VALUE_TRANSLATIONS[lower][lang], translated: true, unavailable: false, original };
  } else if (lower in CROP_TRANSLATIONS) {
    result = { text: CROP_TRANSLATIONS[lower][lang], translated: true, unavailable: false, original };
  } else {
    const unavailableMsg = lang === 'te' ? 'అనువాదం అందుబాటులో లేదు' : 'अनुवाद उपलब्ध नहीं है';
    result = { text: unavailableMsg, translated: false, unavailable: true, original };
  }
  dynamicTextCache.set(cacheKey, result);
  return result;
}
