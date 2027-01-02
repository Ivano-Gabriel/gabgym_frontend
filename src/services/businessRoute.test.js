import {businessRoute,professionalLanding,managementPath} from './businessRoute';

test('demonstração fica separada da gestão e rotas parecidas não dão acesso',()=>{
 expect(businessRoute('/business','')).toBe('demo');
 expect(businessRoute('/academia/','?modo=gestao')).toBe('live');
 expect(businessRoute('/business2','?modo=gestao')).toBeNull();
 expect(businessRoute('/business','?modo=outro')).toBe('demo');
});

test('o retorno à gestão só vale uma vez e exige perfil profissional',()=>{
 const mark=()=>sessionStorage.setItem('gg:open-business',String(Date.now()));
 mark();
 expect(professionalLanding('ALUNO')).toBe('/');
 expect(professionalLanding('PERSONAL')).toBe('/painel-personal');
 mark();
 expect(professionalLanding('PERSONAL')).toBe(managementPath);
 expect(professionalLanding('PERSONAL')).toBe('/painel-personal');
 sessionStorage.setItem('gg:open-business','https://example.org');
 expect(professionalLanding('PERSONAL')).toBe('/painel-personal');
});
