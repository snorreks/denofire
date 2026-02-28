
import { onDocumentCreated } from 'firebase-functions/firestore';
import functionStart from '../../src/controllers/firestore/users/[uid]/created.ts';

export const users_created = onDocumentCreated({'document': 'users/{uid}',}, functionStart);
