// src/components/Carousel.js
import React from 'react';
import { Link } from 'react-router-dom';
import './Carousel.css';

function Carousel({ title, items }) {
  return (
    <div className="scroll-section">
      <h3 className="scroll-section-title">{title}</h3>
      <div className="scroll-container">
        {items.map(item => {
          // Define o estilo do card aqui, aplicando a imagem de fundo
          const cardStyle = {
            backgroundImage: `linear-gradient(rgba(0,0,0,0.1), rgba(0,0,0,0.8)), url(${item.imageSrc||'/goals.webp'}),url(/gym.webp)`
          };

          // Define o conteúdo do card (título)
          const cardContent = (
            <div className="card-content-vertical">
              <h4>{item.title}</h4>
            </div>
          );

          // Se for um link externo, usa <a>. Senão, usa <Link>.
          return item.isExternal ? (
            <a href={item.link} key={item.id} className="topic-card-vertical" style={cardStyle} target="_blank" rel="noopener noreferrer">
              {cardContent}
            </a>
          ) : (
            <Link to={item.link} key={item.id} className="topic-card-vertical" style={cardStyle}>
              {cardContent}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default Carousel;