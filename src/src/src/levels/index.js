import level1 from './level1.js';
import level2 from './level2.js';
import level3 from './level3.js';

export const LEVELS = [level1, level2, level3];
export const TOTAL_FRAGMENTS = LEVELS.reduce((n, l) => n + l.fragments.length, 0);
export const TOTAL_ROSES = LEVELS.reduce((n, l) => n + (l.roses ? l.roses.length : 0), 0);
