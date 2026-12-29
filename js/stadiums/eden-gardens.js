/**
 * Eden Gardens, Kolkata — 3D scene & seating configuration
 */
export default {
  id: 'eden-gardens',
  name: 'Eden Gardens',
  shortName: 'Eden Gardens',
  city: 'Kolkata, West Bengal',
  capacity: 68000,
  established: 1864,
  description:
    'Historic "Mecca of Indian Cricket" featuring expansive multi-tier bowls, the B.C. Roy Club House, and sweeping sightlines.',
  modelPath: 'assets/models/eden-gardens.glb',
  matchInfo: {
    title: 'Kolkata vs Bengaluru — Evening Thriller',
    date: 'Sun, 26 Apr · 7:30 PM IST',
    format: 'T20'
  },
  theme: {
    primary: '#8b5cf6',
    accent: '#eab308',
    turf: '#1a6e37',
    turfStripe: '#217d41',
    pitch: '#cfb084',
    roofColor: '#f1f5f9',
    bowlColor: '#1e1b2e'
  },
  field: {
    radiusX: 48,
    radiusZ: 45,
    pitchLength: 14.5,
    pitchWidth: 2.6
  },
  camera: {
    initialPosition: [0, 58, 96],
    target: [0, 2, 0],
    minDistance: 24,
    maxDistance: 165
  },
  cameraPresets: [
    { id: 'overview', label: 'Aerial Bowl', position: [0, 58, 96], target: [0, 2, 0] },
    { id: 'pitch', label: 'Pitch Side', position: [0, 7.5, 29], target: [0, 1.5, -10] },
    { id: 'clubhouse', label: 'B.C. Roy Club House', position: [0, 24, -70], target: [0, 1, 0] },
    { id: 'highcourt', label: 'High Court End', position: [-64, 30, 32], target: [0, 1, 0] }
  ],
  floodlights: [
    { angle: 42, distance: 74, height: 48 },
    { angle: 138, distance: 74, height: 48 },
    { angle: 222, distance: 74, height: 48 },
    { angle: 318, distance: 74, height: 48 }
  ],
  stands: [
    {
      id: 'bc-roy-clubhouse',
      name: 'B.C. Roy Club House',
      tier: 'Corporate Box',
      price: 9500,
      color: '#eab308',
      startAngle: 235,
      endAngle: 305,
      innerRadius: 53,
      rows: 7,
      seatsPerRow: 24,
      elevationStart: 4.5,
      rowRise: 0.95,
      seatDepth: 1.55,
      hasRoof: true,
      bookedRatio: 0.4
    },
    {
      id: 'block-b-east',
      name: 'Block B & C (East)',
      tier: 'Lower Tier',
      price: 3200,
      color: '#06b6d4',
      startAngle: 310,
      endAngle: 45,
      innerRadius: 54,
      rows: 11,
      seatsPerRow: 32,
      elevationStart: 3.2,
      rowRise: 0.85,
      seatDepth: 1.5,
      hasRoof: true,
      bookedRatio: 0.32
    },
    {
      id: 'high-court-end',
      name: 'Block F & G (High Court)',
      tier: 'General Bowl',
      price: 1500,
      color: '#10b981',
      startAngle: 50,
      endAngle: 130,
      innerRadius: 54,
      rows: 11,
      seatsPerRow: 30,
      elevationStart: 3.2,
      rowRise: 0.85,
      seatDepth: 1.5,
      hasRoof: true,
      bookedRatio: 0.25
    },
    {
      id: 'block-k-west',
      name: 'Block K & L (West)',
      tier: 'Upper Tier',
      price: 2400,
      color: '#8b5cf6',
      startAngle: 135,
      endAngle: 230,
      innerRadius: 54,
      rows: 11,
      seatsPerRow: 32,
      elevationStart: 3.5,
      rowRise: 0.88,
      seatDepth: 1.5,
      hasRoof: true,
      bookedRatio: 0.3
    }
  ]
};
