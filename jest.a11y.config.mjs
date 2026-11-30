export default {
  preset: 'ts-jest/presets/default-esm',
  roots: ['<rootDir>/src/test/a11y'],
  testMatch: ['<rootDir>/src/test/a11y/**/*.ts'],
  testEnvironment: 'node',

  extensionsToTreatAsEsm: ['.ts', '.mts'],

  transform: {
    '^.+\\.(ts|tsx|mts)$': ['ts-jest', { useESM: true }],
    '^.+\\.[cm]?js$': 'babel-jest',
  },

  transformIgnorePatterns: [
    '/node_modules/(?!(jose|uuid|puppeteer|puppeteer-core)/)',
  ],

  moduleNameMapper: {
    '^router/(.*)$': '<rootDir>/src/main/router/$1',
    '^routes/(.*)$': '<rootDir>/src/main/routes/$1',
  },
  moduleFileExtensions: ['ts', 'tsx', 'mts', 'js', 'jsx', 'json', 'node'],
};
