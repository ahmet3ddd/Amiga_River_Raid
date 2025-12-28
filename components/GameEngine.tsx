
import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as C from '../constants';
import { Entity, Bullet, GameState, RiverSegment, EntityType, UserProgress, Language } from '../types';
import { TRANSLATIONS } from '../constants';

interface GameEngineProps {
  onGameOver: (score: number, distance: number) => void;
  isPaused: boolean;
  startDistance?: number;
  startLevel?: number;
  language?: Language;
}

const GameEngine: React.FC<GameEngineProps> = ({ onGameOver, isPaused, startDistance = 0, startLevel = 1, language = 'TR' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const radarCanvasRef = useRef<HTMLCanvasElement>(null);
  const frameCount = useRef(0);
  const [needsPermission, setNeedsPermission] = useState(false);
  const [showIntel, setShowIntel] = useState(false);
  
  const tiltX = useRef(0);
  const tiltY = useRef(0);
  const calibration = useRef({ beta: 0, gamma: 0 });

  const initialGameState: GameState = {
    score: 0,
    fuel: C.INITIAL_FUEL,
    lives: C.INITIAL_LIVES,
    isGameOver: false,
    isPaused: false,
    distance: startDistance,
    speed: C.MIN_GAME_SPEED,
    level: startLevel,
  };

  const gameState = useRef<GameState>({ ...initialGameState });
  const playerPos = useRef({ x: C.CANVAS_WIDTH / 2, y: C.CANVAS_HEIGHT - 100 });
  const segments = useRef<RiverSegment[]>([]);
  const entities = useRef<Entity[]>([]);
  const bullets = useRef<Bullet[]>([]);
  const keys = useRef<{ [key: string]: boolean }>({});
  const lastShot = useRef(0);

  const t = TRANSLATIONS[language || 'TR'];

  const saveProgress = useCallback(() => {
    const saved = localStorage.getItem('river_raid_progress');
    if (saved) {
      const progress: UserProgress = JSON.parse(saved);
      if (gameState.current.score > progress.highScore) progress.highScore = gameState.current.score;
      if (gameState.current.distance > progress.maxDistance) progress.maxDistance = gameState.current.distance;
      if (gameState.current.level > progress.maxLevel) progress.maxLevel = gameState.current.level;
      localStorage.setItem('river_raid_progress', JSON.stringify(progress));
    }
  }, []);

  const initRiver = () => {
    const initialSegments: RiverSegment[] = [];
    // Başlangıçta ekranın çok daha ilerisini (negatif Y) dolduruyoruz
    for (let i = C.CANVAS_HEIGHT; i > -2500; i -= 10) {
      initialSegments.push({
        y: i,
        leftBank: 80,
        rightBank: C.CANVAS_WIDTH - 80
      });
    }
    segments.current = initialSegments.reverse(); // Küçük Y'den büyük Y'ye
  };

  const resetGameManually = () => {
    gameState.current = { ...initialGameState };
    playerPos.current = { x: C.CANVAS_WIDTH / 2, y: C.CANVAS_HEIGHT - 100 };
    entities.current = [];
    bullets.current = [];
    initRiver();
  };

  useEffect(() => {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIOS && (typeof (DeviceOrientationEvent as any).requestPermission === 'function')) {
      setNeedsPermission(true);
    } else {
      window.addEventListener('deviceorientation', handleOrientation);
    }
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, []);

  const requestGyroPermission = async () => {
    try {
      const response = await (DeviceOrientationEvent as any).requestPermission();
      if (response === 'granted') {
        window.addEventListener('deviceorientation', handleOrientation);
        setNeedsPermission(false);
      }
    } catch (e) {
      console.error("Permission denied", e);
    }
  };

  const handleOrientation = (event: DeviceOrientationEvent) => {
    if (!event.beta || !event.gamma) return;
    if (calibration.current.beta === 0) {
      calibration.current = { beta: event.beta, gamma: event.gamma };
    }
    const deadzone = 2;
    const sensitivity = 0.05;
    let dx = event.gamma - calibration.current.gamma;
    let dy = event.beta - calibration.current.beta;
    tiltX.current = Math.abs(dx) > deadzone ? Math.max(-1, Math.min(1, dx * sensitivity)) : 0;
    tiltY.current = Math.abs(dy) > deadzone ? Math.max(-1, Math.min(1, -dy * sensitivity)) : 0;
  };

  useEffect(() => {
    initRiver();
    const handleKeyDown = (e: KeyboardEvent) => (keys.current[e.code] = true);
    const handleKeyUp = (e: KeyboardEvent) => (keys.current[e.code] = false);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const setInput = (key: string, value: boolean) => {
    keys.current[key] = value;
  };

  const spawnEntity = (y: number) => {
    const types: EntityType[] = ['SHIP', 'HELICOPTER', 'FUEL'];
    const type = types[Math.floor(Math.random() * types.length)];
    const segment = segments.current.find(s => Math.abs(s.y - y) < 20);
    if (!segment) return;

    const margin = 30;
    const x = segment.leftBank + margin + Math.random() * (segment.rightBank - segment.leftBank - 2 * margin);
    
    entities.current.push({
      id: Math.random().toString(36),
      type,
      x,
      y,
      width: type === 'SHIP' ? 32 : 24,
      height: 16,
      speedX: type === 'HELICOPTER' ? (Math.random() > 0.5 ? 1.5 : -1.5) : 0,
      points: type === 'FUEL' ? 50 : (type === 'HELICOPTER' ? 150 : 100),
      destroyed: false
    });
  };

  const update = useCallback(() => {
    if (gameState.current.isGameOver || isPaused || showIntel) return;
    
    frameCount.current++;

    const moveX = (keys.current['ArrowLeft'] || keys.current['KeyA'] ? -1 : 0) + 
                  (keys.current['ArrowRight'] || keys.current['KeyD'] ? 1 : 0) + 
                  tiltX.current;
    playerPos.current.x += moveX * C.PLAYER_SPEED_X;

    const moveY = (keys.current['ArrowUp'] || keys.current['KeyW'] ? 1 : 0) + 
                  (keys.current['ArrowDown'] || keys.current['KeyS'] ? -1 : 0) + 
                  tiltY.current;

    if (moveY > 0.3) {
      gameState.current.speed = Math.min(gameState.current.speed + 0.1, C.MAX_GAME_SPEED);
    } else if (moveY < -0.3) {
      gameState.current.speed = Math.max(gameState.current.speed - 0.1, C.MIN_GAME_SPEED);
    } else {
      if (gameState.current.speed > C.MIN_GAME_SPEED) {
          gameState.current.speed = Math.max(C.MIN_GAME_SPEED, gameState.current.speed - 0.05);
      }
    }

    playerPos.current.x = Math.max(0, Math.min(C.CANVAS_WIDTH - C.PLAYER_WIDTH, playerPos.current.x));

    if ((keys.current['Space'] || keys.current['KeyJ'] || keys.current['TOUCH_FIRE']) && Date.now() - lastShot.current > 300) {
      bullets.current.push({ x: playerPos.current.x + C.PLAYER_WIDTH / 2, y: playerPos.current.y });
      lastShot.current = Date.now();
    }

    // Hareket
    segments.current.forEach(s => s.y += gameState.current.speed);
    entities.current.forEach(e => e.y += gameState.current.speed);
    gameState.current.distance += Math.floor(gameState.current.speed / 2);

    const newLevel = Math.floor(gameState.current.distance / 2000) + 1;
    if (newLevel > gameState.current.level) {
      gameState.current.level = newLevel;
      saveProgress();
    }

    // Yeni segment oluşturma eşiği (Radar için çok ileriyi oluşturuyoruz)
    if (segments.current[0].y > -2500) {
      const first = segments.current[0];
      const change = (Math.random() - 0.5) * 20;
      const newLeft = Math.max(20, Math.min(150, first.leftBank + change));
      const newRight = Math.min(C.CANVAS_WIDTH - 20, Math.max(C.CANVAS_WIDTH - 150, first.rightBank + change));
      const newSegment = { y: first.y - 10, leftBank: newLeft, rightBank: newRight };
      segments.current.unshift(newSegment);
      if (Math.random() < 0.04) spawnEntity(newSegment.y);
    }
    
    // Arkada kalanları temizle
    if (segments.current.length > 500) segments.current.pop();

    bullets.current = bullets.current.filter(b => {
      b.y -= 10;
      return b.y > 0;
    });

    entities.current.forEach(e => {
      e.x += e.speedX;
      const seg = segments.current.find(s => Math.abs(s.y - e.y) < 20);
      if (seg && (e.x < seg.leftBank || e.x + e.width > seg.rightBank)) {
        e.speedX *= -1;
      }
    });
    // Sadece arkada kalan ve yok olanları temizle, öndekiler radarda kalsın
    entities.current = entities.current.filter(e => e.y < C.CANVAS_HEIGHT + 100 && !e.destroyed);

    const pX = playerPos.current.x;
    const pY = playerPos.current.y;

    const currentSeg = segments.current.find(s => Math.abs(s.y - pY) < 15);
    if (currentSeg) {
      if (pX < currentSeg.leftBank || pX + C.PLAYER_WIDTH > currentSeg.rightBank) die();
    }

    gameState.current.fuel -= C.FUEL_CONSUMPTION_RATE * (gameState.current.speed / 2);
    if (gameState.current.fuel <= 0) die();

    bullets.current.forEach((b, bi) => {
      entities.current.forEach((e) => {
        if (!e.destroyed && b.x > e.x && b.x < e.x + e.width && b.y > e.y && b.y < e.y + e.height) {
          e.destroyed = true;
          bullets.current.splice(bi, 1);
          gameState.current.score += e.points;
        }
      });
    });

    entities.current.forEach(e => {
      if (!e.destroyed && pX < e.x + e.width && pX + C.PLAYER_WIDTH > e.x && pY < e.y + e.height && pY + C.PLAYER_HEIGHT > e.y) {
        if (e.type === 'FUEL') gameState.current.fuel = Math.min(C.MAX_FUEL, gameState.current.fuel + C.FUEL_REFILL_RATE);
        else die();
      }
    });

  }, [isPaused, onGameOver, saveProgress, showIntel]);

  const die = () => {
    gameState.current.lives -= 1;
    gameState.current.fuel = C.INITIAL_FUEL;
    playerPos.current.x = C.CANVAS_WIDTH / 2;
    if (gameState.current.lives <= 0) {
      saveProgress();
      gameState.current.isGameOver = true;
      onGameOver(gameState.current.score, gameState.current.distance);
    }
  };

  const drawPlayer = (ctx: CanvasRenderingContext2D, x: number, y: number, mini: boolean = false) => {
    const w = mini ? 15 : C.PLAYER_WIDTH;
    const h = mini ? 10 : C.PLAYER_HEIGHT;
    ctx.save();
    if (!mini) {
        ctx.translate(x + w/2, y + h/2);
        ctx.rotate(tiltX.current * 0.3);
        ctx.translate(-(x + w/2), -(y + h/2));
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + w * 0.4, y, w * 0.2, h);
    ctx.fillStyle = '#cccccc';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.1, y + h * 0.8);
    ctx.lineTo(x + w * 0.9, y + h * 0.8);
    ctx.lineTo(x + w * 0.5, y + h * 0.2);
    ctx.fill();
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(x + w * 0.4, y, w * 0.2, h * 0.15);
    ctx.restore();
  };

  const drawEnemy = (ctx: CanvasRenderingContext2D, e: Entity) => {
    const { x, y, width: w, height: h, type } = e;
    if (type === 'SHIP') {
      ctx.fillStyle = '#333333';
      ctx.fillRect(x, y + h * 0.4, w, h * 0.6);
      ctx.fillStyle = '#888888';
      ctx.fillRect(x + w * 0.2, y + h * 0.1, w * 0.6, h * 0.3);
    } else if (type === 'HELICOPTER') {
      ctx.fillStyle = '#ff3300';
      ctx.fillRect(x + w * 0.2, y + h * 0.3, w * 0.6, h * 0.6);
      ctx.fillRect(x + w * 0.8, y + h * 0.4, w * 0.2, h * 0.2);
      ctx.fillStyle = '#ffffff';
      const bladePos = (frameCount.current % 4) < 2 ? 0 : 1;
      if (bladePos === 0) ctx.fillRect(x, y + h * 0.2, w, 2);
      else ctx.fillRect(x + w * 0.5 - 1, y, 2, h * 0.4);
    } else if (type === 'FUEL') {
      ctx.fillStyle = '#ffff00';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#000000';
      ctx.font = 'bold 8px Arial';
      ctx.fillText(t.FUEL, x + 1, y + h * 0.7);
    }
  };

  const drawRadar = (ctx: CanvasRenderingContext2D) => {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0, 20, 0, 0.8)';
    ctx.fillRect(0, 0, w, h);
    
    // Scanline
    const scanlineY = (frameCount.current * 2) % h;
    ctx.fillStyle = 'rgba(0, 255, 0, 0.15)';
    ctx.fillRect(0, scanlineY, w, 2);

    // Ölçeklendirme (Genişletilmiş menzil: -2400'den 600'e kadar 3000 birim)
    const totalRange = 3000;
    const scaleX = w / C.CANVAS_WIDTH;
    const scaleY = h / totalRange;

    // Oyuncu radarda (Y sabitlenmiş bir görünüm için playerPos.y'yi ölçekliyoruz)
    ctx.fillStyle = '#fff';
    const radarPlayerY = h - (C.CANVAS_HEIGHT - playerPos.current.y) * scaleY;
    ctx.fillRect(playerPos.current.x * scaleX, radarPlayerY, 4, 4);

    // Nesneler radarda
    entities.current.forEach(e => {
      if (e.destroyed) return;
      // Nesnenin radardaki dikey pozisyonu
      const radarY = h - (C.CANVAS_HEIGHT - e.y) * scaleY;
      
      if (radarY >= 0 && radarY <= h) {
        if (e.type === 'FUEL') ctx.fillStyle = '#ff0';
        else if (e.type === 'HELICOPTER') ctx.fillStyle = '#f00';
        else ctx.fillStyle = '#888';
        ctx.fillRect(e.x * scaleX, radarY, 3, 3);
      }
    });

    // Grid
    ctx.strokeStyle = 'rgba(0, 255, 0, 0.1)';
    ctx.lineWidth = 1;
    for(let i=0; i<h; i+=20) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
  };

  const draw = useCallback((ctx: CanvasRenderingContext2D) => {
    ctx.clearRect(0, 0, C.CANVAS_WIDTH, C.CANVAS_HEIGHT);
    ctx.fillStyle = C.RIVER_COLOR;
    ctx.fillRect(0, 0, C.CANVAS_WIDTH, C.CANVAS_HEIGHT);
    ctx.fillStyle = C.LAND_COLOR;
    
    // Sadece ekranda olan segmentleri çiz
    segments.current.forEach((s, i) => {
      if (s.y < -50 || s.y > C.CANVAS_HEIGHT + 50) return;
      if (i === 0) return;
      const prev = segments.current[i - 1];
      ctx.beginPath();
      ctx.moveTo(0, prev.y); ctx.lineTo(prev.leftBank, prev.y); ctx.lineTo(s.leftBank, s.y); ctx.lineTo(0, s.y); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(C.CANVAS_WIDTH, prev.y); ctx.lineTo(prev.rightBank, prev.y); ctx.lineTo(s.rightBank, s.y); ctx.lineTo(C.CANVAS_WIDTH, s.y); ctx.fill();
    });

    entities.current.forEach(e => {
        if (e.y > -50 && e.y < C.CANVAS_HEIGHT + 50) drawEnemy(ctx, e);
    });

    ctx.fillStyle = '#ffff00';
    bullets.current.forEach(b => ctx.fillRect(b.x - 1, b.y, 3, 12));
    drawPlayer(ctx, playerPos.current.x, playerPos.current.y);
    drawHUD(ctx);

    const radarCtx = radarCanvasRef.current?.getContext('2d');
    if (radarCtx) drawRadar(radarCtx);
  }, [language]);

  const drawHUD = (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, C.CANVAS_HEIGHT - 40, C.CANVAS_WIDTH, 40);
    
    // Score
    ctx.fillStyle = '#fff';
    ctx.font = '10px "Press Start 2P"';
    ctx.fillText(`${gameState.current.score}`, 10, C.CANVAS_HEIGHT - 15);
    
    // Fuel Bar
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(100, C.CANVAS_HEIGHT - 25, 100, 15);
    ctx.fillStyle = gameState.current.fuel < 20 ? (frameCount.current % 10 < 5 ? '#f00' : '#440') : '#ff0';
    ctx.fillRect(100, C.CANVAS_HEIGHT - 25, gameState.current.fuel, 15);
    ctx.fillStyle = '#fff';
    ctx.font = '8px "Press Start 2P"';
    ctx.fillText('F', 90, C.CANVAS_HEIGHT - 13);

    // Lives
    ctx.fillText('L:', 220, C.CANVAS_HEIGHT - 15);
    for(let i=0; i<gameState.current.lives; i++) {
        drawPlayer(ctx, 245 + (i * 18), C.CANVAS_HEIGHT - 25, true);
    }

    // Sector
    ctx.fillText(`S:${gameState.current.level}`, 330, C.CANVAS_HEIGHT - 15);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let frameId: number;
    const loop = () => { update(); draw(ctx); frameId = requestAnimationFrame(loop); };
    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, [update, draw]);

  return (
    <div className="flex flex-col items-center h-full w-full">
      {/* Top Bar */}
      <div className="w-full max-w-[500px] flex justify-between items-center px-4 py-2 bg-black/90 z-[60] border-b border-zinc-800">
        <button 
          onClick={() => setShowIntel(!showIntel)} 
          className="text-[8px] font-retro bg-blue-900/40 px-3 py-2 rounded text-blue-400 border border-blue-800 hover:bg-blue-800 transition-colors uppercase"
        >
          {t.INTEL}
        </button>
        <div className="flex flex-col items-center">
            <span className="text-[10px] font-retro text-yellow-500 tracking-tighter">{gameState.current.distance}m</span>
        </div>
        <button 
          onClick={() => { if(confirm(language === 'TR' ? 'Mevcut uçuş sıfırlansın mı?' : 'Reset current run?')) resetGameManually(); }} 
          className="text-[8px] font-retro bg-zinc-800 px-3 py-2 rounded text-zinc-300 hover:text-white transition-colors uppercase"
        >
          {t.RESET}
        </button>
      </div>

      <div className="flex items-start justify-center w-full max-w-[600px] gap-2 mt-2">
        {/* Radar Panel */}
        <div className="hidden md:flex flex-col items-center gap-2">
            <span className="text-[6px] font-retro text-green-500 uppercase">{t.RADAR}</span>
            <div className="border-2 border-green-900/50 rounded overflow-hidden shadow-[0_0_15px_rgba(34,197,94,0.2)]">
                <canvas ref={radarCanvasRef} width={60} height={300} className="bg-black" />
            </div>
        </div>

        {/* Main Canvas */}
        <div className="relative border-4 border-zinc-800 overflow-hidden bg-black flex-shrink-0 shadow-2xl rounded-sm">
            <canvas ref={canvasRef} width={C.CANVAS_WIDTH} height={C.CANVAS_HEIGHT} className="bg-black" />
            <div className="crt-overlay" />
            
            {/* Intel Legend Modal */}
            {showIntel && (
                <div className="absolute inset-0 z-[70] bg-black/90 flex flex-col items-center justify-center p-6 text-left border-2 border-blue-900 m-4 rounded">
                    <h3 className="text-blue-400 font-retro text-sm mb-6 uppercase border-b border-blue-800 pb-2 w-full text-center">{t.INTEL}</h3>
                    <div className="space-y-4 w-full">
                        <div className="flex items-center gap-4">
                            <div className="w-8 h-4 bg-zinc-700 border border-zinc-500"></div>
                            <span className="text-[10px] font-retro text-zinc-300">{t.INTEL_SHIP}</span>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="w-8 h-4 bg-red-600 border border-red-400 relative">
                                <div className="absolute inset-x-0 top-0 h-1 bg-white animate-pulse"></div>
                            </div>
                            <span className="text-[10px] font-retro text-zinc-300">{t.INTEL_HELI}</span>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="w-8 h-4 bg-yellow-400 flex items-center justify-center text-[6px] text-black font-bold">FUEL</div>
                            <span className="text-[10px] font-retro text-zinc-300">{t.INTEL_FUEL}</span>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="w-10 h-2 bg-orange-800 border-x-4 border-black"></div>
                            <span className="text-[10px] font-retro text-zinc-300">{t.INTEL_BRIDGE}</span>
                        </div>
                    </div>
                    <button 
                        onClick={() => setShowIntel(false)}
                        className="mt-8 bg-blue-600 text-white font-retro text-[10px] px-6 py-3 rounded hover:bg-blue-500 transition-all uppercase"
                    >
                        CLOSE
                    </button>
                </div>
            )}
        </div>

        {/* Mobile Radar (Floating) */}
        <div className="md:hidden absolute left-4 top-24 pointer-events-none opacity-50 border border-green-900 rounded bg-black/50 overflow-hidden">
             <canvas ref={radarCanvasRef} width={40} height={120} />
        </div>
      </div>

      {needsPermission && (
        <div className="absolute inset-0 z-[110] bg-black/90 flex flex-col items-center justify-center p-8 text-center">
          <p className="text-white font-retro text-[10px] mb-6 leading-relaxed uppercase">{t.MOTION_REQ}</p>
          <button onClick={requestGyroPermission} className="bg-white text-black px-8 py-4 font-retro text-[10px] uppercase rounded shadow-lg active:scale-95 transition-all">{t.SENSORS}</button>
        </div>
      )}

      {!isPaused && (
        <div className="mt-auto w-full max-w-[400px] flex items-center justify-center p-10 bg-transparent md:hidden">
          <div onPointerDown={() => setInput('TOUCH_FIRE', true)} onPointerUp={() => setInput('TOUCH_FIRE', false)} className="touch-button select-none bg-red-600 active:bg-red-500 border-4 border-white/20 w-32 h-32 rounded-full flex items-center justify-center font-retro text-[14px] text-white shadow-[0_0_40px_rgba(220,38,38,0.4)] active:scale-90 transition-transform">{t.FIRE}</div>
        </div>
      )}
    </div>
  );
};

export default GameEngine;
