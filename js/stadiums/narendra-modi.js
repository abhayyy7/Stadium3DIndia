/**
 * Narendra Modi Stadium, Ahmedabad — 3D scene & seating configuration
 */
export default {
  id: 'narendra-modi',
  name: 'Narendra Modi Stadium',
  shortName: 'Narendra Modi',
  city: 'Ahmedabad, Gujarat',
  capacity: 132000,
  established: 2020,
  description:
    'The world’s largest cricket stadium with an unobstructed 360° dual-tier bowl, circular LED roof ring, and grand central pitch.',
  modelPath: 'assets/models/narendra-modi.glb',
  matchInfo: {
    title: 'Gujarat vs Hyderabad — Grand Finale Preview',
    date: 'Sun, 3 May · 7:30 PM IST',
    format: 'T20'
  },
  theme: {
    primary: '#f97316',
    accent: '#38bdf8',
    turf: '#1d763c',
    turfStripe: '#248446',
    pitch: '#d4b58b',
    roofColor: '#f8fafc',
    bowlColor: '#0f172a'
  },
  field: {
    radiusX: 50,
    radiusZ: 50,
    pitchLength: 15,
    pitchWidth: 2.6
  },
  camera: {
    initialPosition: [0, 66, 108],
    target: [0, 2, 0],
    minDistance: 26,
    maxDistance: 185
  },
  cameraPresets: [
    { id: 'overview', label: 'Aerial Bowl', position: [0, 66, 108], target: [0, 2, 0] },
    { id: 'pitch', label: 'Pitch Side', position: [0, 8, 32], target: [0, 1.5, -10] },
    { id: 'adani-end', label: 'Adani Pavilion', position: [0, 26, -78], target: [0, 1, 0] },
    { id: 'reliance-end', label: 'Reliance End', position: [68, 34, 42], target: [0, 1, 0] }
  ],
  floodlights: [
    { angle: 0, distance: 80, height: 50 },
    { angle: 90, distance: 80, height: 50 },
    { angle: 180, distance: 80, height: 50 },
    { angle: 270, distance: 80, height: 50 }
  ],
  stands: [
    {
      id: 'adani-pavilion',
      name: 'Adani Pavilion End',
      tier: 'President & VIP',
      price: 12000,
      color: '#f97316',
      startAngle: 230,
      endAngle: 310,
      innerRadius: 56,
      rows: 8,
      seatsPerRow: 28,
      elevationStart: 4.5,
      rowRise: 0.95,
      seatDepth: 1.55,
      hasRoof: true,
      bookedRatio: 0.45
    },
    {
      id: 'east-lower',
      name: 'East Stand',
      tier: 'Lower Bowl',
      price: 3800,
      color: '#38bdf8',
      startAngle: 315,
      endAngle: 45,
      innerRadius: 56,
      rows: 12,
      seatsPerRow: 34,
      elevationStart: 3.5,
      rowRise: 0.88,
      seatDepth: 1.5,
      hasRoof: true,
      bookedRatio: 0.34
    },
    {
      id: 'reliance-end',
      name: 'Reliance End',
      tier: 'Club & Upper',
      price: 2800,
      color: '#10b981',
      startAngle: 50,
      endAngle: 130,
      innerRadius: 56,
      rows: 12,
      seatsPerRow: 32,
      elevationStart: 3.5,
      rowRise: 0.88,
      seatDepth: 1.5,
      hasRoof: true,
      bookedRatio: 0.27
    },
    {
      id: 'west-upper',
      name: 'West Grand Tier',
      tier: 'Grand Tier',
      price: 1800,
      color: '#e11d48',
      startAngle: 135,
      endAngle: 225,
      innerRadius: 56,
      rows: 12,
      seatsPerRow: 34,
      elevationStart: 3.5,
      rowRise: 0.88,
      seatDepth: 1.5,
      hasRoof: true,
      bookedRatio: 0.22
    }
  ]
};
