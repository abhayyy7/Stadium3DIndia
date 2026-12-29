/**
 * Wankhede Stadium, Mumbai — 3D scene & seating configuration
 */
export default {
  id: 'wankhede',
  name: 'Wankhede Stadium',
  shortName: 'Wankhede',
  city: 'Mumbai, Maharashtra',
  capacity: 33108,
  established: 1974,
  description:
    'Iconic sea-breeze venue in South Mumbai with steep, close-to-the-action stands and the historic Garware Pavilion.',
  modelPath: 'assets/models/wankhede.glb',
  matchInfo: {
    title: 'Mumbai vs Chennai — T20 Night Clash',
    date: 'Sat, 18 Apr · 7:30 PM IST',
    format: 'T20'
  },
  theme: {
    primary: '#0ea5e9',
    accent: '#f59e0b',
    turf: '#1f7a3e',
    turfStripe: '#258746',
    pitch: '#d2b48c',
    roofColor: '#e2e8f0',
    bowlColor: '#1e293b'
  },
  field: {
    radiusX: 44,
    radiusZ: 39,
    pitchLength: 14,
    pitchWidth: 2.6
  },
  camera: {
    initialPosition: [0, 52, 84],
    target: [0, 2, 0],
    minDistance: 22,
    maxDistance: 145
  },
  cameraPresets: [
    { id: 'overview', label: 'Aerial Bowl', position: [0, 52, 84], target: [0, 2, 0] },
    { id: 'pitch', label: 'Pitch Side', position: [0, 7, 26], target: [0, 1.5, -10] },
    { id: 'pavilion', label: 'Garware Pavilion', position: [0, 22, -62], target: [0, 1, 0] },
    { id: 'north', label: 'North Stand', position: [56, 26, 28], target: [0, 1, 0] }
  ],
  floodlights: [
    { angle: 38, distance: 66, height: 42 },
    { angle: 142, distance: 66, height: 42 },
    { angle: 218, distance: 66, height: 42 },
    { angle: 322, distance: 66, height: 42 }
  ],
  stands: [
    {
      id: 'garware-pavilion',
      name: 'Garware Pavilion',
      tier: 'VIP Pavilion',
      price: 8500,
      color: '#f59e0b',
      startAngle: 232,
      endAngle: 308,
      innerRadius: 48,
      rows: 7,
      seatsPerRow: 22,
      elevationStart: 4,
      rowRise: 0.95,
      seatDepth: 1.55,
      hasRoof: true,
      bookedRatio: 0.35
    },
    {
      id: 'sachin-stand',
      name: 'Sachin Tendulkar Stand',
      tier: 'Club Tier',
      price: 4500,
      color: '#0ea5e9',
      startAngle: 314,
      endAngle: 42,
      innerRadius: 49,
      rows: 9,
      seatsPerRow: 28,
      elevationStart: 3.5,
      rowRise: 0.9,
      seatDepth: 1.5,
      hasRoof: true,
      bookedRatio: 0.42
    },
    {
      id: 'north-stand',
      name: 'North Stand',
      tier: 'Lower Bowl',
      price: 2200,
      color: '#22c55e',
      startAngle: 48,
      endAngle: 132,
      innerRadius: 49,
      rows: 10,
      seatsPerRow: 28,
      elevationStart: 3,
      rowRise: 0.85,
      seatDepth: 1.45,
      hasRoof: true,
      bookedRatio: 0.28
    },
    {
      id: 'sunil-gavaskar-stand',
      name: 'Sunil Gavaskar Stand',
      tier: 'Upper Deck',
      price: 1600,
      color: '#a855f7',
      startAngle: 138,
      endAngle: 226,
      innerRadius: 49,
      rows: 10,
      seatsPerRow: 28,
      elevationStart: 3.5,
      rowRise: 0.9,
      seatDepth: 1.45,
      hasRoof: true,
      bookedRatio: 0.22
    }
  ]
};
