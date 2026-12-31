import { readdirSync, readFileSync, statSync } from 'fs';
import { join, resolve, relative } from 'path';

function stylesInside(folder) {
  return readdirSync(folder).flatMap(name => {
    const full=join(folder,name);
    if(statSync(full).isDirectory()) return stylesInside(full);
    return name.endsWith('.css')?[full]:[];
  });
}

test('paleta GabGym não contém os antigos rosas explícitos em nenhum CSS de src',()=>{
  const root=resolve(__dirname,'..');
  const oldPink=/#(?:ff9299|ed6670|ef6772|f0757e|ff8b93|f1a2a8|ffd1d4|f2b7bb|e77d87|f0a2a9|ff8e97|f0808a|e95361|f7a0a8|fca5ae|ffadb4|fbe0e2)\b/gi;
  const violations=stylesInside(root).flatMap(file => {
    const found=readFileSync(file,'utf8').match(oldPink);
    return found?[relative(root,file)+': '+[...new Set(found)].join(', ')]:[];
  });
  expect(violations).toEqual([]);
});

test('Aluno e Personal preservam suas paletas sem vermelho',()=>{
  const root=resolve(__dirname,'..');
  const violations=[];
  for(const file of stylesInside(root)){
    if(file===join(root,"business","Business.css"))continue; // A Academia usa vermelho.
    const css=readFileSync(file,'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
    for(const [raw] of css.matchAll(/#[\da-f]{3,8}\b|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+[^)]*\)/gi)){
      const hex=raw.slice(1);
      const [r,g,b]=raw.startsWith('#')?(hex.length<5?hex.replace(/./g,'$&$&'):hex).match(/../g).map(x=>parseInt(x,16)):raw.match(/\d+/g).map(Number);
      if(r>g+28&&r>b+20&&g-b<.34*(r-b))violations.push([relative(root,file),raw]);
    }
  }
  expect(violations).toEqual([]);
});

test('a identidade vermelha Business fica isolada no painel da academia',()=>{
  const css=readFileSync(resolve(__dirname,'../business/Business.css'),'utf8');
  expect(css).toContain('--red:');
  for(const match of css.matchAll(/([^{}]+)\{/g)){
    if(match[1].trim().startsWith('@'))continue;
    expect(match[1]).toContain('.gb');
  }
});
