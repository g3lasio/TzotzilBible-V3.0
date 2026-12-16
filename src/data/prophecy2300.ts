/**
 * LOS 2,300 DÍAS — Daniel 8:14 (interpretación historicista).
 *
 * Cadena: 457 a.C. (decreto de Artajerjes, Esdras 7) + 2,300 años
 * (día por año) = otoño de 1844. Las 70 semanas de Daniel 9 son la
 * primera porción «cortada» de los 2,300 días y fijan el inicio.
 * Citas textuales RVR1960, verificadas contra assets/bible.db.
 */
import type { ProphecyEvent } from './prophecy';

export const PROPHECY_2300_INTRO =
  'Según la interpretación historicista de la profecía, los 2,300 días de Daniel 8:14 son 2,300 años: comienzan en el 457 a.C. con el decreto de Artajerjes y terminan el 22 de octubre de 1844, cuando Cristo pasó al lugar santísimo del santuario celestial y comenzó el juicio investigador.';

export const PROPHECY_2300_PRINCIPLE =
  'Principio día por año: «día por año, día por año te lo he dado» (Ezequiel 4:6).';

export const PROPHECY_2300_EVENTS: ProphecyEvent[] = [
  {
    id: 'p2300-457',
    yearLabel: '457 a.C.',
    period: 'El decreto de Artajerjes I · Esdras 7',
    title: 'La orden de restaurar Jerusalén',
    image: require('../../assets/prophecy/2300/decreto-artajerjes.jpg'),
    verses: [
      {
        reference: 'Daniel 9:25',
        quote:
          'desde la salida de la orden para restaurar y edificar a Jerusalén hasta el Mesías Príncipe, habrá siete semanas, y sesenta y dos semanas',
      },
      {
        reference: 'Esdras 7:13',
        quote:
          'Por mí es dada orden que todo aquel en mi reino, del pueblo de Israel y de sus sacerdotes y levitas, que quiera ir contigo a Jerusalén, vaya.',
      },
    ],
    explanation:
      'En el séptimo año de Artajerjes I (457 a.C.), el rey persa entrega a Esdras el decreto completo de Esdras 7: restaura el culto, el gobierno y la ciudad de Jerusalén. Es el único decreto que cumple la condición de Daniel 9:25, por eso es el punto de partida de las 70 semanas y de los 2,300 días.',
    mathNote: '457 a.C. + 2,300 años = 1844 d.C.',
  },
  {
    id: 'p2300-408',
    yearLabel: '408 a.C.',
    period: 'Terminan las 7 semanas · 49 años',
    title: 'Jerusalén restaurada',
    image: require('../../assets/prophecy/2300/jerusalen-restaurada.jpg'),
    verses: [
      {
        reference: 'Daniel 9:25',
        quote: 'se volverá a edificar la plaza y el muro en tiempos angustiosos.',
      },
    ],
    explanation:
      'Cuarenta y nueve años después del decreto, la plaza y el muro de Jerusalén quedan reedificados «en tiempos angustiosos», entre oposición y amenazas (Esdras y Nehemías). Se cumple así la primera porción de la profecía: las 7 semanas señalaban la restauración completa de la ciudad.',
    mathNote: '457 a.C. + 49 años (7 semanas) = 408 a.C.',
  },
  {
    id: 'p2300-27',
    yearLabel: '27 d.C.',
    period: 'El bautismo en el Jordán · Lucas 3',
    title: 'Aparece el Mesías Príncipe',
    image: require('../../assets/prophecy/2300/bautismo-jesus.jpg'),
    verses: [
      {
        reference: 'Lucas 3:21-22',
        quote:
          'también Jesús fue bautizado; y orando, el cielo se abrió, y descendió el Espíritu Santo sobre él en forma corporal, como paloma',
      },
    ],
    explanation:
      'En el año 15 de Tiberio César, Juan bautiza a Jesús en el Jordán y el Espíritu lo unge como Mesías («ungir al Santo de los santos», Daniel 9:24). Ocurre exactamente al cumplirse las 69 semanas (483 años) desde el decreto: la profecía nombra al Mesías y la historia lo presenta en el año exacto.',
    mathNote: '457 a.C. + 483 años (69 semanas) = 27 d.C.',
  },
  {
    id: 'p2300-31',
    yearLabel: '31 d.C.',
    period: 'A la mitad de la semana 70 · Pascua',
    title: 'La crucifixión: cesa el sacrificio',
    image: require('../../assets/prophecy/2300/crucifixion.jpg'),
    verses: [
      {
        reference: 'Daniel 9:27',
        quote: 'a la mitad de la semana hará cesar el sacrificio y la ofrenda.',
      },
    ],
    explanation:
      'Tres años y medio después del bautismo, en la Pascua del 31 d.C., Cristo muere en la cruz y el velo del templo se rasga. Su sacrificio único pone fin al sistema de sacrificios que lo anunciaba: justo «a la mitad de la semana» setenta, como Daniel lo había escrito cinco siglos antes.',
    mathNote: '27 d.C. + 3½ años = 31 d.C.',
  },
  {
    id: 'p2300-34',
    yearLabel: '34 d.C.',
    period: 'Terminan las 70 semanas · 490 años',
    title: 'Esteban y el evangelio a los gentiles',
    image: require('../../assets/prophecy/2300/martirio-esteban.jpg'),
    verses: [
      {
        reference: 'Daniel 9:24',
        quote:
          'Setenta semanas están determinadas sobre tu pueblo y sobre tu santa ciudad, para terminar la prevaricación, y poner fin al pecado, y expiar la iniquidad',
      },
      {
        reference: 'Hechos 8:4',
        quote: 'Pero los que fueron esparcidos iban por todas partes anunciando el evangelio.',
      },
    ],
    explanation:
      'Con el martirio de Esteban (Hechos 7) la nación judía sella su rechazo del evangelio como pueblo; los discípulos esparcidos llevan el mensaje a Samaria y a los gentiles, y poco después Pablo es llamado apóstol de los gentiles. Terminan los 490 años «determinados» (cortados) para Israel dentro de los 2,300.',
    mathNote: '457 a.C. + 490 años (70 semanas) = 34 d.C.',
  },
  {
    id: 'p2300-538',
    yearLabel: '538–1798',
    period: 'Dentro del periodo · el puente entre las dos líneas',
    title: 'Los 1,260 años transcurren dentro',
    image: require('../../assets/prophecy/2300/supremacia-papal.jpg'),
    verses: [
      {
        reference: 'Daniel 7:25',
        quote:
          'y pensará en cambiar los tiempos y la ley; y serán entregados en su mano hasta tiempo, y tiempos, y medio tiempo.',
      },
      {
        reference: 'Apocalipsis 13:5',
        quote: 'y se le dio autoridad para actuar cuarenta y dos meses.',
      },
    ],
    explanation:
      'Mientras corre el reloj largo de los 2,300 años, dentro de él transcurre la supremacía papal de los 1,260 años (538–1798): el «cuerno pequeño» de Daniel 7 domina, cambia la ley de Dios y persigue a los santos. Es la misma historia vista por dos profecías que se entrelazan; la línea completa de los 1,260 está en su propia línea del tiempo.',
  },
  {
    id: 'p2300-1798',
    yearLabel: '1798',
    period: '15 de febrero · Roma ocupada',
    title: 'La herida mortal',
    image: require('../../assets/prophecy/2300/herida-mortal-1798.jpg'),
    verses: [
      {
        reference: 'Apocalipsis 13:3',
        quote: 'Vi una de sus cabezas como herida de muerte, pero su herida mortal fue sanada',
      },
    ],
    explanation:
      'El general Berthier, por orden de Napoleón, entra en Roma, proclama la República Romana y lleva prisionero al papa Pío VI, que muere en el exilio en Valence (1799). El dominio temporal del papado termina justo al cerrarse los 1,260 años y a solo 46 años del fin de los 2,300: la profecía marca la fecha y la historia la cumple.',
  },
  {
    id: 'p2300-miller',
    yearLabel: '1831–1843',
    period: 'El mensaje del primer ángel · con sub-evento de 1840',
    title: 'El movimiento millerita despierta al mundo',
    image: require('../../assets/prophecy/2300/movimiento-millerita.jpg'),
    verses: [
      {
        reference: 'Apocalipsis 14:6-7',
        quote:
          'Vi volar por en medio del cielo a otro ángel, que tenía el evangelio eterno para predicarlo a los moradores de la tierra… porque la hora de su juicio ha llegado',
      },
    ],
    explanation:
      'Guillermo Miller y miles de predicadores anuncian en América y el mundo que los 2,300 años están por terminar. Es el mensaje del primer ángel de Apocalipsis 14: «la hora de su juicio ha llegado». El mundo es despertado a estudiar las profecías de Daniel justo en la recta final del periodo.',
    subEvent: {
      yearLabel: '1840',
      title: 'La sexta trompeta: la predicción de Josías Litch',
      verses: [
        {
          reference: 'Apocalipsis 9:15',
          quote:
            'Y fueron desatados los cuatro ángeles que estaban preparados para la hora, día, mes y año, a fin de matar a la tercera parte de los hombres.',
        },
      ],
      explanation:
        'Josías Litch calculó con Apocalipsis 9 que el poder otomano perdería su independencia el 11 de agosto de 1840. Ese día Turquía aceptó la intervención de las potencias europeas y quedó bajo su protección. El cumplimiento exacto fortaleció la confianza en el principio día por año y en el cálculo de los 2,300 días.',
    },
  },
  {
    id: 'p2300-1844',
    yearLabel: '1844',
    period: '22 de octubre · fin de los 2,300 días',
    title: 'El santuario es purificado: comienza el juicio',
    image: require('../../assets/prophecy/2300/gran-chasco-1844.jpg'),
    verses: [
      {
        reference: 'Daniel 8:14',
        quote:
          'Y él dijo: Hasta dos mil trescientas tardes y mañanas; luego el santuario será purificado.',
      },
      {
        reference: 'Daniel 7:9-10',
        quote: 'el Juez se sentó, y los libros fueron abiertos.',
      },
    ],
    explanation:
      'Los creyentes esperaban a Cristo en la tierra y sufrieron el Gran Chasco; pero la fecha estaba bien: el santuario de Daniel 8:14 no era la tierra, sino el celestial. El 22 de octubre de 1844 Cristo pasó del lugar santo al santísimo y comenzó el juicio investigador (Daniel 7:9-10). De ese remanente nace la Iglesia Adventista del Séptimo Día.',
    mathNote: '457 a.C. + 2,300 años = 22 de octubre de 1844',
  },
];
