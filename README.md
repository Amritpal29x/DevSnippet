# Snippet Vault

Snippet Vault is an offline-first Expo application for saving, organizing, exporting, and understanding reusable code snippets on device.

## Features

- Create, edit, delete, search, and favorite snippets.
- Store snippets locally in SQLite.
- Attach screenshots and manage local resources with Expo FileSystem.
- Save reusable templates and exported snippet files locally.
- Export snippets as `.txt`, `.js`/`.ts`, or `.json`.
- Share exported snippets with other apps.
- Generate AI explanations, summaries, and improvement suggestions.
- Fall back to local on-device explanations when no API key is configured.
- Store app preferences in AsyncStorage and sensitive AI settings in SecureStore.

## Run

```bash
npm install
npm run web
```

For native testing:

```bash
npm run android
npm run ios
```

## Validate

```bash
npm run typecheck
npm run lint
npx expo export --platform web --output-dir dist-check
```

`npm run lint` is configured as a local TypeScript validation command so it works without downloading ESLint configuration during review.

## Main Screens

- Home: searchable snippet library and language filters.
- New Snippet: snippet creation with code preview and tags.
- Snippet Details: edit, favorite, attach image, AI insight, export, share, and save exports.
- Favorites: focused list of starred snippets.
- Files: folder-based local file manager for resources and templates.
- Settings: theme/app preferences and AI provider credentials.
