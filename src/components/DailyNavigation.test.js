import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import DailyNavigation from './DailyNavigation';

jest.mock('react-router-dom', () => ({
  Link: ({to,children,...props})=>require('react').createElement('a',{href:to,...props},children),
  NavLink: ({to,children,className,...props})=>require('react').createElement('a',{href:to,className:typeof className==='function'?className({isActive:to==='/'}):className,...props},children),
  useLocation:()=>({pathname:'/'})
}));
jest.mock('../utils/auth', () => ({ isSuperAdmin: () => false }));

test('menu mobile tem acesso direto a hoje, comer, hub, treino e sono', () => {
  render(<DailyNavigation />);
  expect(screen.getByRole('link',{name:/sono/i})).toHaveAttribute('href','/sono');
  expect(screen.getByRole('link', { name: /hoje/i })).toHaveAttribute('href', '/');
  expect(screen.getByRole('link', { name: /comer/i })).toHaveAttribute('href', '/alimentacao');
  expect(screen.getByRole('link', { name: /treino/i })).toHaveAttribute('href', '/treino');
  expect(screen.getByRole('button', { name: /abrir hub/i })).toHaveAttribute('aria-expanded','false');
  fireEvent.click(screen.getByRole('button', { name: /abrir hub/i }));
  expect(screen.getByRole('dialog', { name: /hub gabgym/i })).toBeInTheDocument();
  expect(screen.queryByRole('link', {name: /^cardio\b/i})).toBeNull();
  expect(screen.getByRole('link', { name: /^metas\b/i })).toHaveAttribute('href','/minhas-metas');
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /fechar hub/i }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});


test('hub permanece montado e alterna visibilidade para animar o fechamento',()=>{
 const {container}=render(<DailyNavigation/>);
 const sheet=container.querySelector('#gg-hub-sheet');
 expect(sheet).toHaveAttribute('aria-hidden','true');
 expect(sheet).not.toHaveClass('is-visible');
 fireEvent.click(screen.getByRole('button',{name:/abrir hub/i}));
 expect(sheet).toHaveAttribute('aria-hidden','false');
 expect(sheet).toHaveClass('is-visible');
 fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:/fechar hub/i}));
 expect(sheet).toHaveAttribute('aria-hidden','true');
 expect(sheet).not.toHaveClass('is-visible');
});
