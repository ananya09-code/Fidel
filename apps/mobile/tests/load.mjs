import {readFileSync} from 'node:fs';
import ts from 'typescript';

const loaded=new Map();
/** Compile a source file and the relative files it imports, so pure rules can be tested without React Native. */
export function load(path,base=new URL('../src/',import.meta.url)){
  const url=new URL(/\.ts$/.test(path)?path:`${path}.ts`,base);
  if(loaded.has(url.href))return loaded.get(url.href);
  const exports={};
  loaded.set(url.href,exports);
  const compiled=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('exports','require',compiled)(exports,(name)=>load(name,url));
  return exports;
}
