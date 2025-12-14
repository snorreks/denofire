
import { onRequest } from 'firebase-functions/https';
import functionStart from '../../src/controllers/api/test_api.ts';

export const test_api = onRequest({'region': 'europe-west1',}, functionStart);
