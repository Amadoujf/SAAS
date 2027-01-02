/** À brancher sur votre outil de mesure. Chaque appel est ignoré pour l'instant. */
export default new Proxy({}, { get: () => () => {} });
