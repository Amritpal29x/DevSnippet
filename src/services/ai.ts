import * as SecureStore from 'expo-secure-store';

import type { Snippet } from '@/repositories/SnippetRepository';

export const AI_PROVIDER_KEY = 'ai_provider';
export const AI_API_KEY_KEY = 'ai_api_key';

export type AIPromptType = 'explanation' | 'summary' | 'improvements';

async function getSecret(key: string) {
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

function offlineExplanation(snippet: Snippet, type: AIPromptType) {
  const tags = snippet.tags.length ? snippet.tags.join(', ') : 'no tags';
  const lineCount = snippet.code.split(/\r?\n/).filter(Boolean).length;

  if (type === 'summary') {
    return `Local summary\n\n${snippet.title} is a ${snippet.language} snippet with ${lineCount} meaningful line(s). It is tagged with ${tags}. The code appears ready to reuse as a local reference, and this response was generated on-device because no AI call was available.`;
  }

  if (type === 'improvements') {
    return `Local improvement suggestions\n\n- Add a short usage note above the snippet if you reuse it often.\n- Include expected inputs and outputs in comments when the behavior is not obvious.\n- Consider extracting magic values into named constants.\n- Add a tag for the framework or runtime if this depends on one.`;
  }

  return `Local explanation\n\nThis ${snippet.language} snippet named "${snippet.title}" contains ${lineCount} meaningful line(s). It is stored offline in SQLite, can be edited without a network connection, and can be exported or shared from the details screen. Configure an AI provider in Settings to replace this local explanation with a model-generated response.`;
}

function promptFor(snippet: Snippet, type: AIPromptType) {
  const task =
    type === 'summary'
      ? 'Write a concise summary of what this code does.'
      : type === 'improvements'
        ? 'Suggest practical improvements, risks, and refactors for this code.'
        : 'Explain this code clearly for a developer who wants to understand and reuse it.';

  return `${task}\n\nLanguage: ${snippet.language}\nTags: ${snippet.tags.join(', ')}\nTitle: ${snippet.title}\n\nCode:\n${snippet.code}`;
}

export async function generateSnippetInsight(snippet: Snippet, type: AIPromptType) {
  const provider = (await getSecret(AI_PROVIDER_KEY))?.trim() || 'local';
  const apiKey = (await getSecret(AI_API_KEY_KEY))?.trim();

  if (!apiKey || provider.toLowerCase() !== 'openai') {
    return { provider: 'local', content: offlineExplanation(snippet, type) };
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content:
              'You explain code snippets for a mobile developer utility app. Be clear, practical, and concise.',
          },
          { role: 'user', content: promptFor(snippet, type) },
        ],
        temperature: 0.2,
      }),
    });

    if (!response.ok) {
      throw new Error(`AI provider returned ${response.status}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    return {
      provider: 'openai',
      content: typeof content === 'string' && content.trim() ? content.trim() : offlineExplanation(snippet, type),
    };
  } catch {
    return { provider: 'local', content: offlineExplanation(snippet, type) };
  }
}
