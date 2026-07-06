import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { wireAudio } from './audio/sfx';
import { Game } from './engine/game';
import { detectLocale } from './i18n';
import { GameProvider } from './ui/hooks/useGame';

// The engine lives outside React entirely: constructed once, loads the save
// (applying capped offline earnings), then drives itself on its own rAF loop.
const game = new Game({ locale: detectLocale() });
const initialGrant = game.loadFromStorage();
game.start();
wireAudio(game);

// Autosave runs on a timer inside the engine; these cover the exits.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) game.save();
});
window.addEventListener('pagehide', () => game.save());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameProvider game={game}>
      <App initialGrant={initialGrant} />
    </GameProvider>
  </StrictMode>,
);
