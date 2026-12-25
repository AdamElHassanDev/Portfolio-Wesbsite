import type { Messages } from './messages.ts';

export const en: Messages = {
  meta: {
    title: 'ElHassan Services, North Lebanon: solar, electrical, Wi-Fi, software',
    description:
      'Solar panels, electrical work, internet and Wi-Fi, custom software and websites, in Tripoli, Akkar, all of North Lebanon and beyond.',
  },
  skip: 'Skip to content',
  header: {
    home: 'ElHassan Services, home page',
    services: 'Services',
    theme: 'Theme',
    themes: { system: 'Automatic', light: 'Light', dark: 'Dark' },
    language: 'Language',
  },
  actions: {
    whatsapp: 'Chat on WhatsApp',
    call: 'Call',
    photos: 'Photos',
    next: (name) => `Next: ${name}`,
  },
  player: {
    label: 'Animation',
    back: 'Back',
    backTo: (name) => `Back: ${name}`,
    pause: 'Pause',
    play: 'Play',
    sound: 'Sound',
    invite: 'Best with sound',
    start: 'Start',
  },
  message: 'Hello, I have a question.',
  open: {
    title: 'The sun goes down. The lights stay on.',
    text: 'ElHassan Services: solar, electrical work, networks and software in North Lebanon and across the country.',
    scroll: 'Scroll down to see what we do',
    swipe: 'Swipe up to see what we do',
    picture:
      'A house with solar panels in the hills of North Lebanon at dusk, its lights on. Behind it, a large lit sign reads ElHassan Services.',
  },
  needs: 'We can help with',
  services: {
    solar: {
      name: 'Solar',
      sentence: 'Solar panels, inverters and lithium batteries, sized and installed for homes and small businesses.',
      needs: ['Daily power cuts', 'High generator costs', 'A battery that does not last the night'],
      ask: 'Ask about solar on WhatsApp',
      message: 'Hello, I have a question about solar.',
      more: 'More about solar',
      picture: 'The terrace of the house from above, at noon. The shadow on its floor spells the word Solar.',
    },
    electrical: {
      name: 'Electrical',
      sentence: 'Electrical installations for homes, businesses and industry, from house wiring to three-phase power.',
      needs: ['New houses and renovations', 'Breakers that keep tripping', 'Water pumps and large motors'],
      ask: 'Ask about electrical work on WhatsApp',
      message: 'Hello, I have a question about electrical work.',
      more: 'More about electrical work',
      picture:
        'The side wall of the house in the afternoon. Three cables run along it, spell the word Electrical and end in a breaker box.',
    },
    networks: {
      name: 'Networks',
      sentence: 'Fiber and DSL internet lines, Wi-Fi and cabling for homes, offices and whole buildings.',
      needs: ['Weak Wi-Fi in some rooms', 'Internet lines for a whole building', 'A network for a new shop or office'],
      ask: 'Ask about networks on WhatsApp',
      message: 'Hello, I have a question about internet and Wi-Fi.',
      more: 'More about networks',
      picture:
        'The house and its garden from above in the evening. Rings of light spread from the router and spell the word Networks.',
    },
    software: {
      name: 'Software',
      sentence: 'Custom software, websites and apps, developed for the way your business works.',
      needs: ['Orders or invoices still on paper', 'Stock still counted by hand', 'A missing or outdated website'],
      ask: 'Ask about software on WhatsApp',
      message: 'Hello, I have a question about software for my business.',
      more: 'More about software',
      picture: 'A large apartment building at night. Its lit windows spell the word Software.',
    },
  },
  naming: {
    label: 'Write your business name in lights',
    clear: 'Clear',
  },
  shop: {
    text: 'Try it yourself in this small shop.',
    goods: { coffee: 'Coffee', oil: 'Olive oil', rice: 'Rice' },
    price: (dollars) => `$${dollars}`,
    more: (good) => `Add: ${good}`,
    fewer: (good) => `Remove: ${good}`,
    send: 'Send order',
    sent: 'Order sent',
    create: 'Create invoice',
    invoice: 'Invoice',
    refill: 'Refill the shelves',
    low: 'Running low',
    out: 'Sold out',
  },
  contact: {
    name: 'Contact',
    title: 'Tell us what you need.',
    text: [
      'The owner is your direct contact from start to finish.',
      'Based in North Lebanon, we work on site in Tripoli, Akkar and across the country, with a team for larger projects.',
    ],
    photo: 'A photo of the roof, breaker box or router helps us assess the work.',
    phone: 'Phone and WhatsApp',
    email: 'Email',
  },
  jobs: {
    title: 'Our work',
    ask: 'Ask about this',
    on: 'on WhatsApp',
    message: (caption) => `Hello, I have a question about this work: ${caption}`,
    items: {
      roof: {
        caption: 'Rooftop solar system',
        detail: 'Twenty panels in three groups on metal frames.',
        alt: 'Three groups of dark blue solar panels on metal frames above a flat roof, seen from the air. Beside them is a roof with red tiles.',
      },
      cupboard: {
        caption: 'Distribution boards in a cupboard',
        detail: 'Breaker boxes behind one door, with digital voltage displays.',
        alt: 'Video: a hand opens the door of a gray cupboard. Behind it are two white breaker boxes with red digits.',
        still: 'An open gray cupboard with two white breaker boxes with red digits.',
      },
      hallway: {
        caption: 'Compact wall installation',
        detail: 'Deye inverter, breaker boxes and Dyness battery.',
        alt: 'On a tiled wall, a Deye inverter at the top, breaker boxes in the middle and a Dyness battery at the bottom.',
      },
      house: {
        caption: 'Panels on raised frames',
        detail: 'The roof below stays free.',
        alt: 'Video: the camera goes from mountains and red roofs down to two roofs with solar panels. On the flat one they stand on high frames.',
        still: 'Two roofs with solar panels, seen from the air. On the flat one they stand on high frames.',
      },
      terminals: {
        caption: 'Inverter installation',
        detail: 'Deye inverter, with its breakers beside it.',
        alt: 'A hand holds a thick white cable in front of an open Deye inverter. On the right is a box with breakers.',
      },
      building: {
        caption: 'Solar on an apartment building',
        detail: 'Sixteen panels in three groups on raised frames.',
        alt: 'Three groups of solar panels on the flat roof of an apartment building, seen from the air. Behind them are trees and white houses.',
      },
      battery: {
        caption: 'Deye inverter, Dyness battery',
        detail: 'The battery has a breaker of its own.',
        alt: 'Video: the camera moves back from a white Deye inverter. Below it are the breaker boxes, beside it a tall white Dyness battery. A small box with one breaker links the two.',
        still:
          'A white Deye inverter. Below it are the breaker boxes, beside it a tall white Dyness battery. A small box with one breaker links the two.',
      },
      village: {
        caption: 'This website',
        detail: 'A village in 3D, drawn by code in your browser.',
        alt: 'Video: slow flight over a village drawn in thin white lines. Then color spreads from the terrace of a stone house over the village, the hills and the sea, and the lamps go on.',
        still:
          'A village in 3D at dusk, seen from the air. In front is a stone house with lamps on its terrace and solar panels on its roof. Behind it are hills full of lights, and the sea.',
      },
      flight: {
        caption: 'Panel mounting',
        detail: 'Panels clamped side by side on metal rails.',
        alt: 'Video: slow flight over three groups of dark blue solar panels on a flat roof. Beside it is a roof with red tiles.',
        still: 'Three groups of dark blue solar panels on a flat roof, seen from the air.',
      },
      corner: {
        caption: 'Growatt inverter, Felicity battery',
        detail: 'Lithium battery mounted on the wall.',
        alt: 'A Growatt inverter between a breaker box and a large flat Felicity battery.',
      },
      sunset: {
        caption: 'Wiring at sunset',
        detail: 'From the inverter to the panels.',
        alt: 'Video: a white Deye inverter on a wall, with an open breaker box beside it. Then the camera turns to someone on a ladder who connects cables under solar panels, and on to a red sunset over the city.',
        still: 'A red sunset over the city, seen from under solar panels.',
      },
    },
  },
  guides: {
    name: 'Guides',
    title: 'Guides to solar, electricity and Wi-Fi in Lebanon',
    heading: 'Guides to solar, electricity, Wi-Fi and software in Lebanon',
    description:
      'Short answers to everyday questions about solar power, electricity, Wi-Fi and software in Lebanon, with their sources.',
    way: 'You are here',
    home: 'Home',
    short: 'In short',
    sources: 'Sources',
    source: (number) => `Source ${number}`,
    reviewed: (date) => `Last reviewed on ${date}.`,
    more: 'Read on',
    know: 'Good to know',
    question: 'Do you have a question about this?',
    ask: 'Ask on WhatsApp',
    message: (heading) => `Hello, I have a question about this guide: ${heading}`,
  },
  places: {
    names: {
      tripoli: 'Tripoli',
      akkar: 'Akkar',
      'minieh-danniyeh': 'Minieh-Danniyeh',
      zgharta: 'Zgharta',
      koura: 'Koura',
      batroun: 'Batroun',
      bsharri: 'Bsharri',
    },
    others: 'Other areas',
    all: 'All of Lebanon',
    message: (name) => `Hello, I have a question. The place is in ${name}.`,
  },
  footer: {
    area: 'Where we work',
    privacy: 'Privacy',
    rights: (year) => `© ${year} ElHassan Services`,
  },
  missing: {
    title: 'Page not found',
    text: 'The address may be wrong, or the page may have moved.',
    home: 'Go to the home page',
  },
  assistants: {
    abroad:
      'If you live abroad, we arrange everything with you on WhatsApp and send you photos when the work is finished.',
    languages: 'We answer in Arabic and English.',
    never:
      'We do not offer solar water heaters or payment in installments. We name no prices and no system sizes here, because we study each home or business first.',
  },
};
