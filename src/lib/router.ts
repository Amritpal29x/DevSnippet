import { router } from 'expo-router';

// expo-router typed routes can be strict; keep these as any to avoid friction until
// route files are added.
export function pushToSnippetDetails(id: string) {
  router.push(`/snippets/${id}` as any);
}

export function pushToNewSnippet() {
  router.push('/snippets/create' as any);
}


