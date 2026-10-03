import { z } from 'zod';

/**
 * Curated 60 family-friendly adjectives & 60 animals.
 * Produces 60 * 60 * 100 = 360,000 unique anonymous handle combinations per batch.
 */
export const HANDLE_ADJECTIVES = [
  'Red', 'Silent', 'Cosmic', 'Rapid', 'Hidden', 'Lunar', 'Amber', 'Clever',
  'Midnight', 'Electric', 'Solar', 'Mystic', 'Brave', 'Gentle', 'Swift', 'Golden',
  'Silver', 'Crystal', 'Shadow', 'Bright', 'Calm', 'Mighty', 'Noble', 'Wild',
  'Frosty', 'Velvet', 'Astral', 'Emerald', 'Ruby', 'Neon', 'Echo', 'Vibrant',
  'Serene', 'Radiant', 'Stellar', 'Nimble', 'Epic', 'Chill', 'Vivid', 'Quiet',
  'Brisk', 'Sonic', 'Hyper', 'Delta', 'Nova', 'Rustic', 'Glacial', 'Sunny',
  'Breezy', 'Wandering', 'Lucky', 'Iron', 'Titan', 'Zephyr', 'Copper', 'Cobalt',
  'Blazing', 'Dusk', 'Dawn', 'Zen',
] as const;

export const HANDLE_ANIMALS = [
  'Fox', 'Otter', 'Falcon', 'Panda', 'Tiger', 'Heron', 'Lynx', 'Raven',
  'Koala', 'Wolf', 'Eagle', 'Badger', 'Dolphin', 'Hawk', 'Jaguar', 'Penguin',
  'Cheetah', 'Leopard', 'Moose', 'Beaver', 'Orca', 'Owl', 'Puma', 'Stag',
  'Badger', 'Bison', 'Cobra', 'Crane', 'Dragon', 'Gecko', 'Ibex', 'Kestrel',
  'Llama', 'Marten', 'Newt', 'Osprey', 'Puffin', 'Quail', 'Robin', 'Seal',
  'Toucan', 'Viper', 'Walrus', 'Zebra', 'Finch', 'Gazelle', 'Hedgehog', 'Lemur',
  'Meerkat', 'Narwhal', 'Pelican', 'Quokka', 'Sparrow', 'Tapir', 'Wombat', 'Yak',
  'Swift', 'Parrot', 'Mongoose', 'Beetle',
] as const;

/** Shape: PascalCase Adjective + PascalCase Animal + 2 digits, e.g. "RedFox42" */
export const handleSchema = z
  .string()
  .regex(/^[A-Z][a-zA-Z]+[A-Z][a-zA-Z]+\d{2}$/, 'Handle must look like "RedFox42"')
  .max(32);

export type Handle = z.infer<typeof handleSchema>;

export const sampleHandleInputSchema = z.object({
  seed: z.number().int().nonnegative(),
});

export type SampleHandleInput = z.infer<typeof sampleHandleInputSchema>;

/**
 * Builds a deterministic anonymous handle from an integer seed.
 */
export function makeSampleHandle(input: SampleHandleInput): Handle {
  const { seed } = sampleHandleInputSchema.parse(input);
  const adjIndex = seed % HANDLE_ADJECTIVES.length;
  const animalIndex = Math.floor(seed / HANDLE_ADJECTIVES.length) % HANDLE_ANIMALS.length;
  const digits = String(seed % 100).padStart(2, '0');

  const adjective = HANDLE_ADJECTIVES[adjIndex] ?? 'Red';
  const animal = HANDLE_ANIMALS[animalIndex] ?? 'Fox';

  return `${adjective}${animal}${digits}`;
}