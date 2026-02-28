
import { onDocumentDeleted } from 'firebase-functions/firestore';
import functionStart from '../../src/controllers/firestore/users/[uid]/deleted.ts';

export const users_deleted = onDocumentDeleted({'document': 'users/{uid}',}, functionStart);
