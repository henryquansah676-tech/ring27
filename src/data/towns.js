// Ghana towns & cities — coordinates in decimal degrees (WGS84).
// Used for precise eclipse circumstances and weather lookups.
export const TOWNS = [
  { name: 'Accra', region: 'Greater Accra', lat: 5.6037, lon: -0.1870 },
  { name: 'Tema', region: 'Greater Accra', lat: 5.6699, lon: -0.0166 },
  { name: 'Cape Coast', region: 'Central', lat: 5.1053, lon: -1.2466 },
  { name: 'Elmina', region: 'Central', lat: 5.0833, lon: -1.3500 },
  { name: 'Kumasi', region: 'Ashanti', lat: 6.6885, lon: -1.6244 },
  { name: 'Obuasi', region: 'Ashanti', lat: 6.2000, lon: -1.6667 },
  { name: 'Koforidua', region: 'Eastern', lat: 6.0833, lon: -0.2667 },
  { name: 'Nkawkaw', region: 'Eastern', lat: 6.5500, lon: -0.6333 },
  { name: 'Sogakope', region: 'Volta', lat: 5.9833, lon: 0.6333 },
  { name: 'Ho', region: 'Volta', lat: 6.6000, lon: 0.4667 },
  { name: 'Dambai', region: 'Oti', lat: 8.2500, lon: 0.1667 },
  { name: 'Sekondi-Takoradi', region: 'Western', lat: 4.8961, lon: -1.7596 },
  { name: 'Axim', region: 'Western', lat: 4.8667, lon: -2.2333 },
  { name: 'Sefwi Wiawso', region: 'Western North', lat: 6.1333, lon: -2.3167 },
  { name: 'Sunyani', region: 'Bono', lat: 7.3370, lon: -2.3266 },
  { name: 'Techiman', region: 'Bono East', lat: 7.5833, lon: -1.9333 },
  { name: 'Goaso', region: 'Ahafo', lat: 6.8000, lon: -2.5333 },
  { name: 'Tamale', region: 'Northern', lat: 9.4034, lon: -0.8424 },
  { name: 'Yendi', region: 'Northern', lat: 9.4333, lon: -0.0167 },
  { name: 'Damongo', region: 'Savannah', lat: 9.0000, lon: -1.8333 },
  { name: 'Nalerigu', region: 'North East', lat: 10.5167, lon: -0.9667 },
  { name: 'Bolgatanga', region: 'Upper East', lat: 10.7856, lon: -0.8514 },
  { name: 'Wa', region: 'Upper West', lat: 10.0601, lon: -2.5099 },
  { name: 'Tumu', region: 'Upper West', lat: 10.3167, lon: -2.1333 },
];

export function townByName(name) {
  return TOWNS.find((t) => t.name === name) || null;
}
