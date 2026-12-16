/**
 * LOS 1,260 AÑOS — Daniel 7:25; 12:7; Apocalipsis 11:2-3; 12:6,14;
 * 13:5 (interpretación historicista). 42 meses = 1,260 días = 1,260
 * años por el principio día por año: 538 d.C. → 1798 d.C.
 * Citas textuales RVR1960, verificadas contra assets/bible.db.
 */
import type { ProphecyEvent } from './prophecy';

export const PROPHECY_1260_INTRO =
  'Según la interpretación historicista de la profecía, los 1,260 días son 1,260 años de supremacía papal: comienzan en el 538 d.C., cuando el obispo de Roma queda libre del dominio ostrogodo, y terminan en 1798, cuando el papa es hecho prisionero y el papado recibe su «herida mortal».';

export const PROPHECY_1260_PRINCIPLE =
  '42 meses = 1,260 días = 1,260 años: «tiempo, y tiempos, y medio tiempo» (Daniel 7:25).';

export const PROPHECY_1260_EVENTS: ProphecyEvent[] = [
  {
    id: 'p1260-538',
    yearLabel: '533–538',
    period: 'Del decreto de Justiniano a la caída ostrogoda',
    title: 'Comienza el dominio: Roma queda en manos del obispo',
    image: require('../../assets/prophecy/1260/decreto-justiniano-538.jpg'),
    verses: [
      {
        reference: 'Daniel 7:8',
        quote:
          'he aquí que otro cuerno pequeño salía entre ellos, y delante de él fueron arrancados tres cuernos de los primeros; y he aquí que este cuerno tenía ojos como de hombre, y una boca que hablaba grandes cosas.',
      },
    ],
    explanation:
      'En 533 el emperador Justiniano declara al obispo de Roma cabeza de todas las iglesias, pero el decreto no puede aplicarse mientras los ostrogodos gobiernan Roma. En 538 el general Belisario los expulsa de la ciudad: el tercer «cuerno» arrancado cae y el papado queda libre para ejercer dominio. Ahí empiezan los 1,260 años.',
    mathNote: '538 + 1,260 años = 1798',
  },
  {
    id: 'p1260-medieval',
    yearLabel: '538–s. XII',
    period: 'La supremacía en la Edad Media',
    title: 'El cuerno pequeño cambia los tiempos y la ley',
    image: require('../../assets/prophecy/1260/supremacia-medieval.jpg'),
    verses: [
      {
        reference: 'Daniel 7:25',
        quote:
          'Y hablará palabras contra el Altísimo, y a los santos del Altísimo quebrantará, y pensará en cambiar los tiempos y la ley; y serán entregados en su mano hasta tiempo, y tiempos, y medio tiempo.',
      },
      {
        reference: 'Apocalipsis 12:6',
        quote:
          'Y la mujer huyó al desierto, donde tiene lugar preparado por Dios, para que allí la sustenten por mil doscientos sesenta días.',
      },
    ],
    explanation:
      'Durante siglos el papado domina Europa: corona y depone reyes, cambia el día de reposo del sábado al domingo dentro de su catecismo y persigue a quien no se somete. La iglesia fiel —la «mujer» de Apocalipsis 12— sobrevive escondida «en el desierto», fuera del alcance del poder, durante los mismos 1,260 años.',
  },
  {
    id: 'p1260-valdenses',
    yearLabel: 's. XII–XVI',
    period: 'Los fieles del desierto · Alpes del Piamonte',
    title: 'Los valdenses sostienen la luz',
    image: require('../../assets/prophecy/1260/valdenses.jpg'),
    verses: [
      {
        reference: 'Apocalipsis 12:14',
        quote:
          'Y se le dieron a la mujer las dos alas de la gran águila, para que volase de delante de la serpiente al desierto, a su lugar, donde es sustentada por un tiempo, y tiempos, y la mitad de un tiempo.',
      },
      {
        reference: 'Apocalipsis 11:3',
        quote:
          'Y daré a mis dos testigos que profeticen por mil doscientos sesenta días, vestidos de cilicio.',
      },
    ],
    explanation:
      'En los valles alpinos del Piamonte, los valdenses copian la Biblia a mano, la memorizan y la llevan de pueblo en pueblo disfrazados de mercaderes, soportando cruzadas e inquisición. Son la iglesia «en el desierto»: los dos testigos —el Antiguo y el Nuevo Testamento— profetizan «vestidos de cilicio», oprimidos pero no apagados.',
  },
  {
    id: 'p1260-1517',
    yearLabel: '1517',
    period: '31 de octubre · Wittenberg, Alemania',
    title: 'La Reforma: la luz rompe la oscuridad',
    image: require('../../assets/prophecy/1260/reforma-lutero.jpg'),
    verses: [
      {
        reference: 'Apocalipsis 11:3',
        quote:
          'Y daré a mis dos testigos que profeticen por mil doscientos sesenta días, vestidos de cilicio.',
      },
    ],
    explanation:
      'Martín Lutero clava sus 95 tesis en la puerta de la iglesia de Wittenberg y la imprenta multiplica la Biblia en la lengua del pueblo. Dentro del mismo periodo de los 1,260 años, Dios levanta la Reforma: los testigos siguen «vestidos de cilicio», perseguidos, pero su voz ya no puede ser callada.',
  },
  {
    id: 'p1260-francia',
    yearLabel: '1793–1797',
    period: 'Los dos testigos en la Revolución Francesa',
    title: 'Francia ataca la Biblia… y la restaura',
    image: require('../../assets/prophecy/1260/dos-testigos-francia.jpg'),
    verses: [
      {
        reference: 'Apocalipsis 11:7',
        quote:
          'Cuando hayan acabado su testimonio, la bestia que sube del abismo hará guerra contra ellos, y los vencerá y los matará.',
      },
      {
        reference: 'Apocalipsis 11:11',
        quote:
          'Pero después de tres días y medio entró en ellos el espíritu de vida enviado por Dios, y se levantaron sobre sus pies',
      },
    ],
    explanation:
      'En 1793 la Francia revolucionaria abole la religión, quema Biblias y entroniza a la «diosa Razón» en Notre Dame: los dos testigos yacen «muertos». Tres años y medio después, en 1797, el mismo gobierno revierte el decreto y restablece la tolerancia religiosa: los testigos «se levantaron sobre sus pies», al cierre de los 1,260 años.',
  },
  {
    id: 'p1260-1798',
    yearLabel: '1798',
    period: '15 de febrero · fin de los 1,260 años',
    title: 'La herida mortal: el papa prisionero',
    image: require('../../assets/prophecy/1260/fin-1260-1798.jpg'),
    verses: [
      {
        reference: 'Apocalipsis 13:3',
        quote: 'Vi una de sus cabezas como herida de muerte, pero su herida mortal fue sanada',
      },
      {
        reference: 'Apocalipsis 13:5',
        quote: 'y se le dio autoridad para actuar cuarenta y dos meses.',
      },
    ],
    explanation:
      'El general Berthier entra en Roma, proclama la República y se lleva prisionero al papa Pío VI, que muere en el exilio en 1799. Terminan exactamente los 42 meses proféticos: 1,260 años contados desde el 538. La autoridad del papado queda «herida de muerte» — la profecía añade que esa herida, con el tiempo, sería sanada.',
    mathNote: '538 + 1,260 años = 1798 · cadena cumplida',
  },
];
