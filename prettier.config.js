/** @type {import('prettier').Config} */
const config = {
  printWidth: 120,
  singleQuote: true,
  trailingComma: 'none',
  overrides: [
    {
      // Ensure non-`.component.html` Angular templates (e.g. `*.page.html`) use the Angular parser,
      // while leaving `src/index.html` on Prettier's default `html` parser.
      files: 'src/app/**/*.html',
      options: {
        parser: 'angular'
      }
    },
    {
      files: ['tsconfig*.json', '.vscode/*.json'],
      options: {
        parser: 'jsonc'
      }
    }
  ]
};

export default config;
