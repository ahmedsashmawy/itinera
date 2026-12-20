export const DEMO_ROLES = [
  'traveler',
  'airline_moderator',
  'hotel_moderator',
  'admin',
] as const;

export type DemoRole = (typeof DEMO_ROLES)[number];

export interface DemoAccountSpec {
  email: string;
  name: string;
  role: 'user' | 'moderator' | 'admin';
  providerType?: 'airline' | 'hotel';
}

export const DEMO_ACCOUNTS: Record<DemoRole, DemoAccountSpec> = {
  traveler: {
    email: 'demo.traveler@itinera.demo',
    name: 'Nour El-Sayed',
    role: 'user',
  },
  airline_moderator: {
    email: 'demo.airline@itinera.demo',
    name: 'Tariq Mansour',
    role: 'moderator',
    providerType: 'airline',
  },
  hotel_moderator: {
    email: 'demo.hotel@itinera.demo',
    name: 'Salma Karim',
    role: 'moderator',
    providerType: 'hotel',
  },
  admin: {
    email: 'demo.admin@itinera.demo',
    name: 'Itinera Demo Admin',
    role: 'admin',
  },
};
