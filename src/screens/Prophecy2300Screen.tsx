import React from 'react';
import ProphecyTimeline from '../components/ProphecyTimeline';
import {
  PROPHECY_2300_EVENTS,
  PROPHECY_2300_INTRO,
  PROPHECY_2300_PRINCIPLE,
} from '../data/prophecy2300';

/**
 * Los 2,300 días (Daniel 8:14) — 457 a.C. → 22 de octubre de 1844.
 * Interpretación historicista de la profecía; citas RVR1960 verificadas
 * contra assets/bible.db.
 */
const Prophecy2300Screen: React.FC<{ navigation: any }> = ({ navigation }) => (
  <ProphecyTimeline
    navigation={navigation}
    eyebrow="CRONOLOGÍA · PROFECÍA"
    title="Los 2,300 días"
    subtitle="Daniel 8:14 — del decreto de Artajerjes (457 a.C.) a la purificación del santuario (22 de octubre de 1844). Toca cada evento para abrirlo."
    intro={PROPHECY_2300_INTRO}
    principle={PROPHECY_2300_PRINCIPLE}
    events={PROPHECY_2300_EVENTS}
    arcs={[
      {
        label: 'Los 2,300 años',
        detail: '457 a.C. → 1844 · Daniel 8:14',
        fromIndex: 0,
        toIndex: 8,
        color: '#7a4a16',
      },
      {
        label: 'Las 70 semanas · 490 años',
        detail: '457 a.C. → 34 d.C. · Daniel 9:24',
        fromIndex: 0,
        toIndex: 4,
        color: '#a03d2d',
        signalIndex: 3,
        signalLabel: 'Mitad de la semana · Daniel 9:27',
      },
    ]}
    spineColors={['#d9a441', '#c97b4a', '#8a5a2b', '#5f7a3a', '#3a5a8c']}
    accent="#b07d2b"
    closingNote="La cadena completa: 457 a.C. + 2,300 años = 1844. Las 70 semanas (490 años) son su primera porción y fijan con exactitud el bautismo (27), la cruz (31) y el fin del plazo para Israel (34). El 22 de octubre de 1844 no fue el fin del mundo: fue el comienzo del juicio investigador en el santuario celestial."
  />
);

export default Prophecy2300Screen;
