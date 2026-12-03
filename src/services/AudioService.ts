/**
 * AudioService — Audio del capítulo con la voz del dispositivo (Fase 2).
 *
 * Puente mientras llegan las grabaciones reales: lee el capítulo en
 * tzotzil (o en la versión elegida) con expo-speech. Reproductor simple:
 * reproducir / pausar-reanudar / detener, velocidad lenta por defecto
 * (pensado para oyentes que están aprendiendo a leer o no leen).
 *
 * Nota honesta: las voces TTS de los teléfonos casi nunca incluyen
 * tzotzil; se pide el idioma 'es-MX' como respaldo y el texto tzotzil se
 * lee con esa fonética. La ruta a grabaciones reales está documentada en
 * tzotzil-bible-audit/files/ruta-audio-tzotzil.md.
 */
import * as Speech from 'expo-speech';

export type AudioStatus = 'idle' | 'playing' | 'paused';

export interface ChapterAudioState {
  status: AudioStatus;
  bookName: string;
  chapter: number;
  verseIndex: number;
  totalVerses: number;
  rate: number;
}

type Listener = (state: ChapterAudioState) => void;

class AudioService {
  private state: ChapterAudioState = {
    status: 'idle', bookName: '', chapter: 0, verseIndex: 0, totalVerses: 0, rate: 0.85,
  };
  private queue: string[] = [];
  private listeners = new Set<Listener>();
  private session = 0; // invalida callbacks de sesiones anteriores

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => { this.listeners.delete(fn); };
  }

  getState(): ChapterAudioState {
    return this.state;
  }

  private emit(patch: Partial<ChapterAudioState>) {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn(this.state);
  }

  /** Lee un capítulo completo, versículo por versículo. */
  async playChapter(bookName: string, chapter: number, verses: string[], startIndex = 0): Promise<void> {
    this.stop();
    const mySession = ++this.session;
    this.queue = verses;
    this.emit({
      status: 'playing', bookName, chapter,
      verseIndex: startIndex, totalVerses: verses.length,
    });
    this.speakFrom(startIndex, mySession);
  }

  private speakFrom(index: number, session: number) {
    if (session !== this.session) return;
    if (index >= this.queue.length) {
      this.emit({ status: 'idle', verseIndex: 0 });
      return;
    }
    this.emit({ verseIndex: index });
    const text = this.queue[index];
    if (!text || !text.trim()) {
      this.speakFrom(index + 1, session);
      return;
    }
    Speech.speak(text, {
      language: 'es-MX',
      rate: this.state.rate,
      onDone: () => this.speakFrom(index + 1, session),
      onError: () => this.speakFrom(index + 1, session),
    });
  }

  pause(): void {
    if (this.state.status !== 'playing') return;
    Speech.pause();
    this.emit({ status: 'paused' });
  }

  resume(): void {
    if (this.state.status !== 'paused') return;
    Speech.resume();
    this.emit({ status: 'playing' });
  }

  /** Velocidad: 0.7 lenta · 0.85 normal-lenta · 1.0 normal. */
  setRate(rate: number): void {
    this.emit({ rate });
  }

  stop(): void {
    this.session++;
    Speech.stop();
    if (this.state.status !== 'idle') {
      this.emit({ status: 'idle', verseIndex: 0 });
    }
  }
}

export const audioService = new AudioService();
export default audioService;
