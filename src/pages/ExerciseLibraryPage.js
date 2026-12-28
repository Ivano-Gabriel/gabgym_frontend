// src/pages/ExerciseLibraryPage.js — container e abas com visual novo, Carousel mantido

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Carousel from '../components/Carousel';
import { BODY_PART_MAP } from '../data/workoutDatabase';
import { getExercises } from '../services/apiService';
import { FiArrowLeft } from 'react-icons/fi';
import './ExerciseLibraryPage.css';

function ExerciseLibraryPage() {
  const [muscleGroupsData, setMuscleGroupsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search,setSearch]=useState('');
  const [activeTab, setActiveTab] = useState('superior');

  useEffect(() => {
    getExercises()
      .then(response => {
        const exercises = response.data;

        const gruposMap = new Map();
        exercises.forEach(ex => {
          if(!ex.muscleGroup?.id) return;
          const groupId = ex.muscleGroup.id;
          if (!gruposMap.has(groupId)) {
            gruposMap.set(groupId, {
              id: groupId,
              name: ex.muscleGroup.name,
              exercises: [],
            });
          }
          gruposMap.get(groupId).exercises.push(ex);
        });

        setMuscleGroupsData(Array.from(gruposMap.values()));
        setLoading(false);
      })
      .catch(err => {
        console.error("Erro ao buscar dados:", err);
        setError('Não foi possível carregar os exercícios. Tente novamente.');
        setLoading(false);
      });
  }, []);

  const plain=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const term=plain(search);
  const visible=muscleGroupsData.filter(group=>term||BODY_PART_MAP[activeTab].some(key=>plain(key)===plain(group.name)))
    .map(group=>({...group,exercises:group.exercises.filter(ex=>!term||plain(ex.name).includes(term)||plain(group.name).includes(term))}))
    .filter(group=>group.exercises.length);

  if (loading) {
    return (
      <div className="gg-exlib-container">
        <p className="gg-exlib-status">Carregando biblioteca...</p>
      </div>
    );
  }
  if (error) {
    return (
      <div className="gg-exlib-container">
        <p className="gg-exlib-status error">{error}</p><Link to="/treino">Voltar ao treino</Link>
      </div>
    );
  }

  return (
    <div className="gg-exlib-container">
      <div className="pulse-energy"><img alt="" src="/barra.webp"/>
        <h1 className="gg-exlib-title">Biblioteca de Exercícios</h1>
        <p className="gg-exlib-subtitle">{visible.reduce((n,g)=>n+g.exercises.length,0)} movimentos · Toque para ver a execução.</p>
      </div>

      <input className="master-search" type="search" placeholder="Buscar exercício ou músculo" aria-label="Buscar exercício ou músculo" value={search} onChange={e=>setSearch(e.target.value)}/>
      {!term&&<div className="gg-exlib-tabs">
        <button className={`gg-exlib-tab ${activeTab === 'superior' ? 'active' : ''}`} onClick={() => setActiveTab('superior')}>Membros Superiores</button>
        <button className={`gg-exlib-tab ${activeTab === 'inferior' ? 'active' : ''}`} onClick={() => setActiveTab('inferior')}>Membros Inferiores</button>
      </div>}

      <div className="gg-exlib-carousels">
        {!visible.length&&<p role="status">Nenhum exercício encontrado. {term&&<button onClick={()=>setSearch('')}>Limpar busca</button>}</p>}
        {visible.map(group => (
          <Carousel
            key={group.id}
            title={group.name}
            items={group.exercises.map(exercise => ({
              id: exercise.id,
              title: exercise.name,
              imageSrc: exercise.imagePath,
              link: `/exercicio/${exercise.id}`,
            }))}
          />
        ))}
      </div>

      <Link to="/treino" className="gg-exlib-back"><FiArrowLeft /> Voltar</Link>
    </div>
  );
}

export default ExerciseLibraryPage;