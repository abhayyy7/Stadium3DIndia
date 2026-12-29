import wankhede from './wankhede.js';
import edenGardens from './eden-gardens.js';
import narendraModi from './narendra-modi.js';
import chinnaswamy from './chinnaswamy.js';

export const STADIUMS = [
  wankhede,
  edenGardens,
  narendraModi,
  chinnaswamy
];

export const STADIUM_BY_ID = Object.fromEntries(STADIUMS.map((s) => [s.id, s]));
