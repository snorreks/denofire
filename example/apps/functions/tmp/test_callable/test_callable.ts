
import { onCall } from 'firebase-functions/https';
import functionStart from '../../src/controllers/callable/test_callable.ts';

export const test_callable = onCall({}, functionStart);
