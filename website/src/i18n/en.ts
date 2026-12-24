import type { Messages } from './messages.ts';

export const en: Messages = {
  meta: {
    title: 'ElHassan Services, Lebanon: solar, electrical, networks, software',
    description:
      'Solar panels and batteries, house wiring, internet and Wi-Fi, custom software and websites. Based in North Lebanon, working across the country.',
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
    hint: { mouse: 'Scroll to go faster or back', touch: 'Tap to pause,\nhold to go faster' },
    start: 'Start',
  },
  message: 'Hello, I have a question.',
  open: {
    title: 'The sun goes down. The lights stay on.',
    text: 'Solar, electrical, networks and software. Based in North Lebanon, working across the country.',
    scroll: 'Scroll down to see what we do',
    swipe: 'Swipe up to see what we do',
    picture:
      'A house with solar panels in the hills of North Lebanon at dusk, its lights on. Behind it, a large lit sign reads ElHassan Services.',
  },
  needs: 'Talk to us if',
  services: {
    solar: {
      name: 'Solar',
      sentence: 'Solar panels, inverters and lithium batteries, for homes and small businesses.',
      needs: ['the power goes out every day', 'your generator bill is too high', 'your battery dies before morning'],
      ask: 'Ask about solar on WhatsApp',
      message: 'Hello, I have a question about solar.',
      more: 'More about solar',
      picture: 'The terrace of the house from above, at noon. The shadow on its floor spells the word Solar.',
    },
    electrical: {
      name: 'Electrical',
      sentence: 'House wiring, three-phase pumps and any other electrical work, from homes to industry.',
      needs: ['your new house needs wiring', 'the breaker keeps tripping', 'you have a water pump to connect'],
      ask: 'Ask about electrical work on WhatsApp',
      message: 'Hello, I have a question about electrical work.',
      more: 'More about electrical work',
      picture:
        'The side wall of the house in the afternoon. Three cables run along it, spell the word Electrical and end in a breaker box.',
    },
    networks: {
      name: 'Networks',
      sentence: 'A fiber or DSL line to your router, then internet for the whole place, by Wi-Fi or cable.',
      needs: [
        'the Wi-Fi does not reach every room',
        'your building needs internet lines',
        'you are opening a shop or an office',
      ],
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
    play: 'Play',
    pause: 'Pause',
    again: 'Play again',
    failed: 'The video did not load.',
  },
  naming: {
    label: 'Write your business name in lights',
    clear: 'Clear',
  },
  contact: {
    name: 'Contact',
    title: 'Tell us what you need.',
    text: [
      'You deal directly with the owner.',
      'We are based in North Lebanon and come to you, with a team if the job needs one.',
    ],
    photo: 'A photo helps: the roof, the breaker box or the router.',
    phone: 'Phone and WhatsApp',
    email: 'Email',
  },
  jobs: {
    title: 'Our work',
    of: 'of',
    previous: 'Previous picture',
    next: 'Next picture',
    close: 'Close',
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
        detail: 'Deye inverter, distribution boards and Dyness battery.',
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
        detail: 'Deye hybrid inverter, with its breakers beside it.',
        alt: 'A hand holds a thick white cable in front of an open Deye inverter. On the right is a box with breakers.',
      },
      building: {
        caption: 'Solar for an apartment building',
        detail: 'Three groups of panels, with room left for the water heaters.',
        alt: 'Three groups of solar panels and three solar water heaters on the flat roof of an apartment building, seen from the air.',
      },
      battery: {
        caption: 'Deye inverter, Dyness battery',
        detail: 'The battery has a breaker of its own.',
        alt: 'Video: the camera moves back from a white Deye inverter. Below it are the breaker boxes, beside it a tall white Dyness battery. A small box with one breaker links the two.',
        still:
          'A white Deye inverter. Below it are the breaker boxes, beside it a tall white Dyness battery. A small box with one breaker links the two.',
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
        caption: 'Panels on a city roof',
        detail: 'The frames are high enough to walk under.',
        alt: 'Video: an orange evening sky over the city, seen from under dark solar panels.',
        still: 'An orange evening sky over the city, seen from under dark solar panels.',
      },
    },
  },
  footer: {
    privacy: 'Privacy',
    rights: (year) => `© ${year} ElHassan Services`,
  },
  missing: {
    title: 'Page not found',
    text: 'The address may be wrong, or the page may have moved.',
    home: 'Go to the home page',
  },
};
