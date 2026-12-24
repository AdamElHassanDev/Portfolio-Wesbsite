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
    play: 'Lire',
    hint: { mouse: 'Défilez pour aller plus vite', touch: 'Appui\u00A0: pause\nAppui long\u00A0: vite' },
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
    play: 'Lire',
    pause: 'Pause',
    again: 'Revoir',
    failed: 'La vidéo ne s’est pas chargée.',
  },
  naming: {
    label: 'Écrivez votre nom en lumières',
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
    of: 'sur',
    previous: 'Image précédente',
    next: 'Image suivante',
    close: 'Fermer',
    items: {
      roof: {
        caption: 'Panneaux alignés bord à bord',
        detail: 'Vingt panneaux en trois groupes sur des structures métalliques.',
        alt: 'Trois groupes de panneaux solaires bleu foncé sur des structures métalliques, au-dessus d’un toit plat, vus du ciel. À côté, un toit de tuiles rouges.',
      },
      cupboard: {
        caption: 'Tableaux électriques cachés dans un placard',
        detail: 'Derrière une seule porte, avec affichage numérique de la tension.',
        alt: 'Vidéo : une main ouvre la porte d’un placard gris. Derrière, deux tableaux électriques blancs avec des chiffres rouges.',
        still: 'Un placard gris ouvert avec deux tableaux électriques blancs aux chiffres rouges.',
      },
      hallway: {
        caption: 'Système complet sur un mur étroit',
        detail: 'Onduleur Deye, tableaux électriques et batterie Dyness.',
        alt: 'Sur un mur carrelé, un onduleur Deye en haut, les disjoncteurs au milieu et une batterie Dyness en bas.',
      },
      house: {
        caption: 'Les panneaux surélevés laissent le toit libre',
        detail: 'De hautes structures métalliques au-dessus d’un toit plat.',
        alt: 'Vidéo : la caméra descend des montagnes et des toits rouges vers deux toits avec des panneaux solaires. Sur le toit plat, ils sont posés sur de hautes structures.',
        still:
          'Deux toits avec des panneaux solaires, vus du ciel. Sur le toit plat, ils sont posés sur de hautes structures.',
      },
      terminals: {
        caption: 'Raccordement d’un onduleur',
        detail: 'Onduleur hybride Deye, avec ses disjoncteurs à côté.',
        alt: 'Une main tient un gros câble blanc devant un onduleur Deye ouvert. À droite, un coffret avec des disjoncteurs.',
      },
      building: {
        caption: 'Panneaux et chauffe-eau sur le même toit',
        detail: 'Trois groupes de panneaux sur le toit d’un immeuble.',
        alt: 'Trois groupes de panneaux solaires et trois chauffe-eau solaires sur le toit plat d’un immeuble, vus du ciel.',
      },
      battery: {
        caption: 'La batterie a son propre disjoncteur',
        detail: 'Onduleur Deye et batterie Dyness.',
        alt: 'Vidéo : la caméra recule devant un onduleur Deye blanc. En dessous, les tableaux électriques ; à côté, une haute batterie Dyness blanche. Un petit coffret avec un disjoncteur relie les deux.',
        still:
          'Un onduleur Deye blanc. En dessous, les tableaux électriques ; à côté, une haute batterie Dyness blanche. Un petit coffret avec un disjoncteur relie les deux.',
      },
      flight: {
        caption: 'Vingt panneaux sur un seul toit',
        detail: 'Des panneaux fixés côte à côte sur des rails métalliques.',
        alt: 'Vidéo : vol lent au-dessus de trois groupes de panneaux solaires bleu foncé sur un toit plat, à côté d’un toit de tuiles rouges.',
        still: 'Trois groupes de panneaux solaires bleu foncé sur un toit plat, vus du ciel.',
      },
      corner: {
        caption: 'Une batterie plate au mur',
        detail: 'Batterie au lithium Felicity et onduleur Growatt.',
        alt: 'Un onduleur Growatt entre un tableau électrique et une grande batterie plate Felicity.',
      },
      sunset: {
        caption: 'Le soir sous les panneaux',
        detail: 'On peut marcher sous les structures.',
        alt: 'Vidéo : un ciel orange au coucher du soleil au-dessus de la ville, vu de dessous des panneaux solaires.',
        still: 'Un ciel orange au coucher du soleil au-dessus de la ville, vu de dessous des panneaux solaires.',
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
