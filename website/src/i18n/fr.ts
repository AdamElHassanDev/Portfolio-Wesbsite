import type { Messages } from './messages.ts';

// French sets a space before : ; ? ! and inside « ». It is always a non-breaking one, so that no line starts with a sign.
export const fr: Messages = {
  meta: {
    title: 'ElHassan Services : solaire, électricité, réseaux, logiciels',
    description:
      'Installations solaires, câblage de maisons, internet et Wi-Fi, logiciels sur mesure. Au Liban-Nord et dans tout le pays. Écrivez-nous sur WhatsApp.',
  },
  skip: 'Aller au contenu',
  header: {
    home: 'ElHassan Services, accueil',
    services: 'Services',
    theme: 'Thème',
    themes: { system: 'Système', light: 'Clair', dark: 'Sombre' },
    language: 'Langue',
  },
  actions: {
    whatsapp: 'Écrire sur WhatsApp',
    call: 'Appeler',
    email: 'Envoyer un e-mail',
    next: (name) => `Suite\u00A0: ${name}`,
    stop: 'Arrêter l’animation',
    move: 'Relancer l’animation',
  },
  message: 'Bonjour, j’ai une question.',
  open: {
    title: 'Le soleil se couche. La lumière reste.',
    text: 'Solaire, électricité, réseaux et logiciels. Au Liban-Nord et dans tout le pays.',
    scroll: 'Faites défiler vers le bas',
    swipe: 'Glissez vers le haut',
    picture:
      'Au crépuscule, une maison éclairée dans les collines du Liban-Nord. Derrière elle brille l’enseigne ElHassan Services.',
  },
  needs: 'Écrivez-nous si…',
  services: {
    solar: {
      name: 'Solaire',
      sentence: 'Panneaux, onduleurs hybrides et batteries lithium, pour maisons et petites entreprises.',
      needs: [
        'le courant est coupé tous les jours',
        'le générateur vous coûte trop cher',
        'votre batterie ne tient plus la nuit',
      ],
      ask: 'Parler solaire sur WhatsApp',
      message: 'Bonjour, j’ai une question sur le solaire.',
      more: 'Le solaire en détail',
      picture: 'La maison vue d’en haut, à midi. Sur la terrasse, l’ombre des lettres forme le mot Solaire.',
    },
    electrical: {
      name: 'Électricité',
      sentence: 'Câblage de maisons, pompes triphasées et tout autre travail électrique, de la maison à l’industrie.',
      needs: ['vous construisez ou rénovez', 'le disjoncteur saute tout le temps', 'votre pompe a besoin du triphasé'],
      ask: 'Parler électricité sur WhatsApp',
      message: 'Bonjour, j’ai une question sur des travaux d’électricité.',
      more: 'L’électricité en détail',
      picture:
        'Le mur de la maison, l’après-midi. Trois câbles y écrivent le mot Électricité et finissent dans le tableau électrique.',
    },
    networks: {
      name: 'Réseaux',
      sentence: 'Fibre et DSL jusqu’au routeur, puis Wi-Fi et câblage dans tout le bâtiment.',
      needs: [
        'le Wi-Fi n’arrive pas partout',
        'votre immeuble passe à la fibre',
        'vous équipez un bureau ou un commerce',
      ],
      ask: 'Parler internet sur WhatsApp',
      message: 'Bonjour, j’ai une question sur internet et le Wi-Fi.',
      more: 'Les réseaux en détail',
      picture:
        'La maison et son jardin vus d’en haut, le soir. Des anneaux de lumière partent du routeur et forment le mot Réseaux.',
    },
    software: {
      name: 'Logiciels',
      sentence: 'Des logiciels faits sur mesure pour votre entreprise.',
      needs: [
        'vos commandes sont dans un cahier',
        'vous comptez votre stock à la main',
        'on ne vous trouve pas sur internet',
      ],
      ask: 'Parler logiciel sur WhatsApp',
      message: 'Bonjour, j’ai une question sur un logiciel pour mon entreprise.',
      more: 'Les logiciels en détail',
      picture: 'Un grand immeuble, la nuit. Ses fenêtres allumées forment le mot Logiciels.',
    },
  },
  films: {
    play: 'Lancer la vidéo',
    pause: 'Arrêter la vidéo',
    failed: 'La vidéo ne s’est pas chargée.',
    roof: {
      label: 'Vidéo : des panneaux solaires sur un toit, vus du ciel',
      caption: 'Un de nos toits solaires',
    },
    cupboard: {
      label: 'Vidéo : deux tableaux électriques dans un placard',
      caption: 'Un de nos tableaux électriques',
    },
  },
  naming: {
    label: 'Écrivez le nom de votre entreprise',
    hint: 'Regardez l’immeuble.',
    clear: 'Effacer',
  },
  contact: {
    title: 'Dites-nous ce qu’il vous faut.',
    text: [
      'Vous parlez à la personne qui fait le travail. En arabe ou en anglais.',
      'Nous venons chez vous, en équipe s’il le faut.',
    ],
    photo: 'Une photo nous aide : le toit, le tableau électrique, le routeur.',
    phone: 'Téléphone et WhatsApp',
    email: 'E-mail',
  },
  jobs: {
    title: 'Nos chantiers',
    items: {
      roof: {
        caption: 'Panneaux au-dessus d’un toit plat',
        alt: 'Vues du ciel, des rangées de panneaux solaires sur une structure en acier, au-dessus d’un toit plat.',
      },
      battery: {
        caption: 'Onduleur et batterie côte à côte',
        alt: 'Au mur, un onduleur Deye blanc et ses câbles sous gaine. À côté, une batterie Dyness blanche posée au sol.',
      },
      corner: {
        caption: 'Onduleur, disjoncteurs et batterie murale',
        alt: 'Un onduleur Growatt entre un tableau électrique et une grande batterie plate.',
      },
      basement: {
        caption: 'La batterie sous l’onduleur',
        alt: 'Une batterie Dyness blanche sur roulettes, sous un onduleur Growatt. À côté, un petit tableau électrique.',
      },
      hallway: {
        caption: 'Tout le système sur un petit mur',
        alt: 'Sur un mur carrelé, l’onduleur en haut, les disjoncteurs dessous et une batterie étroite posée au sol.',
      },
      terminals: {
        caption: 'Raccordement d’un onduleur',
        alt: 'Une main guide un câble gris vers les bornes d’un onduleur Deye ouvert.',
      },
      breakers: {
        caption: 'Deux tableaux dans un placard',
        alt: 'Deux tableaux électriques à porte transparente dans un placard gris. Des chiffres rouges indiquent la tension.',
      },
    },
  },
  footer: {
    privacy: 'Confidentialité',
    rights: (year) => `© ${year} ElHassan Services`,
  },
  missing: {
    title: 'Page introuvable',
    text: 'L’adresse est peut-être incorrecte.',
    home: 'Retour à l’accueil',
  },
};
