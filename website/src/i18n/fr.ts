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
      'Des réponses courtes aux questions de tous les jours sur le solaire, l’électricité, le Wi-Fi et les logiciels au Liban, avec chiffres et sources.',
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
    never: 'Nous ne proposons ni chauffe-eau solaires ni paiement en plusieurs fois.',
  },
  sizer: {
    what: 'De quel type de lieu s’agit-il\u202F?',
    kinds: {
      flat: 'Appartement, 5\u00A0A',
      house: 'Maison, 10\u00A0A',
      large: 'Grande\u00A0maison, 15\u00A0A',
      shop: 'Petit\u00A0commerce, 15\u00A0A',
    },
    where: 'Ville la plus proche',
    regions: {
      north: 'Liban-Nord',
      akkar: 'Akkar',
      mount: 'Beyrouth et Mont-Liban',
      bekaa: 'Békaa',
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
      jbeil: 'Jbeil (Byblos)',
      jounieh: 'Jounieh',
      beirut: 'Beyrouth',
      zahle: 'Zahlé',
      baalbek: 'Baalbek',
      hermel: 'Hermel',
      saida: 'Saïda',
      nabatiyeh: 'Nabatiyé',
      tyre: 'Tyr',
    },
    uses: 'Appareils à alimenter',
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
    bill: 'Si vous avez les factures\u202F: kWh d’un mois sans climatisation, État et générateur ensemble',
    less: '{a}\u202F: moins',
    more: '{a}\u202F: plus',
    several: '{a}\u00A0×\u00A0{n}',
    running: {
      all: '{a} ({h})',
      byDay: '{a}\u00A0h le jour',
      byNight: '{a}\u00A0h la nuit',
      heating: '{a}\u00A0h de chauffage en hiver',
    },
    billed: '{a}\u00A0kWh par mois sans climatisation, d’après les factures',
    pair: '{a}\u202F: {b}',
    range: '{a}\u00A0à\u00A0{b}',
    counts: {
      panels: { few: '{a}\u00A0panneaux', many: '{a}\u00A0panneaux' },
      days: { few: '{a}\u00A0jours', many: '{a}\u00A0jours' },
    },
    kWh: '{a}\u00A0kWh',
    kW: '{a}\u00A0kW',
    panels: {
      name: 'Panneaux',
      unit: 'de 600\u00A0W',
      note: 'Sur une seule structure surélevée, {n} demandent {a}\u00A0m² de toit sans ombre, et en rangées {b}\u00A0m².',
    },
    battery: { name: 'Batterie', unit: 'kWh', note: 'Au lithium, pour la nuit la plus chargée\u202F: {a}\u00A0kWh.' },
    inverter: {
      name: 'Onduleur',
      unit: 'kW',
      note: 'Ce qui marche en même temps demande environ {a}\u00A0kW, soit {b}\u00A0A.',
      supply:
        'L’onduleur tire ce courant de la batterie. Votre abonnement de {c}\u00A0A ne vous limite que lorsqu’elle est vide.',
      larger: 'Avec autant de panneaux, il faut de toute façon un onduleur de plus de {a}\u00A0kW.',
    },
    generator: {
      name: 'Générateur',
      needed: 'Nécessaire environ {a} par an.',
      note: 'Surtout de novembre à mars. Sans électricité de l’État, environ {b}.',
      alone: 'Surtout de novembre à mars.',
      never: 'Pas nécessaire tant que l’électricité de l’État arrive. Sans elle, environ {b} par an.',
      snow: 'La neige sur les panneaux en ajoute d’autres.',
    },
    energy: {
      name: 'Consommation',
      value: '{a}\u00A0kWh par jour.',
      note: 'Par forte chaleur {b}\u00A0kWh, par temps froid {c}\u00A0kWh.',
    },
    reasons: {
      dark: 'Le nombre de panneaux est calculé pour décembre et janvier, les mois les moins ensoleillés.',
      hot: 'Le nombre de panneaux est calculé pour l’été, quand les climatiseurs fonctionnent.',
      range:
        '{a} suffisent si l’électricité de l’État arrive comme d’habitude, mais il en faut {b} si elle n’arrive pas du tout.',
      mean: 'En moyenne sur l’année, {a} suffiraient.',
    },
    sun: '{t}\u202F: 1\u00A0kW de panneaux donne {a}\u00A0kWh par jour en décembre et janvier, {b} de juin à septembre et {c} en moyenne sur l’année.',
    heater:
      'Environ {a} de ces panneaux ne servent qu’à lui. Faites-le chauffer à midi, quand le soleil est fort, et pas la nuit.',
    cooker:
      'Il consomme peu sur un mois, mais il demande 2 à 2,5\u00A0kW d’un coup. Servez-vous-en le jour, et pas en même temps que le chauffe-eau ou la machine à laver.',
    first: 'C’est une première estimation. La vraie taille dépend de vos factures et d’une visite sur place.',
    ask: 'Envoyer le résultat sur WhatsApp',
    message: 'Bonjour, j’ai utilisé le calculateur de votre site. Est-ce bien ce qu’il me faut\u202F?',
    beyond: {
      more: 'Cela dépasse les besoins d’une maison ou d’un petit commerce.',
      less: 'Une maison consomme plus que cela en un mois.',
      send: 'Envoyez-nous vos factures sur WhatsApp, et nous ferons le calcul.',
      ask: 'Envoyer les factures sur WhatsApp',
      message:
        'Bonjour, j’ai utilisé le calculateur de votre site. Pouvez-vous faire le calcul d’après mes factures\u202F?',
    },
    examples: {
      title: 'Quatre exemples',
      note: 'À Tripoli, avec 4 heures d’électricité de l’État par jour. En été, un climatiseur fonctionne 4 heures le jour et 6 heures la nuit\u202F; dans le commerce, 8 heures, le jour seulement. En hiver, il chauffe 4 heures, sauf dans le commerce. L’éclairage, la télévision, internet et les petits appareils sont toujours compris. La surface de toit correspond au plus grand nombre de panneaux.',
      home: 'Lieu',
      runs: 'Appareils',
      roof: { name: 'Toit, sur une structure ou en rangées', unit: 'm²', value: '{a} ou {b}' },
    },
    basis: {
      title: 'Le détail du calcul',
      sun: 'Les panneaux sont orientés au sud et inclinés à 30°. L’ensoleillement et le nombre de jours avec générateur viennent des [données de satellites de PVWatts].',
      mountains:
        'En montagne, nous comptons le soleil d’hiver de la côte. C’est ce qu’ont mesuré [des instruments à Laqlouq]. Les satellites en montrent davantage, car ils distinguent mal un nuage au-dessus de la neige. La neige sur les panneaux fait perdre des jours en plus.',
      losses:
        'Nous retirons 14\u00A0% de la production pour la poussière, les câbles et les autres petites pertes. L’ombre des arbres ou des maisons n’est pas comptée.',
      small:
        'L’éclairage, la télévision, internet et les petits appareils consomment 2,5\u00A0kWh par jour dans un appartement, 3,5 dans une maison, 5 dans une grande maison et 3 dans un commerce.',
      things:
        'En kWh par jour\u202F: réfrigérateur ou congélateur 1,5, machine à laver 0,8, pompe à eau 1, four ou plaque 1,5, chauffe-eau 5, vitrine réfrigérée 4. Ce sont des ordres de grandeur, comparés à [une enquête auprès de 1\u202F006 foyers au Liban].',
      air: 'Un climatiseur de 12\u202F000 BTU consomme 0,6\u00A0kWh en une heure. Un radiateur électrique consomme trois fois plus et n’est pas dans la liste. L’onduleur lui-même demande 1\u00A0kWh par jour.',
      battery:
        'Une batterie donne 90\u00A0% de sa capacité ([fiche technique]), et environ un dixième du courant se perd à la charge et à la décharge, onduleur compris. L’électricité de l’État n’est pas comptée la nuit, car personne ne sait quand elle arrive.',
      inverter:
        'Nous comptons ensemble tout ce qui marche toute la journée, tous les climatiseurs et deux des autres appareils. Les panneaux peuvent avoir jusqu’à 1,6 fois la puissance de l’onduleur ([fiche technique]).',
      panels:
        'Un panneau mesure 2,38 × 1,13\u00A0m, soit 2,7\u00A0m² ([fiche technique]). En rangées, il faut deux fois plus de place, pour qu’en décembre aucune ne fasse de l’ombre à la suivante. Les panneaux vont par paires, les batteries par pas de 5\u00A0kWh.',
    },
  },
};
