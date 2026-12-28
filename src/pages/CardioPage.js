import {feedback} from '../components/feedback';
// src/pages/CardioPage.js (Versão Final com GPS e Cálculos Corrigidos)

import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { toast } from 'react-toastify';
import { getUser, addDiaryLog } from '../services/apiService';
import { FiArrowLeft } from 'react-icons/fi';
import './CardioPage.css';
import { filterGpsStep } from '../utils/gpsTracking';
import { dayKey } from '../utils/nutrition';

// --- CORREÇÃO DO ÍCONE DO MARCADOR ---
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;
// --- FIM DA CORREÇÃO ---


// =================================================================
// FUNÇÕES AUXILIARES
// =================================================================

const formatTime = (totalSeconds) => {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map(val => val.toString().padStart(2, '0'))
    .join(':');
};

const calculatePace = (timeInSeconds, distanceInKm) => {
    if (distanceInKm === 0) return '00:00';
    const pace=Math.round(timeInSeconds/distanceInKm);
    return String(Math.floor(pace/60)).padStart(2,'0')+':'+String(pace%60).padStart(2,'0');
};

// Fórmula de calorias baseada na distância (aproximação: 1 kcal por kg de peso por km percorrido)
const calculateCalories = (distanceInKm, weightKg, activity, seconds) => {
    if(activity.id&&activity.id!=='corrida')return distanceInKm>0?Math.round(activity.metValue*weightKg*seconds/3600):0;
    return Math.round(distanceInKm * weightKg);
};

// =================================================================
// COMPONENTE PRINCIPAL DA PÁGINA
// =================================================================

const defaultRun={name:'Corrida',id:'corrida'};
function CardioPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const activity = location.state?.activity || defaultRun;

  const [isActive, setIsActive] = useState(false);
  const [isPaused, setIsPaused] = useState(true);
  const [time, setTime] = useState(0);
  const [distance, setDistance] = useState(0);
  const [calories, setCalories] = useState(0);
  const [pace, setPace] = useState('00:00');
  const [position, setPosition] = useState([-9.5186, -36.0625]);
  const [path, setPath] = useState([]);
  const [userWeight, setUserWeight] = useState(0); // Sem peso informado, não inventar gasto calórico
  const [isSaving, setIsSaving] = useState(false);

  const intervalRef = useRef(null);
  const mapRef = useRef(null);
  const lastGoodFixRef = useRef(null);
  const [gpsStatus, setGpsStatus] = useState('Aguardando início');

  // Busca o peso real do usuário (antes era sempre 75kg fixo pra todo mundo)
  useEffect(() => {
    const userId = localStorage.getItem('userId');
    if (!userId) return;
    getUser(userId)
      .then(response => {
        const peso = parseFloat(response.data.weight);
        if (peso > 0) setUserWeight(peso);
      })
      .catch(err => console.error('Erro ao buscar peso do usuário:', err));
  }, []);

  const elapsed=useRef(0);
  const since=useRef(null);
  const [waiting,setWaiting]=useState(false);
  useEffect(()=>{
    if(!isActive||isPaused)return;
    since.current=Date.now();
    const update=()=>setTime(Math.floor((elapsed.current+Date.now()-since.current)/1000));
    intervalRef.current=setInterval(update,400);
    let lock,closed=false;
    async function wake(){
      if(document.visibilityState!=='visible'||!navigator.wakeLock)return;
      try{
        const next=await navigator.wakeLock.request('screen');
        if(closed)await next.release();else lock=next;
      }catch{/* GPS funciona sem bloqueio de tela. */}
    }
    wake();
    document.addEventListener('visibilitychange',wake);
    return ()=>{
      closed=true;
      clearInterval(intervalRef.current);
      document.removeEventListener('visibilitychange',wake);
      lock?.release().catch(()=>{});
      elapsed.current+=Date.now()-since.current;
      since.current=null;
    };
  },[isActive,isPaused]);

  // Vigia do GPS
  useEffect(() => {
    if (isActive && !isPaused) {
      const watchId = navigator.geolocation.watchPosition(
        (pos) => {
          // GPS parado oscila. Não somar pontos fora da precisão/velocidade plausível.
          const prev = lastGoodFixRef.current;
          if (!prev || pos.timestamp-prev.timestamp>90000) {
            if (Number(pos.coords.accuracy) <= 35) {
              lastGoodFixRef.current = pos;
              setGpsStatus('GPS conectado. Aguardando deslocamento');
              const point=[pos.coords.latitude,pos.coords.longitude];
              setPosition(point);
              setPath(lines=>[...lines,[point]]);
              mapRef.current?.setView(point,16);
            } else setGpsStatus('GPS impreciso: buscando sinal melhor');
            return;
          }
          const segmentKm = filterGpsStep(prev, pos);
          if (segmentKm === null) {
            setGpsStatus(pos.coords.accuracy > 35 ? 'GPS impreciso: buscando sinal melhor' : 'Aguardando deslocamento real');
            return;
          }
          const newPosition = [pos.coords.latitude, pos.coords.longitude];
          lastGoodFixRef.current = pos;
          setGpsStatus('GPS conectado · precisão de '+Math.round(pos.coords.accuracy)+' m');
          setPosition(newPosition);
          setPath(lines=>[...lines.slice(0,-1),[...(lines[lines.length-1]||[]),newPosition]]);
          setDistance(distanceKm => distanceKm + segmentKm);
          if (mapRef.current) mapRef.current.flyTo(newPosition, 16);
        },
        (error) => { lastGoodFixRef.current=null;setGpsStatus(error.code===1?'Permita a localização e retome.':'Sinal perdido. Reconectando…');if(error.code===1)setIsPaused(true); },
        { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
      );
      return () => navigator.geolocation.clearWatch(watchId);
    }
  }, [isActive, isPaused]);

  // Vigia para atualizar calorias e pace SOMENTE quando os dados mudam
  useEffect(() => {
      setCalories(calculateCalories(distance, userWeight, activity, time));
      setPace(calculatePace(time, distance));
  }, [time, distance, userWeight, activity]);

  const handleStart = () => {
    elapsed.current=0;setTime(0);
    setDistance(0);
    setCalories(0);
    setPace('00:00');
    setPath([]);
    lastGoodFixRef.current = null;
    setGpsStatus('Buscando GPS...');
    if (!navigator.geolocation) {setGpsStatus('GPS indisponível neste dispositivo');return;}

    setWaiting(true);
    navigator.geolocation.getCurrentPosition((pos) => {
        const { latitude, longitude } = pos.coords;
        const startPosition = [latitude, longitude];
        setPosition(startPosition);
        setWaiting(false);
        const precise=pos.coords.accuracy<=35;
        setPath(precise?[[startPosition]]:[]);
        lastGoodFixRef.current=precise?pos:null;
        setGpsStatus(precise?'GPS conectado. Aguardando deslocamento':'Aguardando sinal melhor');
        if (mapRef.current) {
            mapRef.current.flyTo(startPosition, 16);
        }
        setIsActive(true);
        setIsPaused(false);
    }, 
    (error) => {
        console.error("Não foi possível obter a localização inicial:", error);
        setWaiting(false);setGpsStatus(error.code===1?'Permita o acesso à localização para iniciar.':'Sem sinal. Tente ao ar livre.');
    },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
  };

  const handlePauseResume = () => {
    // Nunca somar a distância percorrida durante a pausa.
    lastGoodFixRef.current = null;
    setGpsStatus(isPaused ? 'Reconectando GPS…' : 'GPS pausado');
    setIsPaused(!isPaused);
  };
  
  const handleFinish = async () => {
    if(isSaving)return;
    lastGoodFixRef.current=null;
    setIsPaused(true);

    const userId = localStorage.getItem('userId');
    if (!userId) {
      toast.error('Você precisa estar logado pra registrar essa atividade.');
      return;
    }

    setIsSaving(true);
    try {
      await addDiaryLog({
        userId: parseInt(userId, 10),
        type: 'cardio',
        name: activity.name,
        calories: calories,
        durationSeconds: time,
        distanceKm: parseFloat(distance.toFixed(3)),
        logDate: dayKey(),
        timestamp: Date.now(),
      });
      feedback(`${activity.name} registrada! ${calories} kcal queimadas.`);
      sessionStorage.setItem('pulse:cardio:'+userId,String(calories));navigate('/treino');
    } catch (err) {
      console.error('Erro ao salvar cardio:', err);
      toast.error('Não foi possível salvar essa atividade. Tenta de novo.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="cardio-page-container">
      <Link to="/cardio/select" className="gg-cardio-back"><FiArrowLeft /> Trocar Atividade</Link>
      <h2 className="gg-cardio-activity-name">{activity.name}</h2>
      <p className="gg-cardio-gps-status" role="status">{gpsStatus}</p>
      <small>Mantenha a tela aberta. Trechos sem sinal ou em pausa não entram na distância. Calorias estimadas.</small>
      <div className="metrics-panel">
        <div className="main-metric">
          <span id="duration">{formatTime(time)}</span>
          <label>Duração</label>
        </div>
        <div className="secondary-metrics">
          <div><span>{distance.toFixed(2)}</span><label>Distância (km)</label></div>
          <div><span>{calories}</span><label>Calorias (kcal)</label></div>
          <div><span>{pace}</span><label>Ritmo médio (min/km)</label></div>
        </div>
      </div>

      <div className="map-container">
        <MapContainer center={position} zoom={16} scrollWheelZoom={false} ref={mapRef}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={position}>
            <Popup>Você está aqui!</Popup>
          </Marker>
          <Polyline pathOptions={{ color: '#59ff73', weight: 5, opacity: 0.85 }} positions={path} />
        </MapContainer>
      </div>

      <div className="controls-panel">
        {!isActive ? (
          <button className="start-button" disabled={waiting} onClick={handleStart}>{waiting?'BUSCANDO GPS…':'INICIAR'}</button>
        ) : (
          <div className="running-controls">
            <button className="pause-button" disabled={isSaving} onClick={handlePauseResume}>{isPaused ? 'RETOMAR' : 'PAUSA'}</button>
            <button className="finish-button" onClick={handleFinish} disabled={isSaving}>
              {isSaving ? 'SALVANDO...' : 'CONCLUIR'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default CardioPage;