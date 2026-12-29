import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import {AudioShelf,playCue} from './Sound';

test('repeated pours restart, and a weekly reward waits for the last pour',async()=>{
 const sources=[];
 const previous=window.fetch;
 window.fetch=jest.fn(async url=>({ok:true,arrayBuffer:async()=>url}));
 window.AudioContext=class{
  state='running';
  currentTime=5;
  createGain(){return {gain:{},connect:jest.fn()};}
  async decodeAudioData(url){return {url,duration:url.includes('pour')?1.65:.83};}
  createBufferSource(){
   const source={start:jest.fn(),stop:jest.fn(),connect:jest.fn()};
   sources.push(source);
   return source;
  }
 };
 try{
  render(<AudioShelf/>);
  const flush=()=>new Promise(resolve=>setTimeout(resolve,0));
  playCue('water');
  await flush();
  playCue('pour');
  playCue('punk');
  await flush();
  expect(sources[0].stop).toHaveBeenCalled();
  expect(sources[1].buffer.url).toContain('/pour.mp3');
  expect(sources[2].start).toHaveBeenCalledWith(6.65);
  playCue('fire');
  playCue('fire');
  await flush();
  playCue('fire');
  await flush();
  expect(sources).toHaveLength(4);
  expect(sources[3].stop).not.toHaveBeenCalled();
  sources[3].onended();
  playCue('fire');
  await flush();
  expect(sources).toHaveLength(5);
  fireEvent.click(screen.getByLabelText('Sons do app'));
  expect(sources[2].stop).toHaveBeenCalled();
  playCue('water');
  await flush();
  expect(sources).toHaveLength(5);
 }finally{
  window.fetch=previous;
  delete window.AudioContext;
 }
});
