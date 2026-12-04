import { mountFocusTimer } from './focus-timer.mjs';

mountFocusTimer({ onBreak: () => { location.href = './?practice=focus-break'; } }).update();
