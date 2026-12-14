import type { SourceItem } from '../types/simulator';

export const defaultSources: SourceItem[] = [
  {
    id: 'dsns',
    name: 'Державна служба України з надзвичайних ситуацій (ДСНС)',
    url: 'https://dsns.gov.ua/',
    urlLabel: 'dsns.gov.ua',
    secondaryUrl: 'https://nmc.dsns.gov.ua/',
    secondaryUrlLabel: 'nmc.dsns.gov.ua',
    description:
      'Алгоритми дій при хімічній аварії, радіаційній небезпеці та правила герметизації приміщень. Навчально-методичні матеріали — на порталі nmc.dsns.gov.ua.',
  },
  {
    id: 'dovidka',
    name: 'Dovidka.info (Центр стратегічних комунікацій)',
    url: 'https://dovidka.info/',
    urlLabel: 'dovidka.info',
    description:
      'Сучасні структуровані інструкції для цивільних: «Що робити при хімічній атаці/аварії», «Радіаційна небезпека», «Домедична допомога».',
  },
  {
    id: 'moz',
    name: "Міністерство охорони здоров'я України (МОЗ)",
    url: 'https://moz.gov.ua/',
    urlLabel: 'moz.gov.ua',
    description:
      'Протокол йодної профілактики: дозування калію йодиду, протипоказання для осіб 40+ років, заборона профілактичного прийому «про всяк випадок».',
  },
  {
    id: 'uatom',
    name: 'UATOM (Український вебсайт з питань ядерної безпеки та радіаційного захисту)',
    url: 'https://www.uatom.org/',
    urlLabel: 'uatom.org',
    description:
      'Норми радіаційної безпеки (НРБУ-97) та правила поведінки в зоні радіаційного забруднення.',
  },
  {
    id: 'tccc',
    name: 'TCCC / Домедична допомога в Україні',
    url: 'https://tccc.org.ua/',
    urlLabel: 'tccc.org.ua',
    description:
      'Актуальний протокол MARCH (Massive hemorrhage, Airway, Respiration, Circulation, Hypothermia).',
  },
];
