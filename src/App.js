import {syncCardio} from './utils/cardioStore';
import CardioPage from './pages/CardioPage';
import {pageTop} from './utils/pageTop';
import MemberMenu from './components/MemberMenu';
import SleepPage from './pages/SleepPage';
import {playCue} from './components/Sound';
import NetworkStatus from './components/NetworkStatus';

import './styles/mobileGym.css';
import React, { useRef, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import './App.css';

import HomePage from './pages/HomePage';
import ProfileForm from './pages/ProfileForm';
import MobileMenu from './components/MobileMenu';
import TutorialModal from './components/TutorialModal';
import MeAjudePage from './pages/MeAjudePage';
import TrainingModels from './pages/TrainingModels';
import TrainingTodayPage from './pages/TrainingTodayPage';
import TrainingPlanPage from './pages/TrainingPlanPage';
import MuscleGroupPage from './pages/MuscleGroupPage';
import DietPage from './pages/DietPage';
import NutritionTodayPage from './pages/NutritionTodayPage';
import DailyNavigation from './components/DailyNavigation';
import DesktopRail from './components/DesktopRail';
import CuriositiesPage from './pages/CuriositiesPage';
import PortfolioPage from './pages/PortfolioPage';
import AboutMePage from './pages/AboutMePage';
import BibliotecaPage from './pages/BibliotecaPage';
import DiarioPage from './pages/DiarioPage';
import DiarioAlimentarPage from './pages/DiarioAlimentarPage';
import ProfilePage from './pages/ProfilePage';
import RoutineGeneratorPage from './pages/RoutineGeneratorPage';
import ExerciseLibraryPage from './pages/ExerciseLibraryPage';
import ExerciseDetailPage from './pages/ExerciseDetailPage';
import LoginPage from './pages/LoginPage';
import HistoryPage  from './pages/HistoryPage';
import PersonalPage from './pages/PersonalPage';
import ExperienceOnboardingPage from './pages/ExperienceOnboardingPage';
import ExperienceSettingsPage from './pages/ExperienceSettingsPage';
import {experienceGate} from './utils/experience';
import {experienceRouteAllowed} from './utils/experienceNavigation';
import {logoutUser} from './services/apiService';
import {ExperienceProvider,useExperience} from './context/ExperienceContext';
import ProfessionalAuthPage from './pages/ProfessionalAuthPage';
import CoachDashboard from './pages/CoachDashboard';
import RegistrosPage from './pages/RegistrosPage';
import SignupPage from './pages/SignupPage';
import MinhasMetasPage from './pages/MinhasMetasPage';



import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { FiMenu, FiX, FiArrowRight } from "react-icons/fi";
import FoodLibraryPage from './pages/FoodLibraryPage';
import { isLoggedIn, isSuperAdmin, isPersonal } from './utils/auth';
import { nutritionLegacyAliases, nutritionHome } from './utils/nutritionRoutes';
import { getSwipeDestination, shouldIgnoreSwipeOrigin } from './utils/swipeNavigation';
import './components/Header.css';
import './styles/metalFinish.css';
import './styles/interactionPolish.css';
import './styles/redEdition.css';
import './styles/premiumModules.css';
import './styles/premiumRefinements.css';
import './styles/adaptivePolish.css';


function OpenBusiness(){
  React.useEffect(()=>{window.location.reload();},[]);
  return <p role="status">Abrindo o GabGym Business…</p>;
}

function RequireAuth({ children, admin = false, professional = false }) {
  if (!isLoggedIn()) return <Navigate to={professional ? "/login-personal" : "/login"} replace />;
  if (professional && !isPersonal()) return <Navigate to="/meu-personal" replace />;
  if (!professional && isPersonal()) return <Navigate to="/painel-personal" replace />;
  if (admin && !isSuperAdmin()) return <Navigate to="/perfil" replace />;
  return children;
}

function AppContent() {
  const { t } = useTranslation();
  const {settings,ready,accountId,error,refresh}=useExperience();
  const student=isLoggedIn()&&!isPersonal()&&!isSuperAdmin();

  React.useEffect(()=>{
    if(!student||!accountId)return;
    const flush=()=>syncCardio(accountId);
    flush();
    window.addEventListener('online',flush);
    return ()=>window.removeEventListener('online',flush);
  },[student,accountId]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showTutorialModal, setShowTutorialModal] = useState(false);
  const location = useLocation();
  React.useLayoutEffect(()=>{
    if(!location.hash)pageTop();
  },[location.pathname,location.hash]);
  const navigate = useNavigate();
  const swipeStart = useRef(null);
  const swipeSurface = useRef(null);
  const resetSwipe = () => { if (swipeSurface.current) { swipeSurface.current.style.transform = ''; swipeSurface.current.style.transition = ''; } };

  const isOverlayActive = isMobileMenuOpen || showTutorialModal;
  const isAuthPage = ['/painel-personal','/login','/signup','/login-personal','/cadastro-personal'].includes(location.pathname);

  const toggleMobileMenu = () => setIsMobileMenuOpen(prev => !prev);

  const toggleTutorialModal = () => {
    setShowTutorialModal(prev => !prev);
  };

  const closeAllMenus = () => {
    setIsMobileMenuOpen(false);
  };
  
  const handleLogoClick = () => {
    if (location.pathname === '/') {
      pageTop();
    }
    closeAllMenus();
  };

  const onTabTouchStart = event => {
    swipeStart.current=null;
    if(!isLoggedIn()||document.querySelector('[data-active-session=true],.gg-hub-sheet.is-visible,.mm-cloud')||isOverlayActive||window.innerWidth>767)return;
    if(event.touches.length!==1||shouldIgnoreSwipeOrigin(event.target,event.currentTarget))return;
    const touch=event.touches[0];
    if(touch.clientX<28||touch.clientX>window.innerWidth-28)return;
    swipeStart.current={x:touch.clientX,y:touch.clientY,id:touch.identifier,at:Date.now()};
  };
  const onTabTouchMove = event => {
    const start = swipeStart.current;
    if (!start || !swipeSurface.current || event.touches.length !== 1) return;
    const touch = event.touches[0];
    const dx = touch.clientX - start.x, dy = touch.clientY - start.y;
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 12) { swipeStart.current = null; resetSwipe(); return; }
    if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
    const pageIndex = ['/', '/alimentacao', '/treino', '/sono'].indexOf(location.pathname);
    if (pageIndex < 0) return;
    const edge = (pageIndex === 0 && dx > 0) || (pageIndex === 3 && dx < 0);
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const offset = Math.sign(dx)*140*(1-Math.exp(-Math.abs(dx)*(edge?.001:.005)));
    swipeSurface.current.style.transition = 'none';
    swipeSurface.current.style.transform = `translate3d(${offset}px,0,0)`;
  };
  const onTabTouchEnd = event => {
    const start=swipeStart.current;swipeStart.current=null;
    if(swipeSurface.current){swipeSurface.current.style.transition='transform 250ms cubic-bezier(.2,.8,.2,1)';swipeSurface.current.style.transform='';}
    if(!start||isOverlayActive||event.changedTouches.length!==1)return;
    const touch=event.changedTouches[0];if(touch.identifier!==start.id)return;
    const next=getSwipeDestination(location.pathname,touch.clientX-start.x,touch.clientY-start.y,Date.now()-start.at);
    if(next){
      const moduleKey=({'/alimentacao':'food','/treino':'workout'})[next];
      if(!student||!moduleKey||settings[moduleKey]){playCue('swipe');
        const el=swipeSurface.current;
        if(el&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
          resetSwipe();
          el.animate?.([{transform:'translate3d('+(touch.clientX<start.x?48:-48)+'px,0,0)',opacity:.65},{transform:'translate3d(0,0,0)',opacity:1}],{duration:275,easing:'cubic-bezier(.16,.85,.25,1)'});
        }
        navigate(next);}
    }
  };

  React.useLayoutEffect(()=>{
    const handle=new URLSearchParams(location.search).get('personal');
    if((!student||!settings.completed)&&location.pathname==='/meu-personal'&&/^[a-zA-Z0-9_.-]{3,40}$/.test(handle||''))sessionStorage.setItem('coachInvite',handle);
  },[location.pathname,location.search,student,settings.completed]);
  const gate=experienceGate({student,ready,accountId,completed:settings.completed,path:location.pathname});
  if(gate==='loading'||gate==='unavailable')return <div className="App gg-required-experience"><main className="gg-experience-wait"><img src="/volt.svg" alt="GABGYM"/><h1>{t('experience.loading')}</h1>{gate==='unavailable'&&<><p role="alert">{error||t('experience.error')}</p><button type="button" onClick={refresh}>{t('journal.retry')}</button></>}<button type="button" onClick={async()=>{try{await logoutUser();}catch{}navigate('/login',{replace:true});}}>{t('profilePage.logout')}</button></main></div>;
  if(gate==='redirect')return <Navigate to="/experiencia" replace/>;
  if(gate==='onboarding')return <div className="App gg-required-experience" data-gg-mode={settings.mode}><ExperienceOnboardingPage/></div>;
  if(student&&location.pathname==='/'&&sessionStorage.getItem('coachInvite')){
    const handle=sessionStorage.getItem('coachInvite');
    return <Navigate replace to={'/meu-personal?personal='+encodeURIComponent(handle)}/>;
  }
  if(student&&location.pathname!=='/meu-personal'&&!experienceRouteAllowed(location.pathname,settings))return <Navigate to="/" replace/>;

  return (
    <div className="App" data-gg-mode={settings.mode}>
      {!isAuthPage && <header className="gg-header">
        <div className="gg-logo-container">
          <Link to="/" className="gg-logo-link" data-cue="hub" onClick={handleLogoClick}>
            <img className="gg-header-monogram" src="/volt.svg" alt="" aria-hidden="true"/>
            <span className="gg-logo-text">GABGYM</span>
          </Link>
        </div>
        <div className="gg-header-right">{student&&<MemberMenu/>}
          {(!student)&&<Link
            to={isLoggedIn() ? (isPersonal()?'/painel-personal':(isSuperAdmin() ? '/admin' : '/perfil')) : '/login'}
            className="gg-header-cta"
          >
            {isLoggedIn() ? t('header.meu_perfil') : t('header.criar_perfil')} <FiArrowRight />
          </Link>}
          {isSuperAdmin()&&isLoggedIn()&&!isPersonal() && <button type="button" className={"gg-hamburger"+(isMobileMenuOpen?" is-open":"")} onClick={toggleMobileMenu} aria-label={isMobileMenuOpen?t('nav.closeMenu'):t('nav.openMenu')} aria-expanded={isMobileMenuOpen}>
            {isMobileMenuOpen?<FiX className="gg-menu-symbol" aria-hidden="true"/>:<FiMenu className="gg-menu-symbol" aria-hidden="true"/>}
          </button>}
        </div>
      </header>}
      
      {isLoggedIn() && !isAuthPage && !isPersonal() && <DesktopRail />}

      {isOverlayActive && ( <div className={`site-blur-overlay active`} onClick={() => { closeAllMenus(); setShowTutorialModal(false); }}></div> )}
      {student&&['/configuracoes','/profile-form','/historico','/exercise-library','/routine-generator','/registros'].includes(location.pathname)&&<button className="pulse-back" data-cue="back" onClick={()=>window.history.state?.idx>0?navigate(-1):navigate('/',{replace:true})}>‹ Voltar</button>}
      <NetworkStatus/><ToastContainer position="top-right" className="gg-toast-container" newestOnTop limit={3} autoClose={3200} hideProgressBar={false} theme="dark" closeOnClick={false} draggable={false}/>

      <main ref={swipeSurface} className={isAuthPage ? 'gg-auth-main' : 'gg-swipe-surface'} onTouchStart={onTabTouchStart} onTouchMove={onTabTouchMove} onTouchEnd={onTabTouchEnd} onTouchCancel={()=>{swipeStart.current=null;resetSwipe();}}>
        <Routes>
          <Route path="/" element={isPersonal()?<Navigate to="/painel-personal" replace />:<HomePage />} />
          <Route path="/perfil" element={<RequireAuth><ProfilePage /></RequireAuth>} />
          <Route path="/profile-form" element={<RequireAuth><ProfileForm /></RequireAuth>} />
          <Route path="/legado/diario" element={<RequireAuth><DiarioPage /></RequireAuth>} />
          {nutritionLegacyAliases.map(path => <Route key={path} path={path} element={<Navigate to={nutritionHome} replace />} />)}
          <Route path="/legado/diario-alimentar" element={<RequireAuth><DiarioAlimentarPage /></RequireAuth>} />
          <Route path="/legado/biblioteca-alimentos" element={<FoodLibraryPage />} />
          <Route path="/training-models" element={<Navigate to="/treino" replace />} />
          <Route path="/treino" element={<RequireAuth><TrainingTodayPage /></RequireAuth>} />
          <Route path="/legado/training-models" element={<TrainingModels />} />
          <Route path="/legado/dietas" element={<DietPage />} />
          <Route path="/alimentacao" element={<RequireAuth><NutritionTodayPage /></RequireAuth>} />
          <Route path="/sono" element={<RequireAuth><SleepPage/></RequireAuth>}/>
          <Route path="/cardio/*" element={<RequireAuth><CardioPage key={accountId}/></RequireAuth>}/>
          <Route path="/curiosidades" element={<CuriositiesPage />} />
          <Route path="/biblioteca" element={<BibliotecaPage />} />
          <Route path="/me-ajude" element={<MeAjudePage />} />
          <Route path="/plano-de-treino/:days" element={<TrainingPlanPage />} />
          <Route path="/exercicios/:group" element={<MuscleGroupPage />} />
          <Route path="/business" element={<OpenBusiness />} />
          <Route path="/portfolio" element={<PortfolioPage />} />
          <Route path="/about-me" element={<AboutMePage />} />
          <Route path="/routine-generator" element={<RoutineGeneratorPage />} />
          <Route path="/exercise-library" element={<ExerciseLibraryPage />} />
          <Route path="/exercicio/:exerciseId" element={<ExerciseDetailPage />} />
          <Route path="/historico" element={<RequireAuth><HistoryPage /></RequireAuth>} />
          <Route path="/meu-personal" element={<RequireAuth><PersonalPage /></RequireAuth>} />
          <Route path="/experiencia" element={<RequireAuth><ExperienceOnboardingPage /></RequireAuth>} />
          <Route path="/configuracoes" element={<RequireAuth><ExperienceSettingsPage /></RequireAuth>} />
          <Route path="/painel-personal" element={<RequireAuth professional><CoachDashboard /></RequireAuth>} />
          <Route path="/registros" element={<RequireAuth><RegistrosPage /></RequireAuth>} />
          <Route path="/minhas-metas" element={<RequireAuth><MinhasMetasPage /></RequireAuth>} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/login-personal" element={<ProfessionalAuthPage mode="login" />} />
          <Route path="/cadastro-personal" element={<ProfessionalAuthPage mode="signup" />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="*" element={<Navigate to={isLoggedIn()?'/perfil':'/'} replace/>}/>
        </Routes>
      </main>
      
      {!isAuthPage && isLoggedIn() && !isPersonal() && <DailyNavigation />}
      {isSuperAdmin()&&isLoggedIn()&&!isPersonal() && <MobileMenu isOpen={isMobileMenuOpen} onClose={toggleMobileMenu} onTutorialClick={toggleTutorialModal} />}
      {showTutorialModal && ( <TutorialModal onClose={toggleTutorialModal} /> )}
    </div>
  );
}

function App() {
  return (
    <Router>
      <ExperienceProvider><AppContent /></ExperienceProvider>
    </Router>
  );
}

export default App;