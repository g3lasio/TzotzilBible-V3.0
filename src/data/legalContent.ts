/**
 * legalContent.ts — Textos legales DENTRO de la app (7.1.8).
 *
 * Orden del dueño (17-dic-2026): nada de enlaces externos para lo
 * legal; Política de Privacidad, Términos de Servicio y Aviso Legal
 * se leen en pantallas nativas de la app. El contenido parte de los
 * textos ya publicados por el proyecto (pages/*.html del repo),
 * corregidos a lo que el código hace de verdad:
 *  - Sin cuentas de usuario; la Biblia y los datos de uso viven en
 *    el dispositivo (AsyncStorage / SQLite local).
 *  - Nevin envía la pregunta a nuestro servidor (bible.chyrris.com),
 *    que la procesa con Anthropic Claude; no se usa para entrenar.
 *  - Sentry SOLO reporta si la compilación trae un DSN configurado
 *    (App.tsx: sendDefaultPii=false); sin DSN no se envía nada.
 *  - Licencias de versiones: solo se afirma lo que consta en el
 *    repo (VBL = CC BY-SA 4.0, Free Bible Ministry); el resto se
 *    atribuye a sus respectivos titulares, sin inventar licencias.
 */

export type LegalDocId = 'privacy' | 'terms' | 'legal';

export interface LegalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalDoc {
  id: LegalDocId;
  title: string;
  subtitle: string;
  updated: string;
  intro?: string;
  sections: LegalSection[];
  closing?: string;
}

const UPDATED = 'Última actualización: 17 de diciembre de 2026';
export const LEGAL_CONTACT_EMAIL = 'gelasio@chyrris.com';

export const PRIVACY_POLICY: LegalDoc = {
  id: 'privacy',
  title: 'Política de Privacidad',
  subtitle: 'Tzotzil Bible',
  updated: UPDATED,
  intro:
    'Tzotzil Bible, una aplicación de Chyrris Technologies LLC, se compromete a proteger tu privacidad. Esta política explica qué datos trata la aplicación y cómo. Al usar Tzotzil Bible aceptas las prácticas descritas aquí.',
  sections: [
    {
      heading: '1. Sin cuentas y sin venta de datos',
      paragraphs: [
        'Tzotzil Bible no requiere crear una cuenta, no pide nombre, correo ni contraseña, y no vende, alquila ni comparte tu información personal con terceros con fines de publicidad o marketing. La aplicación no incluye publicidad ni rastreadores publicitarios.',
      ],
    },
    {
      heading: '2. Datos que viven en tu dispositivo',
      paragraphs: [
        'La Biblia completa está incluida dentro de la aplicación y funciona sin internet. Los siguientes datos se guardan únicamente en el almacenamiento local de tu dispositivo:',
      ],
      bullets: [
        'Ajustes de la app: tema, tamaño de letra y preferencias de lectura.',
        'Tu plan de lectura y su progreso, incluidos los recordatorios que actives.',
        'Marcadores, notas y momentos que guardes.',
        'El historial de tus conversaciones con Nevin AI (puedes borrarlo en Ajustes → Limpiar Historial).',
        'La versión bíblica que estás leyendo y tu posición de lectura.',
      ],
    },
    {
      heading: '3. Nevin AI (asistente con inteligencia artificial)',
      paragraphs: [
        'Nevin requiere conexión a internet. Cuando le haces una pregunta, el texto de tu pregunta se envía a nuestro servidor (bible.chyrris.com), que lo procesa con la API de Anthropic (Claude) para generar la respuesta. Anthropic no utiliza las consultas enviadas por API para entrenar sus modelos.',
        'No guardamos tus conversaciones en nuestros servidores de forma permanente: se procesan para responder en el momento. El historial que ves en la app vive solo en tu dispositivo.',
      ],
    },
    {
      heading: '4. Reportes de errores (Sentry)',
      paragraphs: [
        'Para mantener la app estable, la aplicación puede enviar reportes técnicos de errores mediante Sentry, únicamente si la compilación instalada trae ese servicio activado. Estos reportes describen el fallo y datos técnicos del dispositivo (modelo y sistema operativo) y están configurados para no enviar información personal por defecto. Si la compilación no trae el servicio activado, no se envía ningún reporte.',
      ],
    },
    {
      heading: '5. Notificaciones',
      paragraphs: [
        'El versículo del día y el recordatorio del plan de lectura son notificaciones locales: se programan y se muestran en tu propio dispositivo, sin pasar por servidores externos. Puedes desactivarlas en cualquier momento en Ajustes.',
      ],
    },
    {
      heading: '6. Seguridad y retención',
      paragraphs: [
        'Toda comunicación con nuestros servidores usa conexiones cifradas (HTTPS). No almacenamos contraseñas ni información financiera: la app es gratuita y no procesa pagos.',
        'Los datos locales permanecen en tu dispositivo hasta que los borres o desinstales la aplicación; al desinstalarla se eliminan por completo.',
      ],
    },
    {
      heading: '7. Tus derechos',
      paragraphs: ['Puedes, en cualquier momento:'],
      bullets: [
        'Consultar y borrar los datos guardados dentro de la propia app.',
        'Borrar el historial de Nevin desde Ajustes.',
        'Usar la Biblia sin usar Nevin AI.',
        'Desinstalar la app para eliminar todos los datos locales.',
        'Escribirnos a gelasio@chyrris.com con cualquier pregunta sobre tus datos.',
      ],
    },
    {
      heading: '8. Menores de edad',
      paragraphs: [
        'Tzotzil Bible es una aplicación de contenido bíblico apta para toda la familia. No recopilamos intencionalmente información personal de menores de 13 años; la app no pide datos personales a ningún usuario.',
      ],
    },
    {
      heading: '9. Cambios a esta política',
      paragraphs: [
        'Si actualizamos esta política, la nueva versión aparecerá en esta misma pantalla de la aplicación con su fecha de actualización.',
      ],
    },
    {
      heading: '10. Contacto',
      paragraphs: [
        'Chyrris Technologies LLC — Tzotzil Bible\nCorreo: gelasio@chyrris.com',
      ],
    },
  ],
  closing: 'Tu privacidad es nuestra prioridad.',
};

export const TERMS_OF_SERVICE: LegalDoc = {
  id: 'terms',
  title: 'Términos de Servicio',
  subtitle: 'Tzotzil Bible',
  updated: UPDATED,
  sections: [
    {
      heading: '1. Aceptación de los términos',
      paragraphs: [
        'Al descargar, instalar o utilizar la aplicación Tzotzil Bible, aceptas estos Términos de Servicio. Si no estás de acuerdo con alguna parte, no debes utilizar la aplicación.',
      ],
    },
    {
      heading: '2. Descripción del servicio',
      paragraphs: ['Tzotzil Bible es una aplicación de estudio bíblico que ofrece:'],
      bullets: [
        'Textos bíblicos en Tzotzil, español e inglés, incluidos dentro de la app (funcionan sin internet).',
        'Lectura bilingüe y paralela entre versiones.',
        'Nevin AI: asistente de inteligencia artificial para consultas bíblicas y teológicas (requiere internet).',
        'Planes de lectura, búsqueda, marcadores, notas y herramientas de estudio.',
        'Cronología bíblica y contenidos de estudio (MAYORDOMO).',
      ],
    },
    {
      heading: '3. Uso aceptable',
      paragraphs: ['Al utilizar Tzotzil Bible aceptas:'],
      bullets: [
        'Usar la aplicación únicamente para fines legales y apropiados.',
        'No intentar manipular, hackear o interferir con el funcionamiento de la aplicación o de sus servidores.',
        'No usar Nevin AI para generar contenido falso, engañoso o dañino.',
        'Respetar los derechos de propiedad intelectual de la app y de los textos bíblicos incluidos.',
      ],
    },
    {
      heading: '4. Propiedad intelectual',
      paragraphs: [
        'El diseño, el código, los gráficos, los logotipos y la estructura de la aplicación son propiedad de Chyrris Technologies LLC y están protegidos por las leyes de propiedad intelectual.',
        'Los textos bíblicos incluidos pertenecen a sus respectivos titulares de derechos; la atribución de cada versión se detalla en el Aviso Legal de esta misma sección de Ajustes.',
        'Las notas y marcadores que crees dentro de la app son tuyos.',
      ],
    },
    {
      heading: '5. Nevin AI — condiciones',
      paragraphs: ['El uso del asistente Nevin AI está sujeto a lo siguiente:'],
      bullets: [
        'Nevin es una herramienta de apoyo al estudio; no sustituye a líderes espirituales, pastores ni consejeros.',
        'Sus respuestas son generadas por inteligencia artificial y pueden contener imprecisiones; verifica siempre con las Escrituras.',
        'Requiere conexión a internet y el servicio puede tener interrupciones temporales.',
      ],
    },
    {
      heading: '6. Disponibilidad del servicio',
      paragraphs: [
        'La lectura bíblica funciona sin conexión a internet. Las funciones de inteligencia artificial requieren conexión activa. Podemos modificar, suspender o descontinuar cualquier aspecto del servicio, y las actualizaciones pueden incluir cambios en las funcionalidades. No garantizamos la disponibilidad ininterrumpida del servicio de IA.',
      ],
    },
    {
      heading: '7. Limitación de responsabilidad',
      paragraphs: [
        'Tzotzil Bible se proporciona «tal cual», sin garantías de ningún tipo. Chyrris Technologies LLC no es responsable de decisiones tomadas basándose en el contenido de la aplicación, de interpretaciones teológicas derivadas de respuestas de la IA, de la pérdida de datos locales por fallos de tu dispositivo, de interrupciones del servicio de IA ni de daños indirectos, incidentales o consecuentes.',
      ],
    },
    {
      heading: '8. Terminación',
      paragraphs: [
        'Puedes dejar de usar la aplicación en cualquier momento desinstalándola. Nos reservamos el derecho de restringir el acceso a los servicios en línea en caso de violación de estos términos. La terminación no afecta los datos almacenados localmente en tu dispositivo, que se eliminan al desinstalar.',
      ],
    },
    {
      heading: '9. Cambios a los términos',
      paragraphs: [
        'Podemos modificar estos Términos de Servicio; la versión vigente aparecerá siempre en esta pantalla de la aplicación. El uso continuado de la app después de un cambio constituye aceptación de los nuevos términos.',
      ],
    },
    {
      heading: '10. Ley aplicable',
      paragraphs: [
        'Estos términos se rigen por las leyes aplicables en la jurisdicción donde opera Chyrris Technologies LLC. Cualquier disputa se resolverá en los tribunales competentes de dicha jurisdicción.',
      ],
    },
    {
      heading: '11. Contacto',
      paragraphs: [
        'Chyrris Technologies LLC — Tzotzil Bible\nCorreo: gelasio@chyrris.com',
      ],
    },
  ],
  closing: 'Gracias por usar Tzotzil Bible.',
};

export const LEGAL_NOTICE: LegalDoc = {
  id: 'legal',
  title: 'Aviso Legal',
  subtitle: 'Uso de Inteligencia Artificial y Contenido Teológico',
  updated: UPDATED,
  intro:
    'Este documento contiene información importante sobre las limitaciones de la inteligencia artificial (Nevin AI), el contenido teológico de la aplicación y los derechos sobre los textos bíblicos incluidos. Por favor léelo con cuidado.',
  sections: [
    {
      heading: '1. Sobre Nevin AI',
      paragraphs: [
        'Nevin es un asistente de inteligencia artificial diseñado para apoyar el estudio bíblico y responder consultas teológicas. Funciona con tecnología de procesamiento de lenguaje natural proporcionada por Anthropic (Claude), a través de los servidores de Chyrris Technologies.',
      ],
    },
    {
      heading: '2. Limitaciones de la IA',
      paragraphs: ['Es fundamental comprender que Nevin AI:'],
      bullets: [
        'No es infalible: sus respuestas son generadas por algoritmos y pueden contener errores, imprecisiones o malentendidos.',
        'No sustituye la autoridad espiritual: no reemplaza la guía de pastores, líderes espirituales, teólogos entrenados ni la comunidad de fe.',
        'No es inspiración divina: su contenido es producto de procesamiento computacional, no de revelación espiritual.',
        'Puede tener sesgos: como toda IA, puede reflejar sesgos presentes en sus datos de entrenamiento.',
        'Tiene limitaciones contextuales: puede no comprender por completo el contexto histórico, cultural o personal de cada consulta.',
      ],
    },
    {
      heading: '3. Contenido teológico',
      paragraphs: [
        'Traducción Tzotzil: la traducción bíblica al idioma Tzotzil ha sido desarrollada con respeto por la fidelidad doctrinal, el contexto bíblico y las particularidades lingüísticas y culturales de la lengua Tzotzil.',
        'Perspectiva doctrinal: las respuestas de Nevin se orientan hacia una perspectiva bíblica conservadora, lo que no garantiza alineación perfecta con todas las tradiciones denominacionales.',
        'Interpretación: diferentes tradiciones cristianas pueden interpretar ciertos pasajes de maneras variadas. La aplicación no pretende ser la autoridad final en disputas teológicas.',
      ],
    },
    {
      heading: '4. Uso recomendado',
      paragraphs: ['Recomendamos usar Tzotzil Bible y Nevin AI de la siguiente manera:'],
      bullets: [
        'Como herramienta de apoyo y punto de partida para el estudio.',
        'Verificando siempre las respuestas con las Escrituras directamente.',
        'Consultando con líderes espirituales en temas sensibles o importantes.',
        'Combinando el uso de la IA con estudio personal y oración.',
        'Usando discernimiento espiritual al evaluar las respuestas.',
        'Sin depender exclusivamente de la IA para decisiones de vida importantes.',
      ],
    },
    {
      heading: '5. Textos bíblicos incluidos y derechos',
      paragraphs: [
        'Tzotzil Bible incluye las siguientes versiones bíblicas. Cada traducción pertenece a sus respectivos titulares de derechos y se incluye con fines de estudio personal:',
      ],
      bullets: [
        'Tzotzil (TZO)',
        'Reina-Valera 1960 (RV1960)',
        'Nueva Versión Internacional (NVI)',
        'La Biblia de las Américas (LBLA)',
        'Nueva Traducción Viviente (NTV)',
        'Reina Valera Actualizada 2015 (RVA2015)',
        'Traducción Lenguaje Actual Interconfesional (TLAI)',
        'Biblia en Español Sencillo (BES)',
        'New King James Version (NKJV)',
        'Dios Habla Hoy (DHH)',
        'Traducción en Lenguaje Actual (TLA)',
        'Nueva Biblia de las Américas (NBLA)',
        'Reina Valera Contemporánea (RVC)',
        'Versión Biblia Libre (VBL)',
        'Palabra de Dios para Todos (PDDPT)',
        'Versión Biblia Libre (VBL): texto © Free Bible Ministry (Jonathan Gallagher), distribuido bajo la licencia Creative Commons Atribución-CompartirIgual 4.0 Internacional (CC BY-SA 4.0).',
      ],
    },
    {
      heading: '6. Exención de responsabilidad',
      paragraphs: ['Chyrris Technologies LLC y Tzotzil Bible no se hacen responsables de:'],
      bullets: [
        'Decisiones personales, espirituales, financieras o de salud tomadas basándose en respuestas de Nevin AI.',
        'Interpretaciones teológicas que resulten en conflicto con denominaciones o tradiciones específicas.',
        'Daños emocionales, espirituales o de cualquier tipo derivados del uso de la aplicación.',
        'La precisión absoluta de cualquier información proporcionada por la IA.',
        'El uso inapropiado de la aplicación por parte de los usuarios.',
      ],
    },
    {
      heading: '7. Principio rector',
      paragraphs: [
        'Creemos firmemente que la tecnología debe servir para acercar a las personas a la Palabra de Dios, nunca para reemplazarla. Nevin AI es una herramienta para facilitar el acceso y la comprensión de las Escrituras, no para sustituir la relación personal con Dios, la comunión con la iglesia ni el consejo pastoral.',
        '«Lámpara es a mis pies tu palabra, y lumbrera a mi camino.» — Salmos 119:105',
      ],
    },
    {
      heading: '8. Reportar contenido',
      paragraphs: [
        'Si encuentras respuestas de Nevin AI teológicamente incorrectas o preocupantes, ofensivas o inapropiadas, o potencialmente dañinas, repórtalas desde Ajustes → Contacto y Soporte, o escribe a gelasio@chyrris.com.',
      ],
    },
    {
      heading: '9. Titular de la aplicación',
      paragraphs: [
        'Tzotzil Bible es una aplicación de Chyrris Technologies LLC.\n© 2026 Chyrris Technologies LLC. Todos los derechos reservados.',
      ],
    },
  ],
  closing: 'Sola Scriptura.',
};

export const LEGAL_DOCS: Record<LegalDocId, LegalDoc> = {
  privacy: PRIVACY_POLICY,
  terms: TERMS_OF_SERVICE,
  legal: LEGAL_NOTICE,
};
