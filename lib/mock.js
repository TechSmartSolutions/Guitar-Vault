// Sample rows used by local dev when NOTION_TOKEN is not set.
const guitars = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Blackguard Tele',
    brand: 'Fender',
    model: 'American Vintage II 1951 Telecaster',
    pickups: 'Pure Vintage ’51 single coils',
    playability: 'Easy',
    resaleValue: 1850,
    favorite: true,
    notes: 'Brass saddles intonated last spring. Slight buzz on the low E above the 15th fret when played hard.',
    photo: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Goldtop',
    brand: 'Gibson',
    model: 'Les Paul Standard ’50s',
    pickups: 'Burstbucker 1 & 2',
    playability: 'Hard',
    resaleValue: 2300,
    favorite: false,
    notes: 'Nut binding on the G string. Due for a fret level before the next gig.',
    photo: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    name: 'Parlor Acoustic',
    brand: 'Martin',
    model: '000-15M',
    pickups: 'None',
    playability: 'Easy',
    resaleValue: 1200,
    favorite: false,
    notes: null,
    photo: null,
  },
];

export const mockList = async () => structuredClone(guitars);

export async function mockSetFavorite(id, favorite) {
  const g = guitars.find((x) => x.id === id);
  if (!g) throw Object.assign(new Error('Not found'), { status: 404 });
  g.favorite = favorite;
  return { id, favorite };
}
