import type { Messages } from './messages.ts';

export const fr: Messages = {
  meta: {
    title: 'ElHassan Services: solar, electrical, networks and software in Lebanon',
    description:
      'Solar systems, electrical work, home and office networks, and software made to order. Based in North Lebanon, working all over the country. Write on WhatsApp.',
  },
  skip: 'Skip to the text',
  header: {
    home: 'ElHassan Services, home page',
    services: 'Services',
    theme: 'Theme',
    themes: { system: 'System', light: 'Light', dark: 'Dark' },
    language: 'Language',
  },
  actions: {
    whatsapp: 'Write on WhatsApp',
    call: 'Call',
    email: 'Send an email',
    next: (name) => `Next: ${name}`,
    stop: 'Stop the movement',
    move: 'Let it move',
  },
  message: 'Hello, I have a question.',
  open: {
    title: 'The sun goes down. The lights stay on.',
    text: 'Solar, electrical work, networks and software. Based in North Lebanon, working all over the country.',
    scroll: 'Scroll down to see what we do',
    swipe: 'Swipe up to see what we do',
    picture:
      'A house in the hills of North Lebanon at dusk, with its lights on and the name ElHassan Services as a lit sign behind it.',
  },
  needs: 'Write to us if',
  services: {
    solar: {
      name: 'Solar',
      sentence: 'Panels, hybrid inverters and lithium batteries, for homes and small businesses.',
      needs: ['the power cuts every day', 'the generator bill is too high', 'you have panels and want a battery'],
      ask: 'Ask about solar on WhatsApp',
      message: 'Hello, I have a question about solar.',
      more: 'How solar works',
      picture: 'The house from above at noon. Letters over the terrace throw a shadow on the floor that reads Solar.',
    },
    electrical: {
      name: 'Electrical',
      sentence: 'House wiring, three-phase pumps and any other electrical work, from homes to industry.',
      needs: ['your new house needs wiring', 'the breaker keeps tripping', 'your pump needs three-phase power'],
      ask: 'Ask about electrical work on WhatsApp',
      message: 'Hello, I have a question about electrical work.',
      more: 'More about electrical work',
      picture:
        'The side wall of the house in the afternoon. Three cables run along it, write the word Electrical and end in the breaker box.',
    },
    networks: {
      name: 'Networks',
      sentence: 'Fiber and DSL up to your router, then Wi-Fi and cabling that reach the whole place.',
      needs: ['the Wi-Fi does not reach the bedroom', 'your building needs internet lines', 'every desk needs a cable'],
      ask: 'Ask about networks on WhatsApp',
      message: 'Hello, I have a question about internet and Wi-Fi.',
      more: 'More about networks',
      picture:
        'The house and its garden from above in the evening. Rings of light spread from the router and spell the word Networks.',
    },
    software: {
      name: 'Software',
      sentence: 'Software made to order for your business.',
      needs: [
        'your orders are still in a notebook',
        'you count your stock by hand',
        'customers cannot find you online',
      ],
      ask: 'Ask about software on WhatsApp',
      message: 'Hello, I have a question about software for my business.',
      more: 'What we can build',
      picture: 'A large apartment building at night. Its lit windows spell the word Software.',
    },
  },
  films: {
    play: 'Play the film',
    pause: 'Stop the film',
    failed: 'The film did not load. The picture shows the same place.',
    roof: {
      label: 'Film: solar panels on a real roof, seen from the air',
      caption: 'The house above is a drawing. This is one of our roofs.',
    },
    cupboard: {
      label: 'Film: two breaker boxes in a cupboard',
      caption: 'The wall was a drawing. This is one of our breaker boxes.',
    },
  },
  naming: {
    label: 'Type the name of your business',
    hint: 'The building writes it in its windows.',
    clear: 'Start again',
  },
  contact: {
    title: 'Tell us what you need.',
    text: [
      'You talk to the owner directly. When a job is big, a team comes along.',
      'There is no shop to visit: we come to you.',
    ],
    photo: 'A photo helps: your roof, your breaker box or your router.',
    phone: 'Phone and WhatsApp',
    email: 'Email',
  },
  jobs: {
    title: 'Real jobs',
    text: 'Photos of our own work.',
    items: {
      roof: {
        caption: 'Ten panels above a flat roof',
        alt: 'Two rows of dark solar panels on a steel frame above a flat roof, seen from the air.',
      },
      battery: {
        caption: 'Inverter and battery side by side',
        alt: 'A white Deye inverter on a wall with its cables in grey conduits, and a white Dyness battery standing next to it.',
      },
      corner: {
        caption: 'Inverter, breakers and a wall battery',
        alt: 'A Growatt inverter between a breaker box and a large flat battery, with short, tidy cables.',
      },
      basement: {
        caption: 'Battery under the inverter',
        alt: 'A white Dyness battery on wheels under a Growatt inverter, with a small breaker box beside them.',
      },
      hallway: {
        caption: 'A whole system on one narrow wall',
        alt: 'On a tiled wall: an inverter on top, breakers under it and a slim battery on the floor.',
      },
      terminals: {
        caption: 'Connecting an inverter',
        alt: 'A hand guides a grey cable into the open terminals of a Deye inverter.',
      },
      breakers: {
        caption: 'Two breaker boxes in a cupboard',
        alt: 'Two breaker boxes with clear doors in a grey cupboard. Red digits show the voltage.',
      },
    },
  },
  footer: {
    note: 'The house on this page is drawn by code. The photos and films show our own work.',
    privacy: 'Privacy',
    rights: (year) => `© ${year} ElHassan Services`,
  },
  missing: {
    title: 'This page is not here.',
    text: 'The address may have a typing mistake, or the page has moved.',
    home: 'Go to the home page',
  },
};
