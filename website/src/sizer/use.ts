// What the things in a home use: rules of thumb on the careful side. Where a number comes from stands beside it.

/** What the home is like. It decides how much the light, television, internet and all small things use together. */
export type Kind = 'flat' | 'house' | 'large' | 'shop';

export interface Use {
  /** kWh a day. */
  energy: number;
  /** The part of it that is used while the panels give nothing. */
  night: number;
  /** kW while it runs. */
  power: number;
}

export const SMALL: Record<Kind, Use> = {
  flat: { energy: 2.5, night: 0.7, power: 0.4 },
  house: { energy: 3.5, night: 0.7, power: 0.6 },
  large: { energy: 5, night: 0.7, power: 0.8 },
  shop: { energy: 3, night: 0.4, power: 0.5 },
};

/** The generator subscription that people name when they speak of such a home. */
export const AMPERES: Record<Kind, number> = { flat: 5, house: 10, large: 15, shop: 10 };

/** The average one sold in the EU needed 1.3 in 1990 and 0.5 in 2020. A large one in a warm kitchen needs more. */
export const FRIDGE: Use = { energy: 1.5, night: 0.6, power: 0.15 };

/** With a glass door, 350 litres, in a warm shop. The EU allows a new one 3.7, and allowed 4.6 until 2023. */
export const SHOWCASE: Use = { energy: 4, night: 0.5, power: 0.35 };

/** One wash a day: 0.4 with a new machine, 1.3 with one from 1995. It heats its water with 2 kW. */
export const WASHER: Use = { energy: 0.8, night: 0, power: 2 };

/** One horsepower for about an hour, which fills the tank on the roof. */
export const PUMP: Use = { energy: 1, night: 0, power: 1.1 };

/** 80 litres made warmer by 45 °C take 4.2, and the tank loses the rest. */
export const HEATER: Use = { energy: 5, night: 0, power: 2 };

/** One baking and one meal a day. */
export const COOKER: Use = { energy: 1.5, night: 0, power: 2.5 };

/** One air conditioner of 12,000 BTU: kWh in an hour, and kW when it starts to cool a warm room. */
export const AIR = { energy: 0.6, power: 1.1 };

/** What the inverter needs for itself, day and night. */
export const INVERTER = { energy: 1, night: 0.6 };
