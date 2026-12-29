/**
 * M. Chinnaswamy Stadium, Bengaluru — 3D scene & seating configuration
 */
export default {
  id: 'chinnaswamy',
  name: 'M. Chinnaswamy Stadium',
  shortName: 'Chinnaswamy',
  city: 'Bengaluru, Karnataka',
  capacity: 40000,
  established: 1969,
  scenery: 'urban',
  description:
    'High-scoring Garden City cauldron famous for short boundaries, electric night atmospheres, and close-up lower bowls.',
  modelPath: 'assets/models/chinnaswamy.glb',
  matchInfo: {
    title: 'Bengaluru vs Mumbai — Garden City Clash',
    date: 'Thu, 23 Apr · 7:30 PM IST',
    format: 'T20'
  },
  theme: {
    primary: '#ef4444',
    accent: '#facc15',
    turf: '#1f7f3f',
    turfStripe: '#268f48',
    pitch: '#d5b78e',
    roofColor: '#f1f5f9',
    bowlColor: '#1f1924'
  },
  field: {
    radiusX: 41,
    radiusZ: 38,
    pitchLength: 14,
    pitchWidth: 2.6
  },
  camera: {
    initialPosition: [0, 48, 80],
    target: [0, 2, 0],
    minDistance: 20,
    maxDistance: 140
  },
  cameraPresets: [
    { id: 'overview', label: 'Aerial Bowl', position: [0, 48, 80], target: [0, 2, 0] },
    { id: 'pitch', label: 'Pitch Side', position: [0, 7, 25], target: [0, 1.5, -10] },
    { id: 'pavilion', label: 'Pavilion Terrace', position: [0, 21, -58], target: [0, 1, 0] },
    { id: 'beml', label: 'P1 / BEML End', position: [54, 24, 24], target: [0, 1, 0] }
  ],
  floodlights: [
    { angle: 40, distance: 63, height: 41 },
    { angle: 140, distance: 63, height: 41 },
    { angle: 220, distance: 63, height: 41 },
    { angle: 320, distance: 63, height: 41 }
  ],
  stands: [
    {
      id: 'pavilion-terrace',
      name: 'Pavilion Terrace',
      tier: 'Corporate & VIP',
      price: 9000,
      color: '#facc15',
      startAngle: 232,
      endAngle: 308,
      innerRadius: 45,
      rows: 7,
      seatsPerRow: 22,
      elevationStart: 4,
      rowRise: 0.92,
      seatDepth: 1.5,
      hasRoof: true,
      bookedRatio: 0.44
    },
    {
      id: 'p1-stand',
      name: 'P1 & Corporate Stand',
      tier: 'Club Tier',
      price: 4800,
      color: '#ef4444',
      startAngle: 314,
      endAngle: 42,
      innerRadius: 46,
      rows: 9,
      seatsPerRow: 26,
      elevationStart: 3.4,
      rowRise: 0.88,
      seatDepth: 1.48,
      hasRoof: true,
      bookedRatio: 0.38
    },
    {
      id: 'beml-stand',
      name: 'B & C Lower Bowl',
      tier: 'Lower Bowl',
      price: 2300,
      color: '#22c55e',
      startAngle: 48,
      endAngle: 132,
      innerRadius: 46,
      rows: 10,
      seatsPerRow: 28,
      elevationStart: 3.0,
      rowRise: 0.85,
      seatDepth: 1.45,
      hasRoof: true,
      bookedRatio: 0.31
    },
    {
      id: 'west-upper',
      name: 'D & E Upper Stand',
      tier: 'Upper Deck',
      price: 1700,
      color: '#38bdf8',
      startAngle: 138,
      endAngle: 226,
      innerRadius: 46,
      rows: 10,
      seatsPerRow: 28,
      elevationStart: 3.4,
      rowRise: 0.88,
      seatDepth: 1.45,
      hasRoof: true,
      bookedRatio: 0.24
    }
  ]
};
