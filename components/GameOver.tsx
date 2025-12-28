
import React, { useEffect, useState } from 'react';
import { getMissionDebrief } from '../services/geminiService';
import { UserProgress, Language } from '../types';
import { TRANSLATIONS } from '../constants';

interface GameOverProps {
  score: number;
  distance: number;
  onRestart: () => void;
  language?: Language;
}

const GameOver: React.FC<GameOverProps> = ({ score, distance, onRestart, language = 'TR' }) => {
  const [debrief, setDebrief] = useState<string>(language === 'TR' ? "GÖREV VERİLERİ TOPLANIYOR..." : "COLLECTING MISSION DATA...");
  const [pilot, setPilot] = useState<string>("PILOT");

  useEffect(() => {
    const saved = localStorage.getItem('river_raid_progress');
    if (saved) {
      const progress: UserProgress = JSON.parse(saved);
      setPilot(progress.pilotName);
    }

    const fetchDebrief = async () => {
      // Explicitly cast to Language to fix the "Argument of type 'string' is not assignable to parameter of type 'Language'" error.
      const currentLanguage = language as Language;
      const text = await getMissionDebrief(score, distance, 3, currentLanguage);
      setDebrief(text);
    };
    fetchDebrief();
  }, [score, distance, language]);

  const t = TRANSLATIONS[language];

  return (
    <div className="absolute inset-0 bg-black/98 flex flex-col items-center justify-center p-8 text-center z-[100] overflow-y-auto">
      <h1 className="text-3xl text-red-600 font-retro mb-4 animate-pulse">{t.MISSION_FAILED}</h1>
      <p className="text-zinc-400 font-retro text-[8px] mb-8 tracking-[0.2em]">{t.PILOT_ID}: {pilot}</p>
      
      <div className="bg-zinc-900 border-l-4 border-green-600 p-6 mb-8 w-full max-w-md text-left shadow-2xl">
        <h2 className="text-green-500 font-retro text-[8px] mb-4 uppercase tracking-[3px]">
          {language === 'TR' ? "KOMODORUN MESAJI" : "COMMODORE'S MESSAGE"}
        </h2>
        <p className="text-zinc-100 text-sm leading-relaxed font-sans italic opacity-90">
          "{debrief}"
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-10 w-full max-w-[320px]">
        <div className="bg-zinc-900 p-4 border border-zinc-800 rounded">
          <p className="text-zinc-500 font-retro text-[6px] mb-2 uppercase tracking-widest">{t.FINAL_SCORE}</p>
          <p className="text-yellow-500 text-xl font-retro">{score}</p>
        </div>
        <div className="bg-zinc-900 p-4 border border-zinc-800 rounded">
          <p className="text-zinc-500 font-retro text-[6px] mb-2 uppercase tracking-widest">{t.DISTANCE}</p>
          <p className="text-blue-500 text-xl font-retro">{distance}m</p>
        </div>
      </div>

      <button 
        onClick={onRestart}
        className="w-full max-w-[320px] bg-white text-black py-5 font-retro text-[12px] hover:bg-yellow-400 transition-all uppercase shadow-[0_0_20px_rgba(255,255,255,0.1)] active:scale-95"
      >
        {t.RETURN_HANGAR}
      </button>
    </div>
  );
};

export default GameOver;
