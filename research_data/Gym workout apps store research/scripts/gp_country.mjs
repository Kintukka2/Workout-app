// gp_country.mjs — derive a developer's COUNTRY (only) from the public address shown on a Google Play listing.
//
// The listing's address string is read from the raw cache, reduced to a country name + ISO 3166-1 alpha-2
// code, and nothing else is kept: no street, city, postal code or e-mail ever reaches the derived datasets.

const REGION_NAMES = new Intl.DisplayNames(['en'], { type: 'region' });

// All ISO alpha-2 codes that Intl knows a name for.
const ISO = [];
for (let a = 65; a <= 90; a++) {
  for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a) + String.fromCharCode(b);
    let name;
    try { name = REGION_NAMES.of(code); } catch { name = null; }
    if (name && name !== code && !/^Unknown/i.test(name)) ISO.push([code, name]);
  }
}
const EXCLUDE = new Set(['EU', 'EZ', 'UN', 'XA', 'XB', 'ZZ', 'QO', 'AC', 'CP', 'DG', 'EA', 'IC', 'TA', 'XK']);

// Preferred display names (short, common English forms).
const DISPLAY = { HK: 'Hong Kong', MO: 'Macao', TR: 'Türkiye', CZ: 'Czechia', KR: 'South Korea', RU: 'Russia', VN: 'Vietnam', US: 'United States', GB: 'United Kingdom', AE: 'United Arab Emirates', BA: 'Bosnia and Herzegovina', MM: 'Myanmar', PS: 'Palestine', CI: "Côte d'Ivoire", XK: 'Kosovo' };

const ALIASES = {
  US: ['usa', 'u.s.a.', 'u.s.', 'us', 'united states of america', 'estados unidos', 'vereinigte staaten', 'états-unis', '美国', '美國', 'アメリカ合衆国', '미국'],
  GB: ['uk', 'u.k.', 'great britain', 'england', 'scotland', 'wales', 'northern ireland', 'united kingdom of great britain and northern ireland', 'vereinigtes königreich', 'reino unido', 'royaume-uni', '英国', '英國'],
  HK: ['hong kong', 'hong kong sar', 'hong kong sar china', 'hongkong', 'hk', '香港', '中國香港', '中国香港', '香港特別行政區'],
  MO: ['macau', 'macao', 'macao sar china', '澳門', '澳门'],
  CN: ['china', 'p.r. china', 'pr china', "people's republic of china", 'prc', 'mainland china', '中国', '中國', '中华人民共和国'],
  TW: ['taiwan', 'taiwan (r.o.c.)', 'taiwan r.o.c.', 'taiwan, province of china', '台灣', '臺灣', '台湾', '中華民國'],
  KR: ['south korea', 'korea', 'republic of korea', 'korea, republic of', 'korea (south)', '대한민국', '한국', '韩国', '韓国'],
  JP: ['japan', '日本', '일본'],
  PS: ['palestine', 'state of palestine', 'palestinian territories'],
  TR: ['turkey', 'türkiye', 'turkiye', 'türkiye cumhuriyeti'],
  CZ: ['czech republic', 'czechia', 'česká republika', 'česko'],
  RU: ['russia', 'russian federation', 'россия', 'российская федерация'],
  UA: ['ukraine', 'україна', 'украина'],
  BY: ['belarus', 'беларусь'],
  VN: ['vietnam', 'viet nam', 'việt nam'],
  NL: ['netherlands', 'the netherlands', 'nederland', 'holland'],
  DE: ['germany', 'deutschland', 'alemania', 'allemagne'],
  ES: ['spain', 'españa', 'espana'],
  FR: ['france', 'frankreich'],
  IT: ['italy', 'italia'],
  PT: ['portugal'],
  BR: ['brazil', 'brasil'],
  MX: ['mexico', 'méxico'],
  AT: ['austria', 'österreich'],
  CH: ['switzerland', 'schweiz', 'suisse', 'svizzera'],
  BE: ['belgium', 'belgië', 'belgique'],
  SE: ['sweden', 'sverige'],
  NO: ['norway', 'norge'],
  DK: ['denmark', 'danmark'],
  FI: ['finland', 'suomi'],
  PL: ['poland', 'polska'],
  GR: ['greece', 'ελλάδα', 'hellas'],
  AE: ['uae', 'u.a.e.', 'united arab emirates', 'dubai'],
  SA: ['saudi arabia', 'ksa', 'kingdom of saudi arabia'],
  IL: ['israel', 'ישראל'],
  IN: ['india', 'bharat', 'भारत'],
  TH: ['thailand', 'ประเทศไทย', 'ไทย'],
  ID: ['indonesia'],
  PH: ['philippines', 'the philippines'],
  IE: ['ireland', 'republic of ireland', 'éire'],
  NZ: ['new zealand', 'aotearoa'],
  LU: ['luxembourg', 'luxemburg'],
  CY: ['cyprus', 'κύπρος'],
  BG: ['bulgaria', 'българия'],
  RS: ['serbia', 'србија', 'srbija'],
  RO: ['romania', 'românia'],
  HU: ['hungary', 'magyarország'],
  LT: ['lithuania', 'lietuva'],
  LV: ['latvia', 'latvija'],
  EE: ['estonia', 'eesti'],
  SK: ['slovakia', 'slovensko', 'slovak republic'],
  SI: ['slovenia', 'slovenija'],
  HR: ['croatia', 'hrvatska'],
  EG: ['egypt', 'مصر'],
  MA: ['morocco', 'maroc'],
  ZA: ['south africa', 'rsa'],
  AR: ['argentina'],
  CO: ['colombia'],
  CL: ['chile'],
  PE: ['peru', 'perú'],
  AM: ['armenia', 'հայաստան'],
  GE: ['georgia (country)', 'sakartvelo', 'საქართველო'],
  KZ: ['kazakhstan', 'қазақстан', 'казахстан'],
  UZ: ['uzbekistan', "o'zbekiston", 'oʻzbekiston'],
  MD: ['moldova', 'republic of moldova'],
  MK: ['north macedonia', 'macedonia'],
  BA: ['bosnia and herzegovina', 'bosnia & herzegovina', 'bosnia'],
  SG: ['singapore', 'republic of singapore'],
  MY: ['malaysia'],
  PK: ['pakistan'],
  BD: ['bangladesh'],
  LK: ['sri lanka'],
  NP: ['nepal'],
  IR: ['iran', 'islamic republic of iran'],
  CA: ['canada'],
  AU: ['australia']
};

const nameByCode = new Map();
const lookup = new Map(); // normalised alias -> ISO code
const norm = (s) => String(s).toLowerCase().normalize('NFKC').replace(/[.]/g, '').replace(/\s+/g, ' ').trim();

for (const [code, name] of ISO) {
  if (EXCLUDE.has(code)) continue;
  nameByCode.set(code, DISPLAY[code] || name);
  lookup.set(norm(name), code);
}
for (const [code, list] of Object.entries(ALIASES)) for (const a of list) lookup.set(norm(a), code);
// "Georgia" is ambiguous (US state vs country). It is only accepted as the country when it is the last address
// part; a US address normally ends with "United States", so the state never reaches that test.

// Two-letter tokens are only trusted for these unambiguous forms.
const SAFE_SHORT = new Set(['usa', 'uk', 'uae', 'us', 'hk', 'prc', 'ksa', 'rsa']);

// Aliases that may be searched anywhere in the string (long enough / non-Latin to be unambiguous).
const SEARCHABLE = [...lookup.keys()].filter((a) => a.length >= 5 || /[^\u0000-\u024f]/.test(a)).filter((a) => !['georgia', 'jersey', 'guinea', 'niger', 'chad', 'dominica', 'oman', 'mali', 'india'].includes(a)).sort((a, b) => b.length - a.length);

function stripNoise(part) {
  return part
    .replace(/邮政编码[:：]?\s*\d*/g, ' ')
    .replace(/\b[A-Z]{0,3}[- ]?\d[\d\- ]{2,}\b/g, ' ') // postal codes such as 048619, 94105-1234, D-10115
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchPart(part) {
  const ok = (t) => t.length > 3 || SAFE_SHORT.has(t) || /[^\u0000-\u024f]/.test(t); // short Latin tokens are ambiguous
  const raw = norm(part);
  if (lookup.has(raw) && ok(raw)) return lookup.get(raw);
  const s = norm(stripNoise(part));
  if (s && lookup.has(s) && ok(s)) return lookup.get(s);
  return null;
}

/**
 * @param {string|null|undefined} address  public listing address (multi-line or comma separated)
 * @returns {{iso2:string,name:string,basis:string}|null}
 */
export function countryFromAddress(address) {
  if (!address) return null;
  const parts = String(address).split(/[\n,，、]/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return null;
  const out = (code, basis) => ({ iso2: code, name: nameByCode.get(code) || code, basis });

  // 1. last part (the normal position of the country in the listing address)
  let code = matchPart(parts[parts.length - 1]);
  if (code) return out(code, 'last_part');
  // 2. first part (East-Asian address order puts the country first)
  code = matchPart(parts[0]);
  if (code) return out(code, 'first_part');
  // 3. any other part, scanning from the end
  for (let i = parts.length - 2; i >= 1; i--) {
    code = matchPart(parts[i]);
    if (code) return out(code, 'inner_part');
  }
  // 4. country name embedded in the first or last part (e.g. "대한민국 16677 경기도 ...", "1234 Luxembourg")
  for (const part of [parts[parts.length - 1], parts[0]]) {
    const p = ` ${norm(part)} `;
    for (const alias of SEARCHABLE) {
      const latin = /^[\u0000-\u024f]+$/.test(alias);
      const hit = latin ? new RegExp(`(^|[^a-z\u00c0-\u024f])${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z\u00c0-\u024f]|$)`).test(p) : p.includes(alias);
      if (hit) return out(lookup.get(alias), 'embedded');
    }
  }
  // 5. US state abbreviation + ZIP at the end ("Austin, TX 78701")
  if (/\b(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)\s+\d{5}(-\d{4})?\s*$/.test(parts[parts.length - 1])) return out('US', 'us_state_zip');
  // 6. German postal code + major city when the listing omits the country ("80331 München")
  if (/^\d{5}\s+(münchen|berlin|hamburg|köln|frankfurt|stuttgart|düsseldorf)\b/i.test(parts[parts.length - 1])) return out('DE', 'de_postcode_city');
  return null;
}

export function countryName(iso2) {
  return nameByCode.get(iso2) || iso2;
}

// Listing fields that hold contact details. They are dropped from the raw cache once the country is derived.
export const CONTACT_FIELDS = ['developerEmail', 'developerAddress', 'developerLegalEmail', 'developerLegalAddress', 'developerLegalPhoneNumber'];

/**
 * Data minimisation for a scraper `app()` result: keep `developerCountry` ({iso2, name, basis} or null) and
 * remove street address, e-mail and phone fields. Idempotent.
 */
export function minimiseContact(data) {
  if (!data || Object.prototype.hasOwnProperty.call(data, 'developerCountry')) return data;
  const c = countryFromAddress(data.developerLegalAddress || data.developerAddress);
  const out = { ...data, developerCountry: c ? { iso2: c.iso2, name: c.name, basis: c.basis } : null };
  for (const f of CONTACT_FIELDS) delete out[f];
  return out;
}
