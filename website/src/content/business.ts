// The only place for facts about the business that are not text: change a number here and it changes everywhere.

export const BUSINESS = {
  name: 'ElHassan Services',
  arabicName: 'خدمات الحسن',
  site: 'https://elhassanservices.com',
  phone: '+9613601360',
  phoneShown: '+961 3 601 360',
  email: 'contact@elhassanservices.com',
  /** Our own pages on other sites, for example on Google Maps or Instagram. None yet. */
  profiles: [] as readonly string[],
} as const;

/** The four services, in the order they appear everywhere. The word is also the address of the page and the name of the icon. */
export const SERVICES = ['solar', 'electrical', 'networks', 'software'] as const;
export type Service = (typeof SERVICES)[number];

/** Photos of real jobs, in the order of the page: the names of the files in src/assets/jobs. */
export const JOBS = ['roof', 'battery', 'hallway', 'basement', 'breakers', 'corner', 'terminals'] as const;
export type Job = (typeof JOBS)[number];

/** Opens WhatsApp with the first message already written. */
export const whatsapp = (message: string) =>
  `https://wa.me/${BUSINESS.phone.slice(1)}?text=${encodeURIComponent(message)}`;
