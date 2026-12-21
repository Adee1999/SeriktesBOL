import { AppSettings, Category, MaterialPrice, TemplateItem } from '../types';

type PreviewMotif =
  | 'snowflake'
  | 'kids-winter'
  | 'sun'
  | 'book'
  | 'math'
  | 'tulip'
  | 'board'
  | 'star';

function makeSvgPreview(
  bgStart: string,
  bgEnd: string,
  accent: string,
  badge: string,
  headline: string,
  subline: string,
  motif: PreviewMotif
): string {
  const motifs: Record<PreviewMotif, string> = {
    snowflake: `
      <circle cx="96" cy="86" r="42" fill="#ffffff" fill-opacity="0.14"/>
      <path d="M96 52 V120 M62 86 H130 M72 62 L120 110 M120 62 L72 110" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.95"/>
      <circle cx="548" cy="322" r="48" fill="${accent}" fill-opacity="0.22"/>
      <path d="M548 286 V358 M512 322 H584 M523 297 L573 347 M573 297 L523 347" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.9"/>
      <polygon points="530,115 505,165 555,165" fill="#16a34a" opacity="0.9"/>
      <polygon points="530,85 510,130 550,130" fill="#22c55e" opacity="0.95"/>
      <circle cx="530" cy="80" r="6" fill="${accent}"/>
    `,
    'kids-winter': `
      <circle cx="530" cy="96" r="44" fill="${accent}" fill-opacity="0.25"/>
      <circle cx="530" cy="96" r="24" fill="#ffffff" fill-opacity="0.9"/>
      <circle cx="530" cy="66" r="16" fill="#ffffff" fill-opacity="0.95"/>
      <path d="M518 76 H542" stroke="#dc2626" stroke-width="5" stroke-linecap="round"/>
      <circle cx="90" cy="320" r="16" fill="#ffffff" fill-opacity="0.3"/>
      <circle cx="136" cy="336" r="10" fill="#ffffff" fill-opacity="0.25"/>
      <circle cx="566" cy="316" r="14" fill="#ffffff" fill-opacity="0.3"/>
    `,
    sun: `
      <circle cx="524" cy="108" r="44" fill="${accent}" opacity="0.95"/>
      <g stroke="${accent}" stroke-width="4" stroke-linecap="round" opacity="0.85">
        <line x1="524" y1="46" x2="524" y2="58"/>
        <line x1="524" y1="158" x2="524" y2="170"/>
        <line x1="462" y1="108" x2="474" y2="108"/>
        <line x1="574" y1="108" x2="586" y2="108"/>
        <line x1="480" y1="64" x2="489" y2="73"/>
        <line x1="559" y1="143" x2="568" y2="152"/>
        <line x1="568" y1="64" x2="559" y2="73"/>
        <line x1="489" y1="143" x2="480" y2="152"/>
      </g>
      <path d="M448 176 Q524 148 598 176" stroke="${accent}" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M42 326 H598" stroke="${accent}" stroke-width="6" stroke-dasharray="18 10" stroke-linecap="round" opacity="0.9"/>
    `,
    book: `
      <rect x="460" y="62" width="128" height="94" rx="12" fill="#ffffff" fill-opacity="0.18"/>
      <path d="M524 76 V142 M478 86 H514 M534 86 H570 M478 106 H514 M534 106 H570 M478 126 H514 M534 126 H570" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
      <path d="M60 326 Q180 300 320 326 T580 326" stroke="${accent}" stroke-width="4" fill="none" opacity="0.7"/>
    `,
    math: `
      <polygon points="535,64 585,148 485,148" fill="none" stroke="${accent}" stroke-width="4" opacity="0.9"/>
      <circle cx="512" cy="112" r="24" fill="none" stroke="#ffffff" stroke-width="3.5" opacity="0.8"/>
      <text x="86" y="340" font-family="monospace" font-size="28" font-weight="700" fill="${accent}" opacity="0.85">a² + b² = c²</text>
      <text x="480" y="340" font-family="monospace" font-size="28" font-weight="700" fill="#ffffff" opacity="0.65">π ≈ 3.14</text>
    `,
    tulip: `
      <g transform="translate(88, 290)">
        <path d="M0 54 V12" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>
        <path d="M0 24 C-22 8 -22 -18 0 -10 C22 -18 22 8 0 24 Z" fill="#fef08a"/>
        <path d="M0 44 C-16 34 -22 20 -8 18" stroke="#bbf7d0" stroke-width="4" fill="none" stroke-linecap="round"/>
      </g>
      <g transform="translate(534, 98)">
        <path d="M0 54 V12" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>
        <path d="M0 24 C-22 8 -22 -18 0 -10 C22 -18 22 8 0 24 Z" fill="#fef08a"/>
      </g>
      <path d="M56 350 Q160 326 264 350 T472 350 T584 350" stroke="${accent}" stroke-width="4" fill="none" opacity="0.8"/>
    `,
    board: `
      <rect x="52" y="250" width="164" height="106" rx="10" fill="#ffffff" fill-opacity="0.95"/>
      <rect x="238" y="250" width="164" height="106" rx="10" fill="#ffffff" fill-opacity="0.95"/>
      <rect x="424" y="250" width="164" height="106" rx="10" fill="#ffffff" fill-opacity="0.95"/>
      <rect x="68" y="266" width="132" height="14" rx="5" fill="${bgEnd}" opacity="0.85"/>
      <rect x="254" y="266" width="132" height="14" rx="5" fill="${bgEnd}" opacity="0.85"/>
      <rect x="440" y="266" width="132" height="14" rx="5" fill="${bgEnd}" opacity="0.85"/>
      <rect x="68" y="292" width="132" height="48" rx="6" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="2"/>
      <rect x="254" y="292" width="132" height="48" rx="6" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="2"/>
      <rect x="440" y="292" width="132" height="48" rx="6" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="2"/>
    `,
    star: `
      <circle cx="536" cy="96" r="42" fill="${accent}" fill-opacity="0.24"/>
      <polygon points="536,64 545,86 568,88 550,103 556,126 536,113 516,126 522,103 504,88 527,86" fill="${accent}"/>
      <rect x="64" y="266" width="112" height="82" rx="10" fill="#ffffff" fill-opacity="0.2" stroke="#ffffff" stroke-opacity="0.5" stroke-width="2"/>
      <rect x="196" y="266" width="112" height="82" rx="10" fill="#ffffff" fill-opacity="0.2" stroke="#ffffff" stroke-opacity="0.5" stroke-width="2"/>
      <rect x="328" y="266" width="112" height="82" rx="10" fill="#ffffff" fill-opacity="0.2" stroke="#ffffff" stroke-opacity="0.5" stroke-width="2"/>
      <rect x="460" y="266" width="112" height="82" rx="10" fill="#ffffff" fill-opacity="0.2" stroke="#ffffff" stroke-opacity="0.5" stroke-width="2"/>
    `,
  };

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="640" height="400">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bgStart}"/>
          <stop offset="100%" stop-color="${bgEnd}"/>
        </linearGradient>
      </defs>
      <rect width="640" height="400" rx="16" fill="url(#bg)"/>
      <rect x="18" y="18" width="604" height="364" rx="12" fill="none" stroke="#ffffff" stroke-opacity="0.32" stroke-width="3"/>
      ${motifs[motif]}
      <rect x="44" y="42" width="236" height="40" rx="8" fill="#ffffff" fill-opacity="0.96"/>
      <text x="162" y="68" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="800" fill="${bgEnd}">${badge}</text>
      <text x="320" y="176" text-anchor="middle" font-family="Arial, sans-serif" font-size="34" font-weight="800" fill="#ffffff">${headline}</text>
      <text x="320" y="216" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" font-weight="600" fill="#f8fafc">${subline}</text>
    </svg>
  `.trim();

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'new-year', name: 'Жаңа жыл' },
  { id: 'independence', name: 'Тәуелсіздік күні' },
  { id: 'week', name: 'Апталық' },
  { id: 'nauryz', name: 'Наурыз' },
  { id: 'corners', name: 'Бұрыштар' },
  { id: 'other', name: 'Басқа' },
];

export const DEFAULT_MATERIALS: MaterialPrice[] = [
  {
    id: 'banner',
    name: 'Баннер',
    description: 'Берік баннер матасы',
    pricePerSqm: 2000,
    pricingType: 'sqm',
  },
  {
    id: 'vinyl',
    name: 'Винил',
    description: 'Өздігінен жабысатын плёнка',
    pricePerSqm: 2500,
    pricingType: 'sqm',
  },
  {
    id: 'stand',
    name: 'Стенд',
    description: 'ПВХ негіздегі ақпараттық стенд',
    pricePerSqm: 5000,
    pricingType: 'sqm',
  },
  {
    id: 'maket',
    name: 'Макет',
    description: 'Қатты ПВХ пішінді макет',
    pricePerSqm: 7500,
    pricingType: 'sqm',
  },
  {
    id: 'maket3d',
    name: 'Күрделі 3D макет',
    description: 'Көлемді күрделі 3D конструкция',
    pricePerSqm: 12000,
    pricingType: 'sqm',
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  companyName: 'SeriktesBol',
  phoneDisplay: '+7 (705) 982-92-73 Ердаулет',
  whatsappNumber: '77059829273',
};

export const DEFAULT_TEMPLATES: TemplateItem[] = [
  {
    id: 'tpl-101',
    code: '101',
    title: 'Жаңа жыл құтты болсын! (Шырша мен қар)',
    categoryId: 'new-year',
    imageUrl: makeSvgPreview(
      '#1d4ed8',
      '#1e3a8a',
      '#fde047',
      'ЖАҢА ЖЫЛ',
      'Жаңа жыл құтты болсын!',
      'Мектеп пен балабақша залына арналған баннер',
      'snowflake'
    ),
  },
  {
    id: 'tpl-102',
    code: '102',
    title: 'Жаңа жылдық ертеңгілік (Балабақшаға арналған)',
    categoryId: 'new-year',
    imageUrl: makeSvgPreview(
      '#0284c7',
      '#0369a1',
      '#fef08a',
      'ЖАҢА ЖЫЛ',
      'Қош келдің, Жаңа жыл!',
      'Балабақша мен бастауыш сыныпқа арналған баннер',
      'kids-winter'
    ),
  },
  {
    id: 'tpl-103',
    code: '103',
    title: '16 Желтоқсан — Тәуелсіздік күні!',
    categoryId: 'independence',
    imageUrl: makeSvgPreview(
      '#0ea5e9',
      '#0369a1',
      '#facc15',
      '16 ЖЕЛТОҚСАН',
      'Тәуелсіздік күні құтты болсын!',
      'Мемлекеттік мерекеге арналған салтанатты баннер',
      'sun'
    ),
  },
  {
    id: 'tpl-104',
    code: '104',
    title: 'Қазақ тілі мен әдебиеті апталығы',
    categoryId: 'week',
    imageUrl: makeSvgPreview(
      '#0f766e',
      '#115e59',
      '#fde68a',
      'АПТАЛЫҚ',
      'Қазақ тілі апталығы',
      'Пән апталығын ашуға және безендіруге арналған',
      'book'
    ),
  },
  {
    id: 'tpl-105',
    code: '105',
    title: 'Математика және информатика апталығы',
    categoryId: 'week',
    imageUrl: makeSvgPreview(
      '#4338ca',
      '#312e81',
      '#93c5fd',
      'ҒЫЛЫМ АПТАЛЫҒЫ',
      'Математика апталығы',
      'Мектептегі математика және информатика апталығы',
      'math'
    ),
  },
  {
    id: 'tpl-106',
    code: '106',
    title: 'Наурыз мейрамы — Ұлыстың ұлы күні!',
    categoryId: 'nauryz',
    imageUrl: makeSvgPreview(
      '#15803d',
      '#166534',
      '#fde047',
      'НАУРЫЗ МЕЙРАМЫ',
      'Қош келдің, Әз-Наурыз!',
      'Ұлттық ою-өрнекті мерекелік баннер',
      'tulip'
    ),
  },
  {
    id: 'tpl-107',
    code: '107',
    title: 'Сынып бұрышы (қалташалары бар стенд)',
    categoryId: 'corners',
    imageUrl: makeSvgPreview(
      '#b45309',
      '#92400e',
      '#fde68a',
      'БҰРЫШТАР',
      'Біздің сынып бұрышы',
      'Сабақ кестесі, туған күндер, сынып белсенділері',
      'board'
    ),
  },
  {
    id: 'tpl-108',
    code: '108',
    title: 'Мектеп мақтаныштары — Құрмет тақтасы',
    categoryId: 'other',
    imageUrl: makeSvgPreview(
      '#be123c',
      '#881337',
      '#fde047',
      'ҚҰРМЕТ ТАҚТАСЫ',
      'Біздің мақтанышымыз',
      'Үздік оқушылар мен жеңімпаздарға арналған стенд',
      'star'
    ),
  },
];
