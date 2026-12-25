import type { Messages } from './messages.ts';

// French sets a narrow space before : ; ? ! and inside « ». It is always a non-breaking one, so that no line starts with
// a sign.
export const fr: Messages = {
  meta: {
    title: 'ElHassan Services, Liban : solaire, électricité, réseaux, logiciels',
    description:
      'Panneaux solaires et batteries, installations électriques, internet et Wi-Fi, logiciels et sites web sur mesure. Au Liban-Nord et dans tout le pays.',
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
    start: 'Début',
  },
  message: 'Bonjour, j’ai une question.',
  open: {
    title: 'Le soleil se couche. La lumière reste.',
    text: 'Solaire, électricité, réseaux et logiciels. Au Liban-Nord et dans tout le pays.',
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
    label: 'Affichez le nom de votre entreprise',
    clear: 'Effacer',
  },
  contact: {
    name: 'Contact',
    title: 'Dites-nous ce qu’il vous faut.',
    text: [
      'Vous traitez directement avec la personne qui fait le travail. Nous répondons en arabe ou en anglais.',
      'Du Liban-Nord, nous venons dans tout le pays, en équipe pour les grands chantiers.',
    ],
    photo: 'Une photo du toit, du tableau ou du routeur nous aide.',
    phone: 'Téléphone et WhatsApp',
    email: 'E-mail',
  },
  jobs: {
    title: 'Nos réalisations',
    ask: 'En parler',
    on: 'sur WhatsApp',
    message: (caption) => `Bonjour, j’ai une question sur cette réalisation\u00A0: ${caption}`,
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
        detail: 'Des panneaux surélevés, avec de la place pour les chauffe-eau.',
        alt: 'Trois groupes de panneaux solaires et trois chauffe-eau solaires sur le toit plat d’un immeuble, vus du ciel.',
      },
      battery: {
        caption: 'Onduleur Deye, batterie Dyness',
        detail: 'La batterie a son propre disjoncteur.',
        alt: 'Vidéo : la caméra recule devant un onduleur Deye blanc. En dessous, les tableaux électriques ; à côté, une haute batterie Dyness blanche. Un petit coffret avec un disjoncteur relie les deux.',
        still:
          'Un onduleur Deye blanc. En dessous, les tableaux électriques ; à côté, une haute batterie Dyness blanche. Un petit coffret avec un disjoncteur relie les deux.',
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
        caption: 'De l’onduleur aux panneaux',
        detail: 'Les câbles sont protégés par une gaine.',
        alt: 'Vidéo : un onduleur Deye blanc au mur, à côté d’un coffret de disjoncteurs ouvert. Puis la caméra tourne vers le toit, où quelqu’un, sur une échelle, raccorde des câbles sous les panneaux solaires.',
        still:
          'Quelqu’un, sur une échelle, raccorde des câbles sous des panneaux solaires. Derrière, un ciel orange au coucher du soleil.',
      },
    },
  },
  guides: {
    name: 'Guides',
    title: 'Guides sur le solaire, l’électricité et le Wi-Fi au Liban',
    description:
      'Des réponses courtes aux questions de tous les jours sur le solaire, l’électricité, le Wi-Fi et les logiciels au Liban, avec chiffres et sources.',
    intro: 'Chaque page répond à une question dès les premières lignes. Le calcul et les sources viennent ensuite.',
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
    message: (heading) => `Bonjour, j’ai une question sur ce guide\u00A0: ${heading}`,
  },
  footer: {
    privacy: 'Confidentialité',
    rights: (year) => `© ${year} ElHassan Services`,
  },
  missing: {
    title: 'Page introuvable',
    text: 'L’adresse est peut-être incorrecte, ou la page a été déplacée.',
    home: 'Retour à l’accueil',
  },
  sizer: {
    what: 'De quel type de lieu s’agit-il\u202F?',
    kinds: {
      flat: 'Appartement, 5\u00A0A',
      house: 'Maison, 10\u00A0A',
      large: 'Grande maison, 15\u00A0A',
      shop: 'Petit commerce, 10\u00A0A',
    },
    where: 'Ville la plus proche',
    regions: {
      north: 'Liban-Nord',
      akkar: 'Akkar',
      mount: 'Beyrouth et Mont-Liban',
      bekaa: 'Bekaa',
      south: 'Liban-Sud',
    },
    towns: {
      tripoli: 'Tripoli',
      mina: 'El-Mina',
      minieh: 'Minieh',
      danniyeh: 'Sir Denniyé',
      zgharta: 'Zghorta',
      ehden: 'Ehden',
      amioun: 'Amioun (Koura)',
      batroun: 'Batroun',
      tannourine: 'Tannourine',
      bsharri: 'Bcharré',
      halba: 'Halba',
      qoubaiyat: 'Kobayat',
      jbeil: 'Jbeil, Byblos',
      jounieh: 'Jounieh',
      beirut: 'Beyrouth',
      zahle: 'Zahlé',
      baalbek: 'Baalbek',
      hermel: 'Hermel',
      saida: 'Saïda',
      nabatiyeh: 'Nabatiyé',
      tyre: 'Tyr',
    },
    uses: 'Ce qui fonctionne sur place',
    change: 'Modifier',
    always: 'Éclairage, télévision, internet et petits appareils',
    things: {
      fridges: 'Réfrigérateur ou congélateur',
      showcases: 'Vitrine réfrigérée',
      washer: 'Machine à laver',
      pump: 'Pompe à eau',
      heater: 'Chauffe-eau électrique',
      cooker: 'Four ou plaque électrique',
      air: 'Climatiseur',
    },
    hours: {
      byDay: 'En été, heures le jour',
      byNight: 'En été, heures la nuit',
      heating: 'En hiver, heures de chauffage',
      state: 'Électricité de l’État, heures par jour',
    },
    bill: 'Si vous avez les factures\u00A0: kWh d’un mois sans climatisation, État et générateur ensemble',
    less: '{a}\u00A0: moins',
    more: '{a}\u00A0: plus',
    several: '{a}\u00A0×\u00A0{n}',
    running: {
      all: '{a} (heures\u00A0: {h})',
      byDay: '{a} le jour',
      byNight: '{a} la nuit',
      heating: '{a} de chauffage en hiver',
    },
    billed: '{a}\u00A0kWh par mois sans climatisation, d’après les factures',
    pair: '{a}\u00A0: {b}',
    range: '{a}\u00A0à\u00A0{b}',
    kWh: '{a}\u00A0kWh',
    kW: '{a}\u00A0kW',
    panels: { name: 'Panneaux', unit: 'de 600\u00A0W', note: 'Il leur faut {a} à {b}\u00A0m² de toit sans ombre.' },
    battery: { name: 'Batterie', unit: 'kWh', note: 'Au lithium, pour la nuit la plus chargée\u00A0: {a}\u00A0kWh.' },
    inverter: {
      name: 'Onduleur',
      unit: 'kW',
      note: 'Environ {a}\u00A0kW peuvent fonctionner en même temps, soit {b}\u00A0A.',
    },
    generator: {
      name: 'Générateur',
      few: 'Nécessaire environ {a} jours par an.',
      many: 'Nécessaire environ {a} jours par an.',
      note: 'La plupart de novembre à mars. Sans électricité de l’État, environ {b}.',
      alone: 'La plupart de novembre à mars.',
      never: 'Pas nécessaire tant que l’électricité de l’État arrive. Sans elle, environ {b} jours par an.',
      snow: 'La neige sur les panneaux en ajoute d’autres.',
    },
    energy: {
      name: 'Consommation',
      value: '{a}\u00A0kWh par jour.',
      note: 'Un jour très chaud {b}, un jour froid {c}.',
    },
    reasons: {
      dark: 'Le nombre de panneaux est calculé pour décembre et janvier, les mois les moins ensoleillés.',
      hot: 'Le nombre de panneaux est calculé pour l’été, quand les climatiseurs fonctionnent.',
      range:
        '{a} suffisent si l’électricité de l’État arrive comme d’habitude, il en faut {b} si elle n’arrive pas du tout.',
      mean: 'En moyenne sur l’année, {a} suffiraient.',
    },
    sun: '{t}\u00A0: 1\u00A0kW de panneaux donne {a}\u00A0kWh par jour en décembre et janvier, {b} de juin à septembre et {c} en moyenne sur l’année.',
    heater:
      'Environ {a} de ces panneaux ne servent qu’à lui. Faites-le chauffer à midi, quand le soleil est fort, et pas la nuit.',
    cooker:
      'Il consomme peu sur un mois, mais il demande 2 à 2,5\u00A0kW d’un coup. Utilisez-le le jour, et pas en même temps que le chauffe-eau ou la machine à laver.',
    first: 'C’est une première estimation. La vraie taille dépend de vos factures et d’une visite de la maison.',
    ask: 'Envoyer le résultat sur WhatsApp',
    message: 'Bonjour, j’ai utilisé le calculateur de votre site. Est-ce que cela me convient\u202F?',
    examples: {
      title: 'Quatre exemples',
      note: 'À Tripoli, avec 4 heures d’électricité de l’État par jour. L’éclairage, la télévision, internet et les petits appareils sont compris partout.',
      home: 'Lieu',
      runs: 'Ce qui fonctionne',
      roof: 'Toit',
      area: '{a}\u00A0m²',
    },
    basis: {
      title: 'Comment c’est calculé',
      sun: 'Les panneaux regardent le sud, inclinés de 30°. Le soleil et les jours avec générateur viennent des [données de satellites de PVWatts].',
      mountains:
        'En montagne, nous comptons le soleil d’hiver de la côte. C’est ce qu’ont mesuré [des instruments à Laqlouq]. Les satellites en montrent davantage, car ils distinguent mal un nuage au-dessus de la neige. La neige sur les panneaux fait perdre des jours en plus.',
      losses:
        'La poussière, les câbles et les petites pertes prennent 14\u00A0%. L’ombre des arbres ou des maisons n’est pas comptée.',
      small:
        'L’éclairage, la télévision, internet et les petits appareils consomment 2,5\u00A0kWh par jour dans un appartement, 3,5 dans une maison, 5 dans une grande maison et 3 dans un commerce.',
      things:
        'En kWh par jour\u00A0: réfrigérateur ou congélateur 1,5, machine à laver 0,8, pompe à eau 1, four ou plaque 1,5, chauffe-eau 5, vitrine réfrigérée 4. Ce sont des ordres de grandeur, comparés à [une enquête auprès de 1\u202F006 foyers au Liban].',
      air: 'Un climatiseur de 12\u202F000 BTU consomme 0,6\u00A0kWh en une heure. Un radiateur électrique consomme trois fois plus et n’est pas dans la liste. L’onduleur lui-même demande 1\u00A0kWh par jour.',
      battery:
        '90\u00A0% d’une batterie est utilisable ([fiche technique]), et un dixième se perd à la charge et à la décharge. L’électricité de l’État n’est pas comptée la nuit, car personne ne sait quand elle arrive.',
      inverter:
        'En même temps fonctionnent tout ce qui marche toute la journée, tous les climatiseurs et deux des autres appareils. Les panneaux peuvent avoir jusqu’à 1,6 fois la puissance de l’onduleur ([fiche technique]).',
      panels:
        'Un panneau mesure 2,4 × 1,1\u00A0m ([fiche technique]). Sur une seule structure surélevée, la plus petite surface suffit\u202F; en rangées, il faut la plus grande. Les panneaux vont par paires, les batteries par pas de 5\u00A0kWh.',
    },
  },
};
