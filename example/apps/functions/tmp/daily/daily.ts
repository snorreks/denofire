
import { onSchedule } from 'firebase-functions/scheduler';
import functionStart from '../../src/controllers/scheduler/daily.ts';

export const daily = onSchedule({'schedule': 'every day 00:00','timeoutSeconds': 540,'memory': '1GiB',}, functionStart);
