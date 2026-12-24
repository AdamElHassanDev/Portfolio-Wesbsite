import type { Messages } from './messages.ts';

export const en: Messages = {
  meta: {
    title: 'ElHassan Services, Lebanon: solar, electrical, networks, software',
    description:
      'Solar systems, house wiring, internet and Wi-Fi, and custom software. Based in North Lebanon, working across the country.',
  },
  skip: 'Skip to content',
  header: {
    home: 'ElHassan Services, home page',
    services: 'Services',
    theme: 'Theme',
    themes: { system: 'System', light: 'Light', dark: 'Dark' },
    language: 'Language',
  },
  actions: {
    whatsapp: 'Chat on WhatsApp',
    call: 'Call',
    email: 'Send an email',
    next: (name) => `Next: ${name}`,
    stop: 'Stop the animation',
    move: 'Start the animation',
  },
  message: 'Hello, I have a question.',
  open: {
    title: 'The sun goes down. The lights stay on.',
    text: 'Solar, electrical, networks and software. Based in North Lebanon, working across the country.',
    scroll: 'Scroll down to see what we do',
    swipe: 'Swipe up to see what we do',
    picture:
      'A house in the hills of North Lebanon at dusk, with its lights on and the name ElHassan Services as a lit sign behind it.',
  },
  needs: 'Talk to us if',
  services: {
    solar: {
      name: 'Solar',
      sentence: 'Panels, hybrid inverters and lithium batteries, for homes and small businesses.',
      needs: ['the power goes out every day', 'your generator bill is too high', 'you have panels and want a battery'],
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
      sentence: 'Fiber and DSL up to your router, then Wi-Fi and cabling for the whole place.',
      needs: ['the Wi-Fi does not reach every room', 'your building needs internet lines', 'every desk needs a cable'],
      ask: 'Ask about networks on WhatsApp',
      message: 'Hello, I have a question about internet and Wi-Fi.',
      more: 'More about networks',
      picture:
        'The house and its garden from above in the evening. Rings of light spread from the router and spell the word Networks.',
    },
    software: {
      name: 'Software',
      sentence: 'Custom software, websites and apps for your business.',
      needs: [
        'your orders are still in a notebook',
        'you count your stock by hand',
        'customers cannot find you online',
      ],
      ask: 'Ask about software on WhatsApp',
      message: 'Hello, I have a question about software for my business.',
      more: 'Software we can build',
      picture: 'A large apartment building at night. Its lit windows spell the word Software.',
    },
  },
  films: {
    play: 'Play the video',
    pause: 'Pause the video',
    failed: 'The video did not load.',
    roof: {
      label: 'Video: solar panels on a real roof, seen from the air',
      caption: 'One of our solar roofs',
    },
    cupboard: {
      label: 'Video: two breaker boxes in a cupboard',
      caption: 'One of our breaker boxes',
    },
  },
  naming: {
    label: 'Type the name of your business',
    hint: 'Watch the building.',
    clear: 'Clear',
  },
  contact: {
    title: 'Tell us what you need.',
    text: [
      'You deal directly with the owner.',
      'We come to you from North Lebanon, with a team when the job needs one.',
    ],
    photo: 'A photo helps: the roof, the breaker box, the router.',
    phone: 'Phone and WhatsApp',
    email: 'Email',
  },
  jobs: {
    title: 'Our work',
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
    privacy: 'Privacy',
    rights: (year) => `© ${year} ElHassan Services`,
  },
  missing: {
    title: 'Page not found',
    text: 'The address may be wrong, or the page has moved.',
    home: 'Go to the home page',
  },
};
