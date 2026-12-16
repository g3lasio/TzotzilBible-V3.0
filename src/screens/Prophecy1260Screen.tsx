import React from 'react';
import ProphecyTimeline from '../components/ProphecyTimeline';
import {
  PROPHECY_1260_EVENTS,
  PROPHECY_1260_INTRO,
  PROPHECY_1260_PRINCIPLE,
} from '../data/prophecy1260';

/**
 * Los 1,260 años (Daniel 7:25; Apocalipsis 11–13) — 538 → 1798.
 * Interpretación historicista de la profecía; citas RVR1960 verificadas
 * contra assets/bible.db.
 */
const Prophecy1260Screen: React.FC<{ navigation: any }> = ({ navigation }) => (
  <ProphecyTimeline
    navigation={navigation}
    eyebrow="CRONOLOGÍA · PROFECÍA"
    title="Los 1,260 años"
    subtitle="Daniel 7 y Apocalipsis — 42 meses de supremacía (538–1798) y la iglesia fiel en el desierto. Toca cada evento para abrirlo."
    intro={PROPHECY_1260_INTRO}
    principle={PROPHECY_1260_PRINCIPLE}
    events={PROPHECY_1260_EVENTS}
    arcs={[
      {
        label: 'Los 1,260 años · 42 meses',
        detail: '538 → 1798 · Daniel 7:25 · Apocalipsis 13:5',
        fromIndex: 0,
        toIndex: 5,
        color: '#8a5a2b',
      },
    ]}
    spineColors={['#8a5a2b', '#a03d2d', '#5f4a7a', '#3a5a8c']}
    accent="#8a5a2b"
    closingNote="La cadena completa: 538 + 1,260 años = 1798. En medio del periodo, la verdad sobrevivió en el desierto —valdenses, Reforma— y los dos testigos fueron atacados en Francia y levantados de nuevo. La herida de 1798, dice Apocalipsis 13:3, sería sanada: por eso esta línea sigue viva en la profecía."
  />
);

export default Prophecy1260Screen;
