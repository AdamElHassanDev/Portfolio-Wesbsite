import type { Messages } from './messages.ts';

// French sets a narrow space before : ; ? ! and inside « ». It is always a non-breaking one, so that no line starts with
// a sign.
export const fr: Messages = {
  meta: {
    title: 'ElHassan Services, Liban-Nord : solaire, électricité, Wi-Fi, logiciels',
    description:
      'Panneaux solaires, travaux d’électricité, internet et Wi-Fi, logiciels et sites web sur mesure, à Tripoli, au Akkar, dans tout le Liban-Nord et au-delà.',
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
    next: (name) => `Suite\u202F: ${name}`,
  },
  player: {
    label: 'Animation',
    back: 'Retour',
    backTo: (name) => `Retour\u202F: ${name}`,
    pause: 'Pause',
    play: 'Lire',
    sound: 'Son',
    invite: 'Plus beau avec le son',
    start: 'Début',
  },
  message: 'Bonjour, j’ai une question.',
  open: {
    title: 'Le soleil se couche. La lumière reste.',
    text: 'ElHassan Services : solaire, électricité, réseaux et logiciels, au Liban-Nord et dans tout le pays.',
    scroll: 'Descendez pour voir nos services',
    swipe: 'Glissez le doigt vers le haut',
    picture:
      'Au crépuscule, une maison éclairée dans les collines du Liban-Nord, avec des panneaux solaires sur le toit. Derrière elle, une grande enseigne lumineuse : ElHassan Services.',
  },
  needs: 'Quand faire appel à nous',
  services: {
    solar: {
      name: 'Solaire',
      sentence: 'Étude et pose de panneaux solaires, d’onduleurs et de batteries pour maisons et petites entreprises.',
      needs: [
        'Coupures de courant quotidiennes',
        'Factures de générateur trop élevées',
        'Batterie qui ne tient pas la nuit',
      ],
      ask: 'Parler du solaire sur WhatsApp',
      message: 'Bonjour, j’ai une question sur le solaire.',
      more: 'Le solaire en détail',
      picture: 'La maison vue d’en haut, à midi. Sur la terrasse, l’ombre des lettres forme le mot Solaire.',
    },
    electrical: {
      name: 'Électricité',
      sentence: 'Installations électriques pour maisons, commerces et industrie, de la simple prise au triphasé.',
      needs: [
        'Maison neuve ou rénovation',
        'Disjoncteur qui saute sans cesse',
        'Pompe à eau ou gros moteur à raccorder',
      ],
      ask: 'Parler d’électricité sur WhatsApp',
      message: 'Bonjour, j’ai une question sur des travaux d’électricité.',
      more: 'L’électricité en détail',
      picture:
        'Le mur de la maison, l’après-midi. Trois câbles y écrivent le mot Électricité et finissent dans le tableau électrique.',
    },
    networks: {
      name: 'Réseaux',
      sentence: 'Lignes internet en fibre ou en DSL, Wi-Fi et câblage pour maisons, bureaux et immeubles entiers.',
      needs: [
        'Wi-Fi faible dans certaines pièces',
        'Immeuble entier à raccorder à internet',
        'Nouveau bureau ou commerce à équiper',
      ],
      ask: 'Parler d’internet sur WhatsApp',
      message: 'Bonjour, j’ai une question sur internet et le Wi-Fi.',
      more: 'Les réseaux en détail',
      picture:
        'La maison et son jardin vus d’en haut, le soir. Des anneaux de lumière partent du routeur et forment le mot Réseaux.',
    },
    software: {
      name: 'Logiciels',
      sentence: 'Logiciels, sites web et applications sur mesure, adaptés à votre façon de travailler.',
      needs: ['Commandes et factures sur papier', 'Stock compté à la main', 'Site web à créer ou à refaire'],
      ask: 'Parler d’un logiciel sur WhatsApp',
      message: 'Bonjour, j’ai une question sur un logiciel pour mon entreprise.',
      more: 'Les logiciels en détail',
      picture: 'Un grand immeuble, la nuit. Ses fenêtres allumées forment le mot Logiciels.',
    },
  },
  naming: {
    label: 'Votre enseigne en lettres de lumière',
    clear: 'Effacer',
  },
  shop: {
    text: 'Essayez vous-même dans cette petite épicerie.',
    goods: { coffee: 'Café', oil: 'Huile d’olive', rice: 'Riz' },
    price: (dollars) => `${dollars}\u202F$`,
    more: (good) => `Ajouter\u202F: ${good}`,
    fewer: (good) => `Retirer\u202F: ${good}`,
    send: 'Envoyer la commande',
    sent: 'Commande envoyée',
    create: 'Créer la facture',
    invoice: 'Facture',
    refill: 'Remplir les étagères',
    low: 'Stock bas',
    out: 'En rupture',
  },
  contact: {
    name: 'Contact',
    title: 'Dites-nous ce qu’il vous faut.',
    text: [
      'Le chef d’entreprise reste votre interlocuteur du début à la fin. Nous répondons en arabe ou en anglais.',
      'Basés au Liban-Nord, nous intervenons partout, en équipe pour les gros chantiers.',
    ],
    photo: 'Une photo du toit, du tableau ou du routeur nous aide.',
    phone: 'Téléphone et WhatsApp',
    email: 'E-mail',
  },
  jobs: {
    title: 'Nos réalisations',
    ask: 'En parler',
    on: 'sur WhatsApp',
    message: (caption) => `Bonjour, j’ai une question sur cette réalisation\u202F: ${caption}`,
    items: {
      roof: {
        caption: 'Installation solaire sur toit plat',
        detail: 'Vingt panneaux en trois groupes, sur des structures métalliques.',
        alt: 'Trois groupes de panneaux solaires bleu foncé sur des structures métalliques, au-dessus d’un toit plat, vus du ciel. À côté, un toit de tuiles rouges.',
      },
      cupboard: {
        caption: 'Tableaux électriques dans un placard',
        detail: 'Derrière une seule porte, avec affichage numérique de la tension.',
        alt: 'Vidéo : une main ouvre la porte d’un placard gris. Derrière, deux tableaux électriques blancs avec des chiffres rouges.',
        still: 'Un placard gris ouvert avec deux tableaux électriques blancs aux chiffres rouges.',
      },
      hallway: {
        caption: 'Installation murale compacte',
        detail: 'Onduleur Deye, tableaux électriques et batterie Dyness.',
        alt: 'Sur un mur carrelé, un onduleur Deye en haut, les tableaux électriques au milieu et une batterie Dyness en bas.',
      },
      house: {
        caption: 'Panneaux sur structures surélevées',
        detail: 'En dessous, le toit reste libre.',
        alt: 'Vidéo : la caméra descend des montagnes et des toits rouges vers deux toits avec des panneaux solaires. Sur le toit plat, ils sont posés sur de hautes structures.',
        still:
          'Deux toits avec des panneaux solaires, vus du ciel. Sur le toit plat, ils sont posés sur de hautes structures.',
      },
      terminals: {
        caption: 'Pose d’un onduleur',
        detail: 'Onduleur Deye, avec ses disjoncteurs à côté.',
        alt: 'Une main tient un gros câble blanc devant un onduleur Deye ouvert. À droite, un coffret avec des disjoncteurs.',
      },
      building: {
        caption: 'Installation solaire sur un immeuble',
        detail: 'Seize panneaux en trois groupes, sur des structures surélevées.',
        alt: 'Trois groupes de panneaux solaires sur le toit plat d’un immeuble, vus du ciel. Derrière, des arbres et des maisons blanches.',
      },
      battery: {
        caption: 'Onduleur Deye, batterie Dyness',
        detail: 'La batterie a son propre disjoncteur.',
        alt: 'Vidéo : la caméra recule devant un onduleur Deye blanc. En dessous, les tableaux électriques ; à côté, une haute batterie Dyness blanche. Un petit coffret avec un disjoncteur relie les deux.',
        still:
          'Un onduleur Deye blanc. En dessous, les tableaux électriques ; à côté, une haute batterie Dyness blanche. Un petit coffret avec un disjoncteur relie les deux.',
      },
      village: {
        caption: 'Ce site web',
        detail: 'Un village en 3D, dessiné par du code dans votre navigateur.',
        alt: 'Vidéo : vol lent au-dessus d’un village dessiné en fines lignes blanches. Puis les couleurs se répandent depuis la terrasse d’une maison en pierre sur le village, les collines et la mer, et les lampes s’allument.',
        still:
          'Un village en 3D au crépuscule, vu du ciel. Au premier plan, une maison en pierre avec des lampes sur sa terrasse et des panneaux solaires sur son toit. Derrière elle, des collines pleines de lumières, puis la mer.',
      },
      flight: {
        caption: 'Fixation des panneaux',
        detail: 'Des panneaux fixés côte à côte sur des rails métalliques.',
        alt: 'Vidéo : vol lent au-dessus de trois groupes de panneaux solaires bleu foncé sur un toit plat, à côté d’un toit de tuiles rouges.',
        still: 'Trois groupes de panneaux solaires bleu foncé sur un toit plat, vus du ciel.',
      },
      corner: {
        caption: 'Onduleur Growatt, batterie Felicity',
        detail: 'Une batterie au lithium fixée au mur.',
        alt: 'Un onduleur Growatt entre un tableau électrique et une grande batterie plate Felicity.',
      },
      sunset: {
        caption: 'Câblage au coucher du soleil',
        detail: 'De l’onduleur aux panneaux.',
        alt: 'Vidéo : un onduleur Deye blanc au mur, à côté d’un coffret de disjoncteurs ouvert. Puis la caméra tourne vers quelqu’un qui, sur une échelle, raccorde des câbles sous des panneaux solaires, et enfin vers la ville et un ciel rouge au coucher du soleil.',
        still: 'Sous des panneaux solaires, la vue sur la ville et un ciel rouge au coucher du soleil.',
      },
    },
  },
  guides: {
    name: 'Guides',
    title: 'Guides\u202F: solaire, électricité et Wi-Fi au Liban',
    heading: 'Guides\u202F: solaire, électricité, Wi-Fi et logiciels au Liban',
    description:
      'Des réponses courtes aux questions de tous les jours sur le solaire, l’électricité, le Wi-Fi et les logiciels au Liban, avec leurs sources.',
    way: 'Vous êtes ici',
    home: 'Accueil',
    short: 'En bref',
    sources: 'Sources',
    source: (number) => `Source ${number}`,
    reviewed: (date) => `Dernière vérification le ${date}.`,
    more: 'À lire aussi',
    know: 'Bon à savoir',
    question: 'Vous avez une question à ce sujet\u202F?',
    ask: 'Écrire sur WhatsApp',
    message: (heading) => `Bonjour, j’ai une question sur ce guide\u202F: ${heading}`,
  },
  places: {
    names: {
      tripoli: 'Tripoli',
      akkar: 'Akkar',
      'minieh-danniyeh': 'Minieh-Denniyé',
      zgharta: 'Zghorta',
      koura: 'Koura',
      batroun: 'Batroun',
      bsharri: 'Bcharré',
    },
    others: 'Autres régions',
    all: 'Tout le Liban',
    message: (name) => `Bonjour, j’ai une question. Lieu\u202F: ${name}.`,
  },
  footer: {
    area: 'Où nous travaillons',
    privacy: 'Confidentialité',
    rights: (year) => `© ${year} ElHassan Services`,
  },
  missing: {
    title: 'Page introuvable',
    text: 'L’adresse est peut-être incorrecte, ou la page a été déplacée.',
    home: 'Retour à l’accueil',
  },
  assistants: {
    abroad:
      'Si vous vivez à l’étranger, nous organisons tout avec vous sur WhatsApp et vous envoyons des photos une fois les travaux terminés.',
    languages: 'Nous répondons en arabe ou en anglais.',
    never:
      'Nous ne proposons ni chauffe-eau solaires ni paiement en plusieurs fois. Nous n’indiquons ici ni prix ni taille d’installation, car nous étudions d’abord chaque maison ou commerce.',
  },
};
