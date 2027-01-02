export const managementPath='/business?modo=gestao';

export function professionalLanding(role){
  const value=Number(sessionStorage.getItem('gg:open-business'));
  sessionStorage.removeItem('gg:open-business');
  if(role!=='PERSONAL')return '/';
  return value>Date.now()-900000 && value<=Date.now()?managementPath:'/painel-personal';
}

export function businessRoute(path,search){
  if(!/^\/(academia|business)\/?$/i.test(path))return null;
  return new URLSearchParams(search).get('modo')==='gestao'?'live':'demo';
}
