/**
 * Variables de entorno del cliente.
 *
 * SEGURIDAD: ninguna llave secreta puede vivir escrita en este archivo ni
 * en el repo. OPENAI_API_KEY se lee SOLO de la variable de entorno del
 * proceso de build. (Una llave que estuvo en el historial del repo debe
 * considerarse comprometida y ROTARSE en OpenAI — ver reporte del
 * Frente 7; la rotación la hace el dueño.)
 */
export const ENV = {
  // El backend real es bible.chyrris.com (la URL vieja de Replit murió).
  API_URL: process.env.API_URL || 'https://bible.chyrris.com',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
};

export type ENV = typeof ENV;

// Asegurar que las variables de entorno estén definidas
Object.entries(ENV).forEach(([key, value]) => {
  if (value === undefined) {
    console.warn(`La variable de entorno ${key} no está definida`);
  }
});
