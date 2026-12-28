import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import Mamaco from './Mamaco';
import Sound from './Sound';

jest.mock('react-router-dom',()=>({
  Link:({to,children,...props})=>require('react').createElement('a',{href:to,...props},children)
}));
function open(){
  const dialog=document.querySelector('dialog');
  dialog.showModal=()=>dialog.setAttribute('open','');
  dialog.close=()=>dialog.removeAttribute('open');
  fireEvent.click(screen.getByLabelText('Abrir Mamaco'));
}
test('consulta água com acento, respeita módulos e fecha',()=>{
  render(<Mamaco settings={{food:true}} totals={{water:750}}/>);
  open();
  fireEvent.change(screen.getByLabelText('Mensagem para o Mamaco'),{target:{value:'Quanta água bebi?'}});
  fireEvent.click(screen.getByLabelText('Enviar'));
  expect(screen.getByText(/750 ml/)).toBeInTheDocument();
  expect(screen.queryByText('Treino')).toBeNull();
  fireEvent.click(screen.getByLabelText('Fechar Mamaco'));
  expect(screen.queryByRole('dialog')).toBeNull();
});
test('som sincroniza os controles e salva a escolha',()=>{
  render(<><Sound/><Mamaco entry/></>);
  open();
  const buttons=screen.getAllByLabelText('Sons do app');
  fireEvent.click(buttons[1]);
  expect(buttons[0]).toHaveAttribute('aria-pressed','false');
  expect(localStorage.getItem('gg:sounds')).toBe('off');
  fireEvent.click(buttons[0]);
});
