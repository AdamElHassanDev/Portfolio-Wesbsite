import { INDEXNOW_KEY } from '../content/site.ts';

export const getStaticPaths = () => [{ params: { key: INDEXNOW_KEY } }];

export const GET = () => new Response(INDEXNOW_KEY);
