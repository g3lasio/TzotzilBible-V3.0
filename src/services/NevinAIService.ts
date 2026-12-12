import { AIResponse, ChatMessage } from '../types/nevin';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
// El prompt real de Nevin vive en el backend (server.js). Aquí NO se
// importa ningún prompt local: el antiguo constants/nevinTheology.ts
// era código muerto (importado y jamás enviado) y se eliminó.
import { getBackendUrl } from '../config';

export interface VerseCommentaryRequest {
  book: string;
  chapter: number;
  verse: number;
  textTzotzil?: string;
  textSpanish?: string;
}

export interface VerseCommentary {
  success: boolean;
  commentary?: string;
  error?: string;
}

export class NevinAIService {
  private static readonly CHAT_HISTORY_KEY = 'nevin_chat_history';
  private static readonly REQUEST_TIMEOUT_MS = 45000; // backend may cold-start
  private static readonly MAX_ATTEMPTS = 3;

  static async hasApiKey(): Promise<boolean> {
    return true;
  }

  /**
   * POST with timeout + retry. Retries on network errors and 5xx
   * (covers Railway/Replit cold-starts) with exponential backoff.
   */
  private static async postWithRetry(url: string, body: unknown): Promise<Response> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= this.MAX_ATTEMPTS; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.REQUEST_TIMEOUT_MS);
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        // Retry on transient server errors (5xx) but not on 4xx
        if (response.status >= 500 && attempt < this.MAX_ATTEMPTS) {
          await new Promise(r => setTimeout(r, attempt * 1500));
          continue;
        }
        return response;
      } catch (error) {
        clearTimeout(timeout);
        lastError = error;
        if (attempt < this.MAX_ATTEMPTS) {
          await new Promise(r => setTimeout(r, attempt * 1500));
          continue;
        }
      }
    }
    throw lastError;
  }

  static async processQuery(
    message: string,
    context: string = '',
    chatHistory: ChatMessage[] = []
  ): Promise<AIResponse> {
    try {
      const backendUrl = getBackendUrl();
      console.log('[NevinAI] Backend URL:', backendUrl);
      console.log('[NevinAI] Calling:', `${backendUrl}/api/nevin/chat`);

      const history = chatHistory.map(msg => ({
        role: msg.type === 'user' ? 'user' : 'assistant',
        content: msg.content
      }));

      const response = await this.postWithRetry(`${backendUrl}/api/nevin/chat`, {
        message,
        context,
        history
      });

      // Check if response is OK before parsing
      if (!response.ok) {
        console.error('[NevinAI] HTTP Error:', response.status, response.statusText);
        const errorText = await response.text();
        console.error('[NevinAI] Error response:', errorText.substring(0, 200));
        return {
          success: false,
          error: `Error del servidor (${response.status}). Por favor intenta de nuevo.`,
          emotions: {}
        };
      }

      // Check content-type before parsing JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        console.error('[NevinAI] Invalid content type:', contentType);
        const responseText = await response.text();
        console.error('[NevinAI] Response text:', responseText.substring(0, 200));
        return {
          success: false,
          error: 'El servidor no respondió correctamente. Por favor intenta de nuevo.',
          emotions: {}
        };
      }

      const data = await response.json();

      if (!data.success) {
        return {
          success: false,
          error: data.error || 'Error al comunicarse con Nevin',
          emotions: {}
        };
      }

      return {
        success: true,
        response: data.response,
        emotions: {},
        metadata: {
          system_version: "Nevin AI v4.0 Teológico",
          // El servidor corre claude-haiku-4-5 (server.js, ANTHROPIC_MODEL).
          // Antes decía «Claude Sonnet 4», que era falso.
          powered_by: "Claude Haiku 4.5"
        }
      };
    } catch (error: any) {
      console.error('[NevinAI] Error completo:', error);
      console.error('[NevinAI] Error message:', error?.message);
      console.error('[NevinAI] Error name:', error?.name);
      
      const isNetworkError = error?.message?.includes('fetch') || 
                             error?.message?.includes('network') ||
                             error?.message?.includes('Network') ||
                             error?.name === 'TypeError';
      
      const errorMessage = isNetworkError 
        ? '📶 Sin conexión a internet\n\nNevin necesita internet para funcionar. Por favor, verifica tu conexión e intenta de nuevo.\n\n💡 Mientras tanto, puedes leer la Biblia offline.'
        : `Error: ${error?.message || 'No se pudo conectar con Nevin.'}`;
      
      return {
        success: false,
        error: errorMessage,
        emotions: {}
      };
    }
  }

  static async getVerseCommentary(request: VerseCommentaryRequest): Promise<VerseCommentary> {
    try {
      const backendUrl = getBackendUrl();

      const response = await this.postWithRetry(`${backendUrl}/api/nevin/verse-commentary`, {
        book: request.book,
        chapter: request.chapter,
        verse: request.verse,
        textTzotzil: request.textTzotzil,
        textSpanish: request.textSpanish
      });

      const contentType = response.headers.get('content-type');
      if (!response.ok || !contentType || !contentType.includes('application/json')) {
        return {
          success: false,
          error: 'El servidor no respondió correctamente. Por favor intenta de nuevo.'
        };
      }

      const data = await response.json();

      if (!data.success) {
        return {
          success: false,
          error: data.error || 'Error al obtener comentario'
        };
      }

      return {
        success: true,
        commentary: data.commentary
      };
    } catch (error: any) {
      console.error('Error en getVerseCommentary:', error);
      return {
        success: false,
        error: '📶 Sin conexión. Nevin necesita internet para generar comentarios.'
      };
    }
  }

  static async askAboutVerse(
    book: string,
    chapter: number,
    verse: number,
    question: string,
    textTzotzil?: string,
    textSpanish?: string
  ): Promise<AIResponse> {
    const verseReference = `${book} ${chapter}:${verse}`;
    
    let context = `Estamos estudiando ${verseReference}.`;
    if (textTzotzil) {
      context += `\n\nTexto en Tzotzil: "${textTzotzil}"`;
    }
    if (textSpanish) {
      context += `\n\nTexto en RV1960: "${textSpanish}"`;
    }

    return this.processQuery(question, context, []);
  }

  static async loadChatHistory(): Promise<ChatMessage[]> {
    try {
      const history = await AsyncStorage.getItem(this.CHAT_HISTORY_KEY);
      return history ? JSON.parse(history) : [];
    } catch (error) {
      console.error('Error cargando historial:', error);
      return [];
    }
  }

  static async saveChatHistory(messages: ChatMessage[]): Promise<void> {
    try {
      await AsyncStorage.setItem(this.CHAT_HISTORY_KEY, JSON.stringify(messages));
    } catch (error) {
      console.error('Error guardando historial:', error);
    }
  }

  static async clearChatHistory(): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.CHAT_HISTORY_KEY);
    } catch (error) {
      console.error('Error limpiando historial:', error);
    }
  }

  static async getChatHistory(): Promise<{ role: 'user' | 'assistant'; content: string }[]> {
    try {
      const history = await AsyncStorage.getItem(this.CHAT_HISTORY_KEY);
      if (!history) return [];
      const messages: ChatMessage[] = JSON.parse(history);
      return messages.map(msg => ({
        role: msg.type === 'user' ? 'user' as const : 'assistant' as const,
        content: msg.content
      }));
    } catch (error) {
      console.error('Error getting chat history:', error);
      return [];
    }
  }

  static async sendMessage(message: string): Promise<string> {
    const history = await this.loadChatHistory();
    
    const result = await this.processQuery(message, '', history);
    
    if (!result.success) {
      throw new Error(result.error || 'Error procesando mensaje');
    }

    const newHistory: ChatMessage[] = [
      ...history,
      {
        id: Date.now().toString(),
        content: message,
        type: 'user',
        timestamp: new Date()
      },
      {
        id: (Date.now() + 1).toString(),
        content: result.response || '',
        type: 'assistant',
        timestamp: new Date()
      }
    ];

    await this.saveChatHistory(newHistory);
    
    return result.response || '';
  }
}
