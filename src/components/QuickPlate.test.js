import React from 'react';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import QuickPlate,{plateEntry} from './QuickPlate';

test('soma meias porções e registra somente um prato',()=>{
  expect(plateEntry(8,{})).toBeNull();
  expect(plateEntry(8,{1:1,101:.5})).toMatchObject({
    name:'≈ 0,5× Frango, 1× Ovo',type:'food',userId:8,calories:161,protein:21.5
  });
});
test('preserva o prato após falha e limpa depois de salvar',async()=>{
  const onSave=jest.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  render(<QuickPlate userId={8} simple onSave={onSave}/>);
  const save=screen.getByText('Salvar prato');
  expect(save).toBeDisabled();
  fireEvent.click(screen.getByLabelText('Adicionar Ovo'));
  fireEvent.click(save);
  await waitFor(()=>expect(onSave).toHaveBeenCalledTimes(1));
  expect(save).toBeEnabled();
  fireEvent.click(save);
  await waitFor(()=>expect(save).toBeDisabled());
  fireEvent.click(screen.getByText(/Rever último prato/));
  expect(save).toBeEnabled();
  expect(onSave).toHaveBeenCalledTimes(2);
});
