import React from 'react';
import {act,render,screen} from '@testing-library/react';
import NetworkStatus,{beginRequest} from './NetworkStatus';

test('só mostra o Mamaco após 400ms e aguarda todas as consultas',()=>{
 jest.useFakeTimers();
 try{
  render(<NetworkStatus/>);
  const a=beginRequest(),b=beginRequest();
  act(()=>jest.advanceTimersByTime(399));
  expect(screen.queryByRole('status')).toBeNull();
  act(()=>jest.advanceTimersByTime(1));
  act(()=>{a();a();});
  expect(screen.getByRole('status')).toHaveTextContent('Sincronizando');
  act(()=>b());
  expect(screen.queryByRole('status')).toBeNull();
 }finally{jest.useRealTimers();}
});
