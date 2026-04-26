import { Feather } from '@expo/vector-icons';
import React from 'react';
import {
    FlatList,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { InputBar } from './input-bar';
import { ChatMessage, MessageBubble } from './message-bubble';

type ServerStatus = 'checking' | 'online' | 'offline';

const INITIAL_MESSAGE: ChatMessage = {
  id: 'm-1',
  role: 'assistant',
  text: 'BRO AI online. Set a target. No drift.',
};

const API_BASE_URL = process.env.EXPO_PUBLIC_SLM_URL ?? 'http://192.168.1.37:3001';
const CHAT_ENDPOINT_PATH = process.env.EXPO_PUBLIC_SLM_ENDPOINT ?? '/completion';
const REQUEST_TIMEOUT_MS = 20000;
const HEALTH_TIMEOUT_MS = 5000;

function normalizeEndpoint(baseUrl: string, endpointPath: string): string {
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  const normalizedPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  return `${normalizedBase}${normalizedPath}`;
}

function getChatEndpoints(): string[] {
  return [normalizeEndpoint(API_BASE_URL, CHAT_ENDPOINT_PATH)];
}

function extractAssistantText(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const data = payload as {
    response?: unknown;
    content?: unknown;
    completion?: unknown;
    message?: unknown;
    text?: unknown;
  };

  const directCandidates = [data.response, data.content, data.completion, data.message, data.text];
  for (const candidate of directCandidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate;
    }
  }

  return null;
}

function extractServerError(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const data = payload as { error?: unknown; message?: unknown };
  if (typeof data.error === 'string' && data.error.trim().length > 0) {
    return data.error;
  }

  if (typeof data.message === 'string' && data.message.trim().length > 0) {
    return data.message;
  }

  return null;
}

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export function ChatScreen() {
  const [messages, setMessages] = React.useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = React.useState('');
  const [isTyping, setIsTyping] = React.useState(false);
  const [serverStatus, setServerStatus] = React.useState<ServerStatus>('checking');

  const listRef = React.useRef<FlatList<ChatMessage>>(null);
  const messageIdRef = React.useRef(1);

  const nextId = React.useCallback((prefix: string) => {
    const id = `${prefix}-${Date.now()}-${messageIdRef.current}`;
    messageIdRef.current += 1;
    return id;
  }, []);

  const checkServerHealth = React.useCallback(async () => {
    try {
const response = await fetchWithTimeout(
  `${API_BASE_URL}/health`,
  { method: 'GET' },
  HEALTH_TIMEOUT_MS
);      const online = typeof response.status === 'number';
      setServerStatus(online ? 'online' : 'offline');
      return online;
    } catch (error) {
      console.error('[BRO AI] Health check failed:', error);
      setServerStatus('offline');
      return false;
    }
  }, []);

  React.useEffect(() => {
    void checkServerHealth();
  }, [checkServerHealth]);

  const requestAssistantResponse = React.useCallback(
    async (prompt: string): Promise<string> => {
      const endpoints = getChatEndpoints();
      const payload = {
        prompt,
        n_predict: 128,
      };
      console.log('[BRO AI] Candidate URLs:', endpoints);
      console.log('[BRO AI] Sending:', payload);
      let sawTimeout = false;
      let sawNetworkFailure = false;

      for (let index = 0; index < endpoints.length; index += 1) {
        const endpoint = endpoints[index];
        console.log('[BRO AI] Request URL:', endpoint);

        let response: Response;
        try {
          response = await fetchWithTimeout(
            endpoint,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(payload),
            },
            REQUEST_TIMEOUT_MS
          );
        } catch (error) {
          console.error('[BRO AI] Request failed:', error);
          if (error instanceof Error && error.name === 'AbortError') {
            sawTimeout = true;
          } else {
            sawNetworkFailure = true;
          }
          continue;
        }

        setServerStatus('online');

        let rawText = '';
        try {
          rawText = await response.text();
        } catch (error) {
          console.error('[BRO AI] Failed to read response text:', error);
          return 'Invalid server response';
        }
        console.log('[BRO AI] Raw response:', rawText);

        let parsed: unknown;
        try {
          parsed = rawText ? JSON.parse(rawText) : null;
        } catch (error) {
          console.error('[BRO AI] Invalid JSON:', error, rawText);
          return 'Invalid server response';
        }
        console.log('[BRO AI] Parsed:', parsed);

        if (!response.ok) {
          return extractServerError(parsed) ?? `Server error (${response.status})`;
        }

        const assistantText = extractAssistantText(parsed);
        return assistantText ?? 'Invalid server response';
      }

      if (sawTimeout) {
        return 'Request timed out';
      }

      if (sawNetworkFailure) {
        const isOnline = await checkServerHealth();
        return isOnline ? 'Network error' : 'Server unreachable';
      }

      return 'Server unreachable';
    },
    [checkServerHealth]
  );

  const replaceTypingMessage = React.useCallback(
    (typingId: string, nextText: string) => {
      setMessages((prev) => {
        let replaced = false;
        const updated = prev.map((item) => {
          if (item.id === typingId) {
            replaced = true;
            return {
              id: nextId('a'),
              role: 'assistant' as const,
              text: nextText,
            };
          }

          return item;
        });

        if (replaced) {
          return updated;
        }

        return [
          ...prev,
          {
            id: nextId('a'),
            role: 'assistant',
            text: nextText,
          },
        ];
      });
    },
    [nextId]
  );

  const scrollToEnd = React.useCallback(() => {
    requestAnimationFrame(() => {
      listRef.current?.scrollToEnd({ animated: true });
    });
  }, []);

  const sendMessage = React.useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || isTyping) {
      return;
    }

    const userMessage: ChatMessage = {
      id: nextId('u'),
      role: 'user',
      text: trimmed,
    };

    const typingMessage: ChatMessage = {
      id: nextId('t'),
      role: 'assistant',
      text: 'typing...',
      isTyping: true,
    };

    setInput('');
    setIsTyping(true);
    setMessages((prev) => [...prev, userMessage, typingMessage]);

    try {
      const assistantText = await requestAssistantResponse(trimmed);
      replaceTypingMessage(typingMessage.id, assistantText);
    } catch (error) {
      console.error('[BRO AI] Unexpected sendMessage failure:', error);
      replaceTypingMessage(typingMessage.id, 'Network error');
    } finally {
      setIsTyping(false);
    }
  }, [input, isTyping, nextId, replaceTypingMessage, requestAssistantResponse]);

  const statusText =
    serverStatus === 'online'
      ? 'Server Online'
      : serverStatus === 'offline'
        ? 'Server Offline'
        : 'Checking...';

  const statusDotColor =
    serverStatus === 'online'
      ? '#00FF9C'
      : serverStatus === 'offline'
        ? '#EF4444'
        : '#F59E0B';

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}>
        <View style={styles.header}>
          <View style={styles.headerIconShell}>
            <Feather name="zap" size={16} color="#00FF9C" />
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={styles.title}>BRO AI</Text>
            <Text style={styles.subtitle}>Focused Mode</Text>
          </View>
          <View style={styles.signalWrap}>
            <View style={[styles.signalDot, { backgroundColor: statusDotColor }]} />
            <Text style={styles.signalText}>{statusText}</Text>
          </View>
        </View>

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <MessageBubble message={item} />}
          contentContainerStyle={styles.messagesContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onContentSizeChange={scrollToEnd}
          onLayout={scrollToEnd}
        />

        <InputBar
          value={input}
          onChangeText={setInput}
          onSend={sendMessage}
          disabled={!input.trim() || isTyping}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0B0B0B',
  },
  container: {
    flex: 1,
    backgroundColor: '#0B0B0B',
  },
  header: {
    height: 72,
    borderBottomWidth: 1,
    borderBottomColor: '#171717',
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0B0B0B',
  },
  headerIconShell: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#20332A',
    backgroundColor: '#121A16',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
    marginLeft: 12,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  subtitle: {
    marginTop: 3,
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  signalWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#1F1F1F',
    borderRadius: 999,
    backgroundColor: '#101010',
  },
  signalDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  signalText: {
    color: '#9CA3AF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  messagesContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 20,
  },
});
