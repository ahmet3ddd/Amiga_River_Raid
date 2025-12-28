
import React, { useState, useEffect, useCallback } from 'react';
import GameEngine from './components/GameEngine';
import GameOver from './components/GameOver';
import { UserProgress, Language } from './types';
import { TRANSLATIONS } from './constants';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<'LOGIN' | 'START' | 'PLAYING' | 'GAMEOVER'>('LOGIN');
  const [pilotName, setPilotName] = useState('');
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [finalStats, setFinalStats] = useState({ score: 0, distance: 0 });
  const [startConfig, setStartConfig] = useState({ distance: 0, level: 1 });
  const [lang, setLang] = useState<Language>('TR');

  useEffect(() => {
    const saved = localStorage.getItem('river_raid_progress');
    if (saved) {
      const parsed: UserProgress = JSON.parse(saved);
      setPilotName(parsed.pilotName);
      setProgress(parsed);
      setLang(parsed.language || 'TR');
      setGameState('START');
    }
  }, []);

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pilotName.trim()) return;
    const newProgress: UserProgress = {
      pilotName: pilotName.trim(),
      highScore: 0,
      maxDistance: 0,
      maxLevel: 1,
      language: lang
    };
    localStorage.setItem('river_raid_progress', JSON.stringify(newProgress));
    setProgress(newProgress);
    setGameState('START');
  };

  const toggleLanguage = () => {
    const newLang = lang === 'TR' ? 'EN' : 'TR';
    setLang(newLang);
    if (progress) {
      const updated = { ...progress, language: newLang };
      localStorage.setItem('river_raid_progress', JSON.stringify(updated));
      setProgress(updated);
    }
  };

  const startGame = (resume: boolean = false) => {
    if (resume && progress) {
      const resumeDist = (progress.maxLevel - 1) * 2000;
      setStartConfig({ distance: resumeDist, level: progress.maxLevel });
    } else {
      setStartConfig({ distance: 0, level: 1 });
    }
    setGameState('PLAYING');
  };

  const handleGameOver = useCallback((score: number, distance: number) => {
    const saved = localStorage.getItem('river_raid_progress');
    if (saved) setProgress(JSON.parse(saved));
    setFinalStats({ score, distance });
    setGameState('GAMEOVER');
  }, []);

  const t = TRANSLATIONS[lang];

  return (
    <div className="h-full bg-[#0a0a0a] flex flex-col items-center overflow-hidden">
      <div className="py-3 px-4 flex justify-between items-center w-full bg-black/80 border-b border-red-900/50 shadow-lg z-50">
        <div className="w-10"></div>
        <div className="text-center">
          <h1 className="text-2xl md:text-3xl text-white font-retro font-bold tracking-tighter uppercase">
            RIVER <span className="text-red-600">RAID</span>
          </h1>
          {progress && <p className="text-[10px] text-green-500 font-retro uppercase mt-1 tracking-widest">Pilot: {progress.pilotName}</p>}
        </div>
        <button 
          onClick={toggleLanguage}
          className="bg-zinc-800 text-[10px] font-retro text-white px-2 py-1 rounded border border-zinc-700 hover:bg-zinc-700 transition-colors"
        >
          {lang}
        </button>
      </div>

      <div className="relative w-full h-full flex flex-col items-center justify-start">
        
        {/* LOGIN SCREEN */}
        {gameState === 'LOGIN' && (
          <div className="absolute inset-0 z-[120] bg-black flex flex-col items-center justify-center p-8 text-center">
            <h2 className="text-white text-xl font-retro mb-8 animate-pulse uppercase">{t.ENLIST}</h2>
            <form onSubmit={handleRegister} className="w-full max-w-[320px] space-y-6">
              <input 
                type="text" 
                maxLength={12}
                value={pilotName}
                onChange={(e) => setPilotName(e.target.value)}
                placeholder={t.ENTER_CALLSIGN}
                className="w-full bg-zinc-900 border-2 border-zinc-700 p-4 text-center text-white focus:border-red-600 outline-none uppercase font-retro text-[10px] tracking-widest transition-all"
              />
              <button type="submit" className="w-full bg-red-600 hover:bg-red-500 text-white p-5 font-retro text-[12px] shadow-xl active:scale-95 transition-all">
                {t.JOIN}
              </button>
            </form>
          </div>
        )}

        {/* START / RESUME SCREEN */}
        {gameState === 'START' && progress && (
          <div className="absolute inset-0 z-[100] mx-auto w-full max-w-[400px] flex flex-col items-center justify-center bg-black/95 px-8">
            <h2 className="text-white text-xl font-retro mb-4 uppercase text-center leading-tight">{t.WELCOME_BACK},<br/>{progress.pilotName}</h2>
            
            <div className="bg-zinc-900/50 border border-zinc-800 p-4 rounded-lg w-full mb-8 space-y-2">
              <div className="flex justify-between text-[10px] font-retro">
                <span className="text-zinc-500 uppercase">{t.BEST_SCORE}:</span>
                <span className="text-yellow-500">{progress.highScore}</span>
              </div>
              <div className="flex justify-between text-[10px] font-retro">
                <span className="text-zinc-500 uppercase">{t.MAX_SECTOR}:</span>
                <span className="text-yellow-500">{progress.maxLevel}</span>
              </div>
            </div>
            
            <div className="flex flex-col w-full gap-4">
              <button 
                onClick={() => startGame(false)}
                className="bg-red-600 hover:bg-red-500 text-white px-8 py-5 font-retro text-[12px] shadow-lg active:scale-95 transition-all"
              >
                {t.NEW_MISSION}
              </button>
              
              {progress.maxLevel > 1 && (
                <button 
                  onClick={() => startGame(true)}
                  className="bg-green-600 hover:bg-green-500 text-white px-8 py-5 font-retro text-[12px] shadow-lg border-2 border-white/10 active:scale-95 transition-all"
                >
                  {t.RESUME} {progress.maxLevel}
                </button>
              )}
            </div>

            <button 
              onClick={() => { if(confirm(lang === 'TR' ? 'Tüm veriler silinsin mi?' : 'Reset all progress?')) { localStorage.removeItem('river_raid_progress'); window.location.reload(); } }}
              className="mt-12 text-[10px] text-zinc-600 hover:text-white underline transition-colors"
            >
              {t.RESET_DATA}
            </button>
          </div>
        )}

        {gameState === 'GAMEOVER' && (
          <div className="absolute inset-0 z-[100] mx-auto w-full max-w-[400px]">
            <GameOver 
              score={finalStats.score} 
              distance={finalStats.distance} 
              onRestart={() => setGameState('START')} 
              language={lang}
            />
          </div>
        )}

        {gameState === 'PLAYING' && (
          <GameEngine 
            onGameOver={handleGameOver} 
            isPaused={false}
            startDistance={startConfig.distance}
            startLevel={startConfig.level}
            language={lang}
          />
        )}
      </div>
    </div>
  );
};

export default App;
