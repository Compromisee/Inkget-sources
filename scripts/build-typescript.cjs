'use strict';
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const input = path.join(__dirname, '../typescript/mangabats.ts');
const output = path.join(__dirname, '../sources/mangabats.js');
const result = ts.transpileModule(fs.readFileSync(input, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, removeComments: false }, reportDiagnostics: true });
if (result.diagnostics?.length) throw Error(ts.formatDiagnosticsWithColorAndContext(result.diagnostics, { getCanonicalFileName: x => x, getCurrentDirectory: () => process.cwd(), getNewLine: () => '\n' }));
const text = '// Generated from typescript/mangabats.ts; run npm run build:sources.\n' + result.outputText;
if (process.argv.includes('--check')) { if (!fs.existsSync(output) || fs.readFileSync(output, 'utf8') !== text) throw Error('MangaBat compiled source is stale. Run npm run build:sources.'); console.log('PASS TypeScript source matches generated adapter'); }
else { fs.writeFileSync(output, text); console.log('Built MangaBat adapter'); }
