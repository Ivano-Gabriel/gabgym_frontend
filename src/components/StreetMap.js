import React,{useEffect,useRef} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export default function StreetMap({lines,anchor}){
 const root=useRef(),state=useRef();
 useEffect(()=>{
  const map=L.map(root.current,{scrollWheelZoom:false});
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
  state.current={map,path:L.polyline([],{color:'#008353',weight:5}).addTo(map)};
  return ()=>map.remove();
 },[]);
 useEffect(()=>{
  const model=state.current;
  const pos=anchor?[anchor.lat,anchor.lon]:lines.at(-1)?.at(-1);
  if(!pos)return;
  model.map.setView(pos,model.map.getZoom()||16,{animate:false});
  model.path.setLatLngs(lines);
  if(model.marker)model.marker.setLatLng(pos);
  else model.marker=L.circleMarker(pos,{radius:7,fillColor:'#00af60',color:'#fff',fillOpacity:1}).addTo(model.map);
 },[lines,anchor]);
 return <div ref={root} style={{height:280,borderRadius:18,zIndex:0,marginTop:10}}/>;
}
