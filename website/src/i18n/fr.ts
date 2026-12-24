import type { Messages } from './messages.ts';

// French sets a space before : ; ? ! and inside « ». It is always a non-breaking one, so that no line starts with a sign.
export const fr: Messages = {
  meta: {
    title: 'ElHassan Services, Liban : solaire, électricité, réseaux, logiciels',
    description:
      'Panneaux solaires, travaux d’électricité, internet et Wi-Fi, logiciels sur mesure. Au Liban-Nord et dans tout le pays. Écrivez-nous sur WhatsApp.',
  },
  skip: 'Aller au contenu',
  header: {
    home: 'ElHassan Services, accueil',
    services: 'Services',
    theme: 'Thème',
    themes: { system: 'Automatique', light: 'Clair', dark: 'Sombre' },
    language: 'Langue',
  },
  actions: {
    whatsapp: 'Écrire sur WhatsApp',
    call: 'Appeler',
    photos: 'Photos',
    next: (name) => `Suite\u00A0: ${name}`,
  },
  player: {
    label: 'Animation',
    back: 'Retour',
    backTo: (name) => `Retour\u00A0: ${name}`,
    pause: 'Pause',
    play: 'Lecture',
    hint: 'Défilez pour aller plus vite',
    start: 'Début',
  },
  message: 'Bonjour, j’ai une question.',
  open: {
    title: 'Le soleil se couche. La lumière reste.',
    text: 'Solaire, électricité, réseaux et logiciels. Au Liban-Nord et dans tout le pays.',
    scroll: 'Descendez pour voir nos services',
    swipe: 'Glissez le doigt vers le haut',
    picture:
      'Au crépuscule, une maison éclairée dans les collines du Liban-Nord. Derrière elle brille l’enseigne ElHassan Services.',
  },
  needs: 'Écrivez-nous si…',
  services: {
    solar: {
      name: 'Solaire',
      sentence: 'Panneaux solaires, onduleurs et batteries au lithium, pour maisons et petites entreprises.',
      needs: [
        'le courant est coupé tous les jours',
        'le générateur vous coûte trop cher',
        'votre batterie ne tient plus la nuit',
      ],
      ask: 'Parler du solaire sur WhatsApp',
      message: 'Bonjour, j’ai une question sur le solaire.',
      more: 'Le solaire en détail',
      picture: 'La maison vue d’en haut, à midi. Sur la terrasse, l’ombre des lettres forme le mot Solaire.',
    },
    electrical: {
      name: 'Électricité',
      sentence: 'Tous les travaux d’électricité, de la maison à l’industrie, pompes triphasées comprises.',
      needs: ['vous construisez ou rénovez', 'le disjoncteur saute tout le temps', 'vous avez une pompe à brancher'],
      ask: 'Parler d’électricité sur WhatsApp',
      message: 'Bonjour, j’ai une question sur des travaux d’électricité.',
      more: 'L’électricité en détail',
      picture:
        'Le mur de la maison, l’après-midi. Trois câbles y écrivent le mot Électricité et finissent dans le tableau électrique.',
    },
    networks: {
      name: 'Réseaux',
      sentence: 'Fibre ou DSL jusqu’au routeur, puis internet dans tout le bâtiment, par Wi-Fi ou par câble.',
      needs: [
        'le Wi-Fi n’arrive pas partout',
        'votre immeuble passe à la fibre',
        'vous ouvrez un bureau ou un magasin',
      ],
      ask: 'Parler d’internet sur WhatsApp',
      message: 'Bonjour, j’ai une question sur internet et le Wi-Fi.',
      more: 'Les réseaux en détail',
      picture:
        'La maison et son jardin vus d’en haut, le soir. Des anneaux de lumière partent du routeur et forment le mot Réseaux.',
    },
    software: {
      name: 'Logiciels',
      sentence: 'Logiciels, sites web et applications sur mesure pour votre entreprise.',
      needs: [
        'vous notez tout dans un cahier',
        'vous comptez le stock à la main',
        'on ne vous trouve pas sur internet',
      ],
      ask: 'Parler d’un logiciel sur WhatsApp',
      message: 'Bonjour, j’ai une question sur un logiciel pour mon entreprise.',
      more: 'Les logiciels en détail',
      picture: 'Un grand immeuble, la nuit. Ses fenêtres allumées forment le mot Logiciels.',
    },
  },
  films: {
    play: 'Lancer la vidéo',
    pause: 'Arrêter la vidéo',
    again: 'Revoir la vidéo',
    failed: 'La vidéo ne s’est pas chargée.',
    roof: {
      label: 'Vidéo : des panneaux solaires sur un toit, vus du ciel',
      caption: 'Une de nos installations solaires',
    },
    cupboard: {
      label: 'Vidéo : deux tableaux électriques dans un placard',
      caption: 'Un de nos tableaux électriques',
    },
  },
  naming: {
    label: 'Tapez le nom de votre entreprise',
    clear: 'Effacer',
  },
  contact: {
    name: 'Contact',
    title: 'Dites-nous ce qu’il vous faut.',
    text: [
      'Vous parlez directement à la personne qui fait le travail. Nous répondons en arabe ou en anglais.',
      'Nous venons chez vous depuis le Liban-Nord, en équipe s’il le faut.',
    ],
    photo: 'Une photo nous aide : le toit, le tableau électrique, le routeur.',
    phone: 'Téléphone et WhatsApp',
    email: 'E-mail',
  },
  jobs: {
    title: 'Nos chantiers',
    close: 'Fermer',
    items: {
      roof: {
        caption: 'Panneaux surélevés sur un toit plat',
        alt: 'Trois groupes de panneaux solaires bleu foncé, vus du ciel.',
      },
      battery: {
        caption: 'Onduleur et batterie côte à côte',
        alt: 'Un onduleur Deye blanc au mur, avec les tableaux électriques dessous. À droite, une batterie Dyness blanche.',
      },
      hallway: {
        caption: 'Système complet sur un mur étroit',
        alt: 'Sur un mur carrelé, un onduleur Deye en haut, les disjoncteurs au milieu et une batterie Dyness en bas.',
      },
      basement: {
        caption: 'La batterie sous l’onduleur',
        alt: 'Une batterie Dyness blanche sous un onduleur Growatt. À droite, un petit tableau électrique.',
      },
      breakers: {
        caption: 'Deux tableaux électriques dans un placard',
        alt: 'Deux tableaux électriques à porte transparente dans un placard gris. Des chiffres rouges indiquent la tension.',
      },
      corner: {
        caption: 'Onduleur, disjoncteurs et batterie murale',
        alt: 'Un onduleur Growatt entre un tableau électrique et une grande batterie murale Felicity.',
      },
      terminals: {
        caption: 'Raccordement d’un onduleur',
        alt: 'Une main guide un câble gris vers les bornes d’un onduleur Deye ouvert.',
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
