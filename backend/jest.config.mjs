// Configuración de Jest para un proyecto NestJS en ESM ("type": "module").
// Las pruebas unitarias no necesitan PostgreSQL: el repositorio se sustituye por mocks.
export default {
  testEnvironment: 'node',
  rootDir: '.',
  roots: ['<rootDir>/src'],
  testRegex: '.*\\.spec\\.ts$',
  moduleFileExtensions: ['ts', 'js', 'json'],
  // Los archivos .ts se ejecutan como módulos ES
  extensionsToTreatAsEsm: ['.ts'],
  transform: {
    '^.+\\.ts$': ['ts-jest', { useESM: true, tsconfig: '<rootDir>/tsconfig.json' }],
  },
  // Los imports relativos terminan en .js (ESM); Jest debe resolverlos al .ts
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  // Reporte en backend/coverage (lcov-report/index.html)
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'json-summary'],
};
