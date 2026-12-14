import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const scenariosModule = await server.ssrLoadModule(
    '/src/data/scenarios/index.ts',
  );
  const sourcesModule = await server.ssrLoadModule(
    '/src/data/defaultSources.ts',
  );
  const referenceModule = await server.ssrLoadModule(
    '/src/data/defaultReference.ts',
  );

  const db = {
    schemaVersion: 5,
    updatedAt: new Date().toISOString(),
    scenarios: scenariosModule.scenarios,
    sources: sourcesModule.defaultSources,
    referenceMaterials: referenceModule.defaultReferenceMaterials,
    disclaimer: referenceModule.DEFAULT_DISCLAIMER,
    bestResults: {},
    certificates: {},
  };

  const target = fileURLToPath(
    new URL('../public/bzhd-data.json', import.meta.url),
  );
  await writeFile(target, `${JSON.stringify(db, null, 2)}\n`, 'utf8');
  console.log(`Generated ${target}`);
} finally {
  await server.close();
}
