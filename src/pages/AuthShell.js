import React from 'react';
import {useTranslation} from 'react-i18next';
import { Link } from 'react-router-dom';
import Sound from '../components/Sound';
import '../styles/premiumExperience.css';
import './AuthPremium.css';

export default function AuthShell({ type = 'login', title, subtitle, children, footer, audience = 'student' }) {
  const {t}=useTranslation();
  const isSignup = type === 'signup';
  const coach = audience === 'personal';
  return (
    <div className="gg-auth-screen gg-auth-premium">
      <header className="gg-auth-masthead">
        <Link to="/" className="gg-auth-brand" aria-label="GABGYM, ir para o início">
          <img className="gg-auth-brand-symbol" src="/volt.svg" alt="" aria-hidden="true"/>
          <strong>GAB<span>GYM</span></strong>
        </Link>
        <div className="gg-auth-masthead-side"><Sound/>
          <Link to={coach ? (isSignup ? '/login-personal' : '/cadastro-personal') : (isSignup ? '/login' : '/signup')} className="gg-auth-masthead-link">
            {isSignup ? t('auth.signIn') : t('auth.newUser')} <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </header>

      <div className="gg-auth-stage">
        <section className="gg-auth-showcase" aria-label="Nossa filosofia">
          <img className="gg-auth-backdrop-photo"
            src={coach?"/coach/6.webp":"/barra.webp"} srcSet={coach?undefined:"/barra.webp 1440w"}
            sizes="(max-width: 770px) 100vw, 54vw"
            alt={coach?"Atleta treinando na academia":"Atleta treinando com barra na academia"}
            loading="eager" decoding="async" />
          <div className="gg-auth-photo-overlay" aria-hidden="true" />
          <div className="gg-auth-showcase-copy">
            <h1>{coach ? <>CUIDE.<br /><em>INSPIRE.</em></> : <>CONTINUE.<br /><em>MAIS FORTE.</em></>}</h1>
          </div>

          <div className="gg-auth-performance-strip" aria-label="Nossa filosofia"><span>{coach?'GABGYM PERSONAL':'O PROGRESSO É SEU.'}</span></div>

          {!coach&&<span className="gg-auth-photo-credit">
            FOTO: <a href="https://unsplash.com/photos/woman-standing-and-carrying-barbell-eFx1KZhaSvo" target="_blank" rel="noreferrer">SUSHIL GHIMIRE / UNSPLASH</a>
          </span>}
        </section>

        <section className="gg-auth-access" aria-label={title}>
          <div className="gg-auth-panel">
            <span className="gg-auth-context">
              <span className="gg-auth-context-marker" aria-hidden="true" />
              {coach?'GABGYM PERSONAL':isSignup ? 'PRIMEIRO PASSO' : 'ÁREA DE ACESSO'}
            </span>
            <h2>{title}</h2>
            <p className="gg-auth-description">{subtitle}</p>
            {children}
            <div className="gg-auth-bottom">{footer}</div>
          </div>
        </section>
      </div>

    </div>
  );
}
