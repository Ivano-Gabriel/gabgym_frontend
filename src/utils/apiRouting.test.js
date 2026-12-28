import config from '../../vercel.json';
import {url,publishableKey} from '../services/project';

test('Supabase recebe as chamadas diretamente e o Vercel hospeda somente a SPA',()=>{
  expect(config.rewrites).toEqual([{source:'/:path*',destination:'/index.html'}]);
  expect(url).toMatch(/^https:\/\/[a-z]+\.supabase\.co$/);
  expect(publishableKey).toMatch(/^sb_publishable_/);
});
