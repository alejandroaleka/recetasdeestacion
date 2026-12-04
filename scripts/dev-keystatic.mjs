// El editor tiene su propio origen local. El build y la vista pública no
// importan estas integraciones ni registran las rutas de escritura.
if (process.env.NODE_ENV && process.env.NODE_ENV !== 'development') {
  console.error('Keystatic solo se inicia en desarrollo local.');
  process.exit(1);
}
const { dev } = await import('astro');
const { default: react } = await import('@astrojs/react');
const { default: keystatic } = await import('@keystatic/astro');
const server = await dev({
  configFile: false,
  server: { host: '127.0.0.1', port: Number(process.env.KEYSTATIC_PORT ?? 4321) },
  devToolbar: { enabled: false },
  integrations: [react(), keystatic()]
});
console.log(`Editor: http://${server.address.address}:${server.address.port}/keystatic`);
