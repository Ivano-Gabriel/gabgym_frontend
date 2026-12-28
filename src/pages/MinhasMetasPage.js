
import React, { useState, useEffect, useRef } from 'react';
import { getMetas, createMeta, updateMetaStatus, getCurrentUser } from '../services/apiService';
import { toast } from 'react-toastify';
import { FiTarget, FiAward, FiXCircle, FiChevronDown, FiPlus, FiX } from 'react-icons/fi';
import PremiumPhoto from '../components/PremiumPhoto';
import '../styles/MinhasMetas.css';

const MinhasMetasPage = () => {
  const [metas, setMetas] = useState([]);
  const modal=useRef(null);
  const [saving,setSaving]=useState(false);
  const [saveError,setSaveError]=useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  useEffect(()=>{
    const box=modal.current;
    if(!isModalOpen||!box)return;
    box.showModal();
    return ()=>box.close();
  },[isModalOpen]);
  const [expandedId, setExpandedId] = useState(null);
  const [activeTab, setActiveTab] = useState('ativas');
  const [accountId,setAccountId] = useState(null);
  const [weightGoal,setWeightGoal] = useState('');
  const [weightNotice,setWeightNotice] = useState('');

  const [novaMetaTitulo, setNovaMetaTitulo] = useState('');
  const [novaMetaDescricao, setNovaMetaDescricao] = useState('');

  useEffect(() => {
    carregarMetas();
    let alive=true;
    getCurrentUser().then(({data})=>{
      if(!alive || !data?.id)return;
      setAccountId(data.id);
      setWeightGoal(localStorage.getItem('gabgym:weight-goal:'+data.id)||'');
    }).catch(()=>{if(alive)setWeightNotice('Conecte-se para configurar sua meta de peso.');});
    return()=>{alive=false;};
  }, []);

  const carregarMetas = async () => {
    const userId = localStorage.getItem('userId');
    if (!userId) return;
    try {
      const response = await getMetas(userId);
      setMetas(response.data);
    } catch (error) {
      console.error("Erro ao buscar metas:", error);
      toast.error('Não foi possível carregar suas metas.');
    }
  };

  const handleCriarMeta = async (e) => {
    e.preventDefault();
    const userId = localStorage.getItem('userId');
    if (!userId) {
      toast.error('Você precisa estar logado pra criar uma meta.');
      return;
    }
    try {
      if(saving)return;
      if(!novaMetaTitulo.trim()){setSaveError('Dê um título à sua meta.');return;}
      setSaving(true);setSaveError('');
      const novaMeta = {
        userId: parseInt(userId, 10),
        titulo: novaMetaTitulo,
        descricao: novaMetaDescricao,
        status: 'ATIVA'
      };
      await createMeta(novaMeta);
      toast.success('Meta criada com sucesso!');
      setNovaMetaTitulo('');
      setNovaMetaDescricao('');
      setActiveTab('ativas');setIsModalOpen(false);
      carregarMetas();
    } catch {
      setSaveError('Não foi possível criar a meta. Tente novamente.');
    } finally { setSaving(false); }
  };

  const handleAtualizarStatus = async (id, novoStatus) => {
    try {
      await updateMetaStatus(id, { status: novoStatus });
      toast.success(novoStatus === 'CONCLUIDA' ? 'Parabéns pela meta concluída! 🎉' : 'Meta movida pro histórico.');
      carregarMetas();
    } catch (error) {
      console.error(`Erro ao atualizar meta para ${novoStatus}:`, error);
      toast.error('Não foi possível atualizar essa meta.');
    }
  };

  const saveWeightGoal = event => {
    event.preventDefault();
    if(!accountId)return;
    const n=Number(weightGoal);
    if(weightGoal!=='' && (!Number.isFinite(n)||n<20||n>600)){
      setWeightNotice('Confira a meta: informe um valor válido em kg ou deixe em branco.');return;
    }
    if(weightGoal==='')localStorage.removeItem('gabgym:weight-goal:'+accountId);
    else localStorage.setItem('gabgym:weight-goal:'+accountId,weightGoal);
    setWeightNotice('Meta de peso salva neste navegador. Aparecerá no seu perfil e no Hoje.');
  };
  const toggleExpandir = (id) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const metasAtivas = metas.filter(m => m.status === 'ATIVA');
  const historicoMetas = metas.filter(m => m.status !== 'ATIVA');

  return (
    <div className="gg-metas-container">

      <div className="gg-metas-top gg-photo-hero">
        <PremiumPhoto scene="strength" decorative priority />
        <h1 className="gg-metas-title">Minhas Metas</h1>
        <p className="gg-metas-subtitle">Acompanhe suas metas e marque o que já conseguiu.</p>
      </div>

      <button className="master-create" onClick={() => {setSaveError('');setIsModalOpen(true);}}>
        <FiPlus /> Nova meta
      </button>

      <div className="gg-metas-tabs">
        <button className={`gg-metas-tab ${activeTab === 'ativas' ? 'active' : ''}`} onClick={() => setActiveTab('ativas')}>
          Ativas {metasAtivas.length > 0 && <span className="gg-tab-count">{metasAtivas.length}</span>}
        </button>
        <button className={`gg-metas-tab ${activeTab === 'historico' ? 'active' : ''}`} onClick={() => setActiveTab('historico')}>
          Histórico
        </button>
      </div>

      {activeTab === 'ativas' && (
        <div className="gg-metas-list fade-in-metas">
          {metasAtivas.length === 0 ? (
            <div className="gg-empty-state">
              <FiTarget className="gg-empty-icon" />
              <p>Nenhuma meta ativa no momento.<br />Toque em Nova meta para começar.</p>
            </div>
          ) : (
            metasAtivas.map(meta => (
              <div key={meta.id} className={`gg-meta-card ${expandedId === meta.id ? 'expanded' : ''}`}>
                <button type="button" className="gg-meta-header" aria-expanded={expandedId===meta.id} onClick={() => toggleExpandir(meta.id)}>
                  <div className="gg-meta-title">
                    <FiTarget className="gg-meta-icon" />
                    <h3>{meta.titulo}</h3>
                  </div>
                  <FiChevronDown className="gg-expand-icon" />
                </button>

                {expandedId === meta.id && (
                  <div className="gg-meta-body">
                    <p>{meta.descricao || "Sem descrição."}</p>
                    <div className="gg-meta-controls">
                      <button className="gg-btn-concluir" onClick={() => handleAtualizarStatus(meta.id, 'CONCLUIDA')}>
                        <FiAward /> Concluída
                      </button>
                      <button className="gg-btn-desistir" onClick={() => handleAtualizarStatus(meta.id, 'DESISTIDA')}>
                        <FiXCircle /> Desistir
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'historico' && (
        <div className="gg-metas-list fade-in-metas">
          {historicoMetas.length === 0 ? (
            <div className="gg-empty-state">
              <FiAward className="gg-empty-icon" />
              <p>Nenhuma meta no histórico ainda.</p>
            </div>
          ) : (
            historicoMetas.map(meta => (
              <div key={meta.id} className={`gg-meta-card history-card ${meta.status.toLowerCase()}`}>
                <div className="gg-meta-header">
                  <div className="gg-meta-title">
                    {meta.status === 'CONCLUIDA' ? <FiAward className="gg-meta-icon done" /> : <FiXCircle className="gg-meta-icon gave-up" />}
                    <h3 className={meta.status === 'DESISTIDA' ? 'strike' : ''}>{meta.titulo}</h3>
                  </div>
                  <span className={`gg-status-badge ${meta.status.toLowerCase()}`}>
                    {meta.status === 'CONCLUIDA' ? 'Concluída' : 'Desistida'}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <form className="gg-goal-weight gg-photo-surface" onSubmit={saveWeightGoal}>
        <PremiumPhoto scene="goals" decorative />
        <div><span>SEU OBJETIVO / OPCIONAL</span><h2>META DE PESO.</h2>
          <p>Escolha um objetivo possível e acompanhe a evolução por novas pesagens.</p></div>
        <label>Meta de peso (kg)
          <input type="number" min="20" max="600" step="0.1" inputMode="decimal" value={weightGoal}
            placeholder="Ex.: 85" onChange={e=>setWeightGoal(e.target.value)}/>
        </label>
        <button type="submit" disabled={!accountId}>SALVAR META DE PESO</button>
        {weightNotice&&<p role="status">{weightNotice}</p>}
        <small>Salvo apenas neste navegador. Não estimamos prazo de perda ou ganho sem tendência de pesagens reais.</small>
      </form>
      {isModalOpen && (
        <dialog ref={modal} aria-label="Criar nova meta" className="master-dialog" onCancel={e=>{e.preventDefault();if(!saving)setIsModalOpen(false);}} onClick={e=>{if(e.target===modal.current&&!saving)setIsModalOpen(false);}}>
          <div className="gg-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="gg-modal-head">
              <h2>Criar Nova Meta</h2>
              <button aria-label="Fechar" className="gg-modal-close" disabled={saving} onClick={() => setIsModalOpen(false)}><FiX /></button>
            </div>
            <form onSubmit={handleCriarMeta}>
              {saveError&&<p role="alert">{saveError}</p>}
              <input
                type="text"
                disabled={saving} aria-label="Título da meta" placeholder="Título (ex: Correr 5km sem parar)"
                value={novaMetaTitulo}
                onChange={(e) => setNovaMetaTitulo(e.target.value)}
                required
              />
              <textarea
                disabled={saving} aria-label="Plano da meta" placeholder="Por que essa meta é importante? Qual o plano?"
                value={novaMetaDescricao}
                onChange={(e) => setNovaMetaDescricao(e.target.value)}
                rows="4"
              />
              <div className="gg-modal-actions">
                <button type="button" className="gg-btn-cancelar" disabled={saving} onClick={() => setIsModalOpen(false)}>Cancelar</button>
                <button type="submit" className="gg-btn-salvar" disabled={saving}>{saving?'Salvando…':'Salvar Meta'}</button>
              </div>
            </form>
          </div>
        </dialog>
      )}

    </div>
  );
};

export default MinhasMetasPage;