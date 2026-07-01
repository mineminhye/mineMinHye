/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, 
  Minus, 
  X, 
  Divide, 
  RotateCcw, 
  ArrowRight, 
  CheckCircle2, 
  Info,
  Home,
  ChevronLeft
} from 'lucide-react';
import confetti from 'canvas-confetti';

// --- Constants & Types ---

type Operation = 'add' | 'sub' | 'mul';
type GameLevel = 1 | 2;
type Screen = 'menu' | 'levelSelect' | 'playing';

interface Grade {
  name: string;
  emoji: string;
  threshold: number;
}

const GRADES: Grade[] = [
  { name: '씨앗', emoji: '🌱', threshold: 0 },
  { name: '새싹', emoji: '🌿', threshold: 5 },
  { name: '봉오리', emoji: '🎋', threshold: 10 },
  { name: '꽃', emoji: '🌸', threshold: 15 },
  { name: '열매', emoji: '🍎', threshold: 20 },
  { name: '나무', emoji: '🌳', threshold: 25 },
  { name: '숲', emoji: '🌲', threshold: 30 },
];

interface Problem {
  a: number;
  b: number;
  op: Operation;
  target: number;
  start: number;
  displayA: number | string;
  displayB: number | string;
  displayTarget: number | string;
}

// --- Components ---

const Rabbit = ({ color, direction }: { color: string; direction: 'left' | 'right' }) => (
  <motion.g
    initial={false}
    animate={{ scaleX: direction === 'right' ? 1 : -1 }}
    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
  >
    {/* Shadow on ground */}
    <ellipse cx="0" cy="2" rx="22" ry="6" fill="rgba(0,0,0,0.05)" />

    {/* Tail */}
    <circle cx="-20" cy="-12" r="6" fill="white" stroke={color} strokeWidth="2.5" />

    {/* Body & Head merged */}
    <path
      d="M -15 -4 
         C -28 -4, -30 -28, -5 -30 
         C 5 -32, 18 -32, 25 -22 
         C 32 -12, 30 -4, 15 -4 
         L -15 -4"
      fill="white"
      stroke={color}
      strokeWidth="2.5"
      strokeLinejoin="round"
    />

    {/* Ears */}
    <g>
      {/* Back Ear */}
      <motion.g
        animate={{ rotate: [0, -5, 0], y: [0, 1, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        style={{ originX: '5px', originY: '-28px' }}
      >
        <path 
          d="M 2 -28 C -2 -50, 12 -50, 10 -28" 
          fill="white" 
          stroke={color} 
          strokeWidth="2.5" 
          strokeLinejoin="round"
        />
        <path 
          d="M 4 -30 C 2 -42, 10 -42, 8 -30" 
          fill="#ffe3e3" 
        />
      </motion.g>
      {/* Front Ear */}
      <motion.g
        animate={{ rotate: [0, 5, 0], y: [0, -1, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
        style={{ originX: '12px', originY: '-28px' }}
      >
        <path 
          d="M 8 -28 C 6 -55, 22 -55, 18 -28" 
          fill="white" 
          stroke={color} 
          strokeWidth="2.5" 
          strokeLinejoin="round"
        />
        <path 
          d="M 11 -30 C 9 -45, 18 -45, 15 -30" 
          fill="#ffe3e3" 
        />
      </motion.g>
    </g>

    {/* Eye */}
    <circle cx="18" cy="-18" r="3" fill="#5c2d1b" />

    {/* Nose */}
    <path 
      d="M 27 -14 Q 28 -13 27 -12" 
      fill="none" 
      stroke="#ff8787" 
      strokeWidth="1.5" 
      strokeLinecap="round" 
    />

    {/* Paws */}
    <ellipse cx="5" cy="-4" rx="5" ry="3" fill="white" stroke={color} strokeWidth="2.5" />
    <ellipse cx="16" cy="-4" rx="5" ry="3" fill="white" stroke={color} strokeWidth="2.5" />
  </motion.g>
);

const Carrot = () => (
  <g transform="translate(0, -10)">
    <path d="M-5,0 Q0,20 5,0 Z" fill="#ff922b" />
    <path d="M-3,-2 Q0,-10 3,-2" fill="#51cf66" />
  </g>
);

export default function App() {
  // --- State ---
  const [screen, setScreen] = useState<Screen>('menu');
  const [scores, setScores] = useState<Record<Operation, number>>(() => {
    const saved = localStorage.getItem('jumping-rabbit-scores');
    return saved ? JSON.parse(saved) : { add: 0, sub: 0, mul: 0 };
  });

  useEffect(() => {
    localStorage.setItem('jumping-rabbit-scores', JSON.stringify(scores));
  }, [scores]);
  const [opMode, setOpMode] = useState<Operation>('add');
  const [gameLevel, setGameLevel] = useState<GameLevel>(1);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [isJumping, setIsJumping] = useState(false);
  const [currentPos, setCurrentPos] = useState(0);
  const [arcs, setArcs] = useState<{ from: number; to: number }[]>([]);
  const [stride, setStride] = useState(1);
  const [count, setCount] = useState(1);
  const [rabbitColor, setRabbitColor] = useState<'red' | 'blue'>('red');
  const [userAnswer, setUserAnswer] = useState('');
  const [showAnswerModal, setShowAnswerModal] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showLevelUp, setShowLevelUp] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [isResetting, setIsResetting] = useState(false);

  // --- Derived State ---
  const currentGrade = useMemo(() => {
    const currentScore = scores[opMode];
    return [...GRADES].reverse().find(g => currentScore >= g.threshold) || GRADES[0];
  }, [scores, opMode]);

  const nextGrade = useMemo(() => {
    const idx = GRADES.findIndex(g => g.name === currentGrade.name);
    return GRADES[idx + 1] || null;
  }, [currentGrade]);

  // --- Logic ---

  const generateProblem = (mode: Operation, level: GameLevel) => {
    let a = 0, b = 0, target = 0, start = 0;
    let displayA: number | string = 0, displayB: number | string = 0, displayTarget: number | string = 0;

    if (level === 1) {
      // Level 1: Calculation (a op b = ?)
      // Carrot is NOT shown initially or shown at ? (we'll hide it in UI for Level 1 until jump)
      if (mode === 'add' || mode === 'sub') {
        do {
          a = Math.floor(Math.random() * 11) - 5; 
          b = Math.floor(Math.random() * 11) - 5;
          target = mode === 'add' ? a + b : a - b;
        } while (a === 0 || b === 0 || target === 0);
        start = 0;
        displayA = a;
        displayB = b;
        displayTarget = '?';
      } else if (mode === 'mul') {
        const rand = Math.random();
        if (rand < 0.25) { // (+, +)
          a = Math.floor(Math.random() * 5) + 1;
          b = Math.floor(Math.random() * 5) + 1;
        } else if (rand < 0.5) { // (+, -)
          a = Math.floor(Math.random() * 5) + 1;
          b = -(Math.floor(Math.random() * 5) + 1);
        } else if (rand < 0.75) { // (-, +)
          a = -(Math.floor(Math.random() * 5) + 1);
          b = Math.floor(Math.random() * 5) + 1;
        } else { // (-, -)
          a = -(Math.floor(Math.random() * 5) + 1);
          b = -(Math.floor(Math.random() * 5) + 1);
        }
        // Ensure b is not 0 (already handled by +1 logic above, but good to keep in mind)
        target = a * b;
        start = 0;
        displayA = a;
        displayB = b;
        displayTarget = '?';
      }
    } else {
      // Level 2: Inverse (a op ? = target)
      // Carrot IS shown at target. User finds 'b' (stride or count)
      if (mode === 'add' || mode === 'sub') {
        do {
          start = Math.floor(Math.random() * 11) - 5;
          target = Math.floor(Math.random() * 21) - 10;
          a = start;
          b = mode === 'add' ? target - start : start - target;
        } while (a === 0 || b === 0 || target === 0 || Math.abs(b) > 10 || Math.abs(target) > 10);
        displayA = a;
        displayB = '?';
        displayTarget = target;
      } else if (mode === 'mul') {
        start = 0;
        const rand = Math.random();
        if (rand < 0.25) { // (+, +)
          a = Math.floor(Math.random() * 5) + 1;
          b = Math.floor(Math.random() * 5) + 1;
        } else if (rand < 0.5) { // (+, -)
          a = Math.floor(Math.random() * 5) + 1;
          b = -(Math.floor(Math.random() * 5) + 1);
        } else if (rand < 0.75) { // (-, +)
          a = -(Math.floor(Math.random() * 5) + 1);
          b = Math.floor(Math.random() * 5) + 1;
        } else { // (-, -)
          a = -(Math.floor(Math.random() * 5) + 1);
          b = -(Math.floor(Math.random() * 5) + 1);
        }
        target = a * b;
        displayA = a;
        displayB = '?';
        displayTarget = target;
      }
    }

    if (target < -10 || target > 10) return generateProblem(mode, level);

    const initialPos = (mode === 'add' || mode === 'sub') ? a : 0;
    setProblem({ a, b, op: mode, target, start, displayA, displayB, displayTarget });
    setCurrentPos(initialPos); 
    setRabbitColor(initialPos < 0 ? 'blue' : 'red');
    setArcs([]);
    setStride(1);
    setCount(1);
    setUserAnswer('');
    setShowAnswerModal(false);
    setIsJumping(false);
    setShowSuccess(false);
    setMessage(null);
  };

  const checkAnswer = () => {
    if (!problem) return;
    const numericAnswer = parseInt(userAnswer);
    const expectedAnswer = gameLevel === 1 ? problem.target : problem.b;

    if (numericAnswer === expectedAnswer && currentPos === problem.target) {
      const currentScore = scores[opMode];
      const newScore = currentScore + 1;
      setScores(prev => ({ ...prev, [opMode]: newScore }));
      setShowSuccess(true);
      setShowAnswerModal(false);
      const nextG = GRADES.find(g => newScore === g.threshold);
      if (nextG && newScore > 0) {
        setShowLevelUp(true);
        confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
      }
    } else if (currentPos !== problem.target) {
      setMessage("토끼가 아직 정답 위치에 도착하지 않았어요!");
      setShowAnswerModal(false);
    } else {
      setMessage("정답이 아니에요. 다시 한번 계산해보세요!");
      setShowAnswerModal(false);
    }
  };

  const handleJump = async () => {
    if (!problem || isJumping) return;
    setIsJumping(true);
    setArcs([]);
    setMessage(null);
    
    let jumps: { from: number; to: number }[] = [];
    let pos = currentPos;
    const signedStride = rabbitColor === 'red' ? stride : -stride;

    if (opMode === 'add' || opMode === 'sub') {
      const next = opMode === 'add' ? pos + signedStride : pos - signedStride;
      jumps.push({ from: pos, to: next });
      pos = next;
    } else if (opMode === 'mul') {
      const actualStride = count >= 0 ? signedStride : -signedStride;
      const iterations = Math.abs(count);
      for (let i = 0; i < iterations; i++) {
        const next = pos + actualStride;
        jumps.push({ from: pos, to: next });
        pos = next;
      }
    }

    for (const jump of jumps) {
      setArcs(prev => [...prev, jump]);
      setCurrentPos(jump.to);
      await new Promise(r => setTimeout(r, 600));
    }

    setIsJumping(false);
    // Automatically show answer modal after jump completes
    setShowAnswerModal(true);
  };

  const nextProblem = () => {
    setUserAnswer('');
    generateProblem(opMode, gameLevel);
  };

  const getX = (val: number) => 450 + val * 40;

  // --- Render Screens ---

  const renderMenu = () => (
    <div className="flex flex-col items-center justify-center min-h-screen p-8 bg-[#fdfbf7]">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-12">
        <h1 className="text-5xl font-black text-slate-900 mb-4">점핑 래빗 수학 모험</h1>
        <p className="text-xl text-slate-500">배우고 싶은 연산을 선택하세요!</p>
      </motion.div>
      
      <div className="grid grid-cols-2 md:grid-cols-3 gap-6 w-full max-w-4xl">
        {[
          { id: 'add', label: '덧셈', icon: Plus, color: 'bg-red-500 shadow-red-200' },
          { id: 'sub', label: '뺄셈', icon: Minus, color: 'bg-blue-500 shadow-blue-200' },
          { id: 'mul', label: '곱셈', icon: X, color: 'bg-green-500 shadow-green-200' },
        ].map((mode) => {
          const modeScore = scores[mode.id as Operation];
          const modeGrade = [...GRADES].reverse().find(g => modeScore >= g.threshold) || GRADES[0];
          
          return (
            <motion.button
              key={mode.id}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => { setOpMode(mode.id as Operation); setScreen('levelSelect'); }}
              className={`${mode.color} text-white p-8 rounded-[2.5rem] flex flex-col items-center gap-4 shadow-xl transition-all relative overflow-hidden`}
            >
              <div className="absolute top-4 right-4 bg-white/20 px-3 py-1 rounded-full text-[10px] font-black flex items-center gap-1">
                {modeGrade.emoji} {modeGrade.name}
              </div>
              <div className="bg-white/20 p-4 rounded-2xl mt-4">
                <mode.icon size={48} strokeWidth={3} />
              </div>
              <span className="text-2xl font-black">{mode.label}</span>
            </motion.button>
          );
        })}
      </div>

      <div className="mt-16 flex flex-col items-center gap-4">
        <p className="text-slate-400 font-bold text-sm uppercase tracking-widest">전체 진행 상황</p>
        <div className="flex items-center gap-6 bg-white px-8 py-4 rounded-full shadow-sm border border-orange-100">
          {(Object.entries(scores) as [Operation, number][]).map(([op, s]) => (
            <div key={op} className="flex items-center gap-2 border-r last:border-0 border-slate-100 pr-6 last:pr-0">
              <span className="text-xl">{([...GRADES].reverse().find(g => s >= g.threshold) || GRADES[0]).emoji}</span>
              <span className="text-xs font-bold text-slate-500">{op === 'add' ? '덧셈' : op === 'sub' ? '뺄셈' : '곱셈'}: {s}점</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderLevelSelect = () => (
    <div className="flex flex-col items-center justify-center min-h-screen p-8 bg-[#fdfbf7]">
      <button 
        onClick={() => setScreen('menu')}
        className="absolute top-8 left-8 flex items-center gap-2 text-slate-400 font-bold hover:text-slate-600 transition-all"
      >
        <ChevronLeft size={24} />
        메인 메뉴로
      </button>

      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center mb-12">
        <div className="inline-block p-4 bg-white rounded-3xl shadow-sm border border-orange-100 mb-6">
          {opMode === 'add' ? <Plus size={48} className="text-red-500" /> : 
           opMode === 'sub' ? <Minus size={48} className="text-blue-500" /> : 
           opMode === 'mul' ? <X size={48} className="text-green-500" /> : 
           <Divide size={48} className="text-purple-500" />}
        </div>
        <h2 className="text-4xl font-black text-slate-900 mb-2">
          {opMode === 'add' ? '덧셈' : opMode === 'sub' ? '뺄셈' : opMode === 'mul' ? '곱셈' : '나눗셈'} 모험
        </h2>
        <p className="text-lg text-slate-500">도전할 단계를 선택하세요!</p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-3xl">
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => { setGameLevel(1); setScreen('playing'); generateProblem(opMode, 1); }}
          className="bg-white border-4 border-orange-100 p-10 rounded-[3rem] text-left hover:border-orange-400 transition-all shadow-lg group"
        >
          <div className="text-orange-500 font-black text-xl mb-2">Level 1</div>
          <h3 className="text-3xl font-black text-slate-800 mb-4">계산 정복</h3>
          <p className="text-slate-500 leading-relaxed">
            주어진 식을 보고 결과 지점이 어디인지 맞춰보세요. 기초를 탄탄히 다지는 단계입니다!
          </p>
        </motion.button>

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => { setGameLevel(2); setScreen('playing'); generateProblem(opMode, 2); }}
          className="bg-white border-4 border-orange-100 p-10 rounded-[3rem] text-left hover:border-orange-400 transition-all shadow-lg group"
        >
          <div className="text-amber-500 font-black text-xl mb-2">Level 2</div>
          <h3 className="text-3xl font-black text-slate-800 mb-4">당근 미션</h3>
          <p className="text-slate-500 leading-relaxed">
            결과 지점(당근)이 주어집니다. 얼마만큼 뛰어야 당근을 먹을 수 있을지 찾아보세요!
          </p>
        </motion.button>
      </div>
    </div>
  );

  const renderPlaying = () => (
    <div className="flex flex-col min-h-screen bg-[#fdfbf7] p-3 md:p-6 overflow-y-auto">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 md:gap-4">
          <button onClick={() => setScreen('levelSelect')} className="p-2 md:p-3 bg-white rounded-xl md:rounded-2xl shadow-sm border border-slate-100 hover:bg-slate-50 transition-all">
            <ChevronLeft size={20} className="md:w-6 md:h-6" />
          </button>
          <div className="bg-white px-3 md:px-6 py-1.5 md:py-2 rounded-xl md:rounded-2xl shadow-sm border border-orange-100 flex items-center gap-2 md:gap-3">
            <span className="text-xl md:text-2xl">{currentGrade.emoji}</span>
            <span className="font-bold text-sm md:text-base text-slate-700 whitespace-nowrap">{currentGrade.name}</span>
            <div className="hidden sm:block w-24 h-2 bg-slate-100 rounded-full overflow-hidden ml-2">
              <motion.div 
                className="h-full bg-orange-400"
                animate={{ width: `${Math.min(100, (scores[opMode] / (nextGrade?.threshold || scores[opMode] || 1)) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 md:gap-6">
          <div className="text-right">
            <p className="text-[10px] text-slate-400 font-bold uppercase">Score</p>
            <p className="text-xl md:text-2xl font-black text-slate-800 leading-none">{scores[opMode]}</p>
          </div>
          <button onClick={() => setScreen('menu')} className="p-2 md:p-3 bg-white rounded-xl md:rounded-2xl shadow-sm border border-slate-100 hover:bg-slate-50 transition-all">
            <Home size={20} className="md:w-6 md:h-6" />
          </button>
        </div>
      </header>

      {/* Main Game Area - Top-Down Layout for Vertical Efficiency */}
      <div className="flex-1 flex flex-col gap-3 min-h-0 overflow-hidden">
        
        {/* Number Line Area (Main Focus) */}
        <div className="flex-1 bg-white rounded-[1.5rem] shadow-xl border border-orange-50 relative flex items-center justify-center overflow-hidden min-h-[250px]">
          <svg viewBox="0 0 900 250" className="w-full h-full">
            <line x1="50" y1="150" x2="850" y2="150" stroke="#e2e8f0" strokeWidth="4" strokeLinecap="round" />
            {/* Origin Line (Shows distance from 0) */}
            <line 
              x1={getX(0)} 
              y1="165" 
              x2={getX(currentPos)} 
              y2="165" 
              stroke={currentPos >= 0 ? "#ff6b6b" : "#4dabf7"} 
              strokeWidth="6" 
              strokeLinecap="round" 
              opacity="0.3" 
            />

            {/* Stride Range Arc for Mul/Div */}
            {(opMode === 'mul') && stride > 0 && (
              <path
                d={`M ${getX(-stride)} 150 A ${stride * 40} ${stride * 40} 0 0 1 ${getX(stride)} 150`}
                fill="none"
                stroke={rabbitColor === 'red' ? '#ff6b6b' : '#4dabf7'}
                strokeWidth="2"
                strokeDasharray="4 4"
                opacity="0.2"
              />
            )}

            {Array.from({ length: 21 }).map((_, i) => {
              const val = i - 10;
              const x = getX(val);
              const isOrigin = val === 0;
              return (
                <g key={val}>
                  <line x1={x} y1="140" x2={x} y2="160" stroke={isOrigin ? '#ff6b6b' : '#cbd5e1'} strokeWidth={isOrigin ? "4" : "2"} />
                  <text x={x} y="190" textAnchor="middle" className={`text-xs font-bold ${isOrigin ? 'fill-red-500' : 'fill-slate-400'}`}>
                    {val > 0 ? `+${val}` : val}
                  </text>
                </g>
              );
            })}
            {arcs.map((arc, i) => {
              const x1 = getX(arc.from);
              const x2 = getX(arc.to);
              const midX = (x1 + x2) / 2;
              const height = Math.abs(arc.to - arc.from) * 12 + 30;
              return (
                <motion.path
                  key={i}
                  d={`M ${x1} 150 Q ${midX} ${150 - height} ${x2} 150`}
                  fill="none"
                  stroke="#b2f2bb"
                  strokeWidth="4"
                  strokeDasharray="8 6"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.5 }}
                />
              );
            })}
            {problem && (showSuccess || gameLevel === 2) && (
              <g transform={`translate(${getX(problem.target)}, 150)`}>
                <Carrot />
              </g>
            )}
            <motion.g
              animate={{ x: getX(currentPos), y: isJumping ? 130 : 150 }}
              transition={{ 
                x: isResetting ? { duration: 0 } : { type: 'spring', stiffness: 100, damping: 15 }, 
                y: isJumping ? { duration: 0.3, repeat: Infinity, repeatType: 'reverse' } : { duration: 0.3 } 
              }}
            >
              <Rabbit color={rabbitColor === 'red' ? '#ff6b6b' : '#4dabf7'} direction={rabbitColor === 'red' ? 'right' : 'left'} />
            </motion.g>
          </svg>
          
          <AnimatePresence>
            {message && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }} 
                animate={{ opacity: 1, y: 0 }} 
                exit={{ opacity: 0 }} 
                className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-800/90 backdrop-blur-sm text-white px-6 py-2 rounded-full font-bold shadow-lg text-sm z-10"
              >
                {message}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Responsive Control Bar */}
        <div className="bg-white p-4 rounded-[2rem] shadow-lg border border-orange-50 flex flex-col lg:flex-row items-stretch lg:items-center gap-4 lg:gap-8">
          
          {/* 1. Problem & Rabbit Group */}
          <div className="flex items-center justify-between lg:justify-start gap-4 lg:border-r lg:border-slate-100 lg:pr-8">
            {/* Problem Display */}
            <div className="flex flex-col items-center justify-center min-w-[140px]">
              <h2 className="text-slate-400 font-bold text-[8px] uppercase tracking-widest mb-1">
                {gameLevel === 1 ? 'Level 1' : 'Level 2'}
              </h2>
              <div className="flex items-center gap-1.5 text-lg font-black text-slate-800">
                {problem && (
                  <>
                    <div className={`px-1.5 py-0.5 rounded-md ${problem.displayA === '?' ? 'bg-amber-100 border border-amber-300' : ''}`}>
                      <span className={typeof problem.displayA === 'number' ? (problem.a >= 0 ? 'text-red-500' : 'text-blue-500') : 'text-amber-600'}>
                        {problem.displayA === '?' ? '?' : (problem.a >= 0 ? `+${problem.a}` : problem.a)}
                      </span>
                    </div>
                    <span className="text-slate-300 text-sm">
                      {opMode === 'add' ? '+' : opMode === 'sub' ? '-' : '×'}
                    </span>
                    <div className={`px-1.5 py-0.5 rounded-md ${problem.displayB === '?' ? 'bg-amber-100 border border-amber-300' : ''}`}>
                      <span className={typeof problem.displayB === 'number' ? (problem.b >= 0 ? 'text-red-500' : 'text-blue-500') : 'text-amber-600'}>
                        {problem.displayB === '?' ? '?' : (problem.b >= 0 ? `+${problem.b}` : problem.b)}
                      </span>
                    </div>
                    <span className="text-slate-300 text-sm">=</span>
                    <div className={`px-1.5 py-0.5 rounded-md ${problem.displayTarget === '?' && !showSuccess ? 'bg-slate-100 border border-dashed border-slate-300' : 'bg-orange-50 border border-orange-200'}`}>
                      {showSuccess || problem.displayTarget !== '?' ? (
                        <span className={problem.target >= 0 ? 'text-red-500' : 'text-blue-500'}>
                          {problem.target >= 0 ? `+${problem.target}` : problem.target}
                        </span>
                      ) : (
                        <span className="text-slate-300">?</span>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Rabbit Selector */}
            <div className="flex flex-col items-center justify-center gap-1 pl-4 border-l border-slate-100">
              <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest">토끼</label>
              <div className="flex gap-2">
                <button 
                  onClick={() => setRabbitColor('red')}
                  className={`w-10 h-10 rounded-full border-2 transition-all flex items-center justify-center ${rabbitColor === 'red' ? 'border-red-500 bg-red-50' : 'border-slate-100 bg-white'}`}
                >
                  <div className="w-5 h-5 rounded-full bg-red-500 shadow-sm" />
                </button>
                <button 
                  onClick={() => setRabbitColor('blue')}
                  className={`w-10 h-10 rounded-full border-2 transition-all flex items-center justify-center ${rabbitColor === 'blue' ? 'border-blue-500 bg-blue-50' : 'border-slate-100 bg-white'}`}
                >
                  <div className="w-5 h-5 rounded-full bg-blue-500 shadow-sm" />
                </button>
              </div>
            </div>
          </div>

          {/* 2. Sliders Group */}
          <div className="flex flex-col sm:flex-row flex-1 gap-6 lg:gap-8">
            {/* Stride Slider */}
            <div className="flex-1 flex flex-col gap-1">
              <div className="flex justify-between items-center">
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">보폭 (Stride)</label>
                <span className={`text-xl font-black ${rabbitColor === 'red' ? 'text-red-500' : 'text-blue-500'}`}>
                  {stride}
                </span>
              </div>
              <input 
                type="range" min="0" max="10" step="1"
                value={stride}
                onChange={(e) => setStride(parseInt(e.target.value))}
                disabled={isJumping || showSuccess}
                className="w-full h-3 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-orange-500"
              />
            </div>

            {/* Count Slider */}
            <div className={`flex-1 flex flex-col gap-1 transition-opacity ${opMode === 'mul' ? 'opacity-100' : 'opacity-20 pointer-events-none'}`}>
              <div className="flex justify-between items-center">
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">횟수 (Count)</label>
                <span className="text-xl font-black text-slate-800">{count > 0 ? `+${count}` : count}회</span>
              </div>
              <input 
                type="range" min="-5" max="5" step="1"
                value={count}
                onChange={(e) => setCount(parseInt(e.target.value))}
                disabled={isJumping || showSuccess}
                className="w-full h-3 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-orange-500"
              />
            </div>
          </div>

          {/* 3. Action Buttons */}
          <div className="flex items-center gap-3 lg:min-w-[240px]">
            {!showSuccess && (
              <button
                onClick={handleJump}
                disabled={isJumping}
                className="flex-1 py-4 bg-orange-500 text-white rounded-2xl font-black text-lg shadow-md hover:bg-orange-600 active:scale-95 transition-all disabled:opacity-50"
              >
                점프!
              </button>
            )}
            
            {showSuccess ? (
              <button onClick={nextProblem} className="flex-1 py-4 bg-green-500 text-white rounded-2xl font-black text-lg shadow-md hover:bg-green-600 active:scale-95 transition-all">
                다음 문제
              </button>
            ) : (
              <button
                onClick={() => { 
                  if (!problem) return;
                  setIsResetting(true);
                  const initialPos = (problem.op === 'add' || problem.op === 'sub') ? problem.a : 0;
                  setCurrentPos(initialPos); 
                  setRabbitColor(initialPos < 0 ? 'blue' : 'red');
                  setArcs([]); 
                  setIsJumping(false); 
                  setShowSuccess(false); 
                  setMessage(null);
                  setTimeout(() => setIsResetting(false), 50);
                }}
                className="flex-1 flex items-center justify-center gap-1.5 py-4 bg-white text-slate-500 rounded-2xl border-2 border-slate-100 font-bold hover:bg-slate-50 transition-all text-xs"
              >
                <RotateCcw size={16} />
                <span>출발점으로</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  // --- Modals ---
  const renderModals = () => (
    <>
      <AnimatePresence>
        {showAnswerModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-20 bg-slate-900/40 backdrop-blur-[2px]">
            <motion.div initial={{ scale: 0.8, y: -20 }} animate={{ scale: 1, y: 0 }} className="bg-white rounded-[2rem] p-8 max-w-xs w-full text-center shadow-2xl border-4 border-blue-100">
              <h3 className="text-xl font-black text-slate-800 mb-4">정답을 입력하세요</h3>
              <div className="flex flex-col gap-6">
                <div className="relative group">
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => {
                        const val = parseInt(userAnswer || '0');
                        setUserAnswer((val - 1).toString());
                      }}
                      className="w-14 h-14 flex items-center justify-center bg-slate-100 text-slate-600 rounded-2xl hover:bg-slate-200 active:scale-90 transition-all border-2 border-slate-200 shadow-sm"
                    >
                      <Minus size={24} strokeWidth={3} />
                    </button>
                    
                    <div className="flex-1 relative">
                      <input
                        autoFocus
                        type="text"
                        inputMode="numeric"
                        value={userAnswer}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '' || val === '-' || /^-?\d*$/.test(val)) {
                            setUserAnswer(val);
                          }
                        }}
                        onKeyDown={(e) => e.key === 'Enter' && checkAnswer()}
                        className="w-full py-5 text-center text-4xl font-black bg-slate-50 rounded-2xl border-4 border-slate-100 focus:border-blue-500 focus:bg-white outline-none transition-all shadow-inner"
                        placeholder="?"
                      />
                    </div>

                    <button 
                      onClick={() => {
                        const val = parseInt(userAnswer || '0');
                        setUserAnswer((val + 1).toString());
                      }}
                      className="w-14 h-14 flex items-center justify-center bg-slate-100 text-slate-600 rounded-2xl hover:bg-slate-200 active:scale-90 transition-all border-2 border-slate-200 shadow-sm"
                    >
                      <Plus size={24} strokeWidth={3} />
                    </button>
                  </div>

                  {/* Quick Minus Toggle for Mobile Keyboards without minus sign */}
                  <div className="mt-4 flex justify-center">
                    <button
                      onClick={() => {
                        if (userAnswer.startsWith('-')) {
                          setUserAnswer(userAnswer.substring(1));
                        } else {
                          setUserAnswer('-' + userAnswer);
                        }
                      }}
                      className="px-6 py-2 bg-slate-800 text-white rounded-full text-sm font-bold shadow-md hover:bg-slate-700 active:scale-95 transition-all flex items-center gap-2"
                    >
                      <span className="text-lg">±</span> 부호 바꾸기
                    </button>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button 
                    onClick={() => setShowAnswerModal(false)}
                    className="flex-1 py-4 bg-slate-100 text-slate-500 rounded-2xl font-bold hover:bg-slate-200 transition-all border-2 border-transparent"
                  >
                    취소
                  </button>
                  <button 
                    onClick={checkAnswer}
                    className="flex-1 py-4 bg-blue-500 text-white rounded-2xl font-black text-lg hover:bg-blue-600 transition-all shadow-lg active:scale-95"
                  >
                    확인
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSuccess && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="bg-white rounded-[3rem] p-10 max-w-md w-full text-center shadow-2xl">
              <div className="w-20 h-20 bg-green-100 text-green-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 size={40} />
              </div>
              <h3 className="text-3xl font-black text-slate-800 mb-2">정답입니다!</h3>
              <div className="bg-slate-50 p-6 rounded-3xl mb-8 font-mono text-2xl font-bold text-slate-700">
                {problem && (
                  <>
                    ({problem.a >= 0 ? `+${problem.a}` : problem.a}) 
                    {opMode === 'add' ? ' + ' : opMode === 'sub' ? ' - ' : ' × '}
                    ({problem.b >= 0 ? `+${problem.b}` : problem.b}) 
                    = {problem.target >= 0 ? `+${problem.target}` : problem.target}
                  </>
                )}
              </div>
              <button onClick={nextProblem} className="w-full py-4 bg-orange-500 text-white rounded-2xl font-black text-xl hover:bg-orange-600 transition-all">
                계속하기
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showLevelUp && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-orange-500/90 backdrop-blur-md">
            <motion.div initial={{ scale: 0.5 }} animate={{ scale: 1 }} className="text-center text-white">
              <div className="text-9xl mb-8 drop-shadow-2xl">{currentGrade.emoji}</div>
              <h2 className="text-6xl font-black mb-4">등급 상승!</h2>
              <p className="text-2xl font-bold opacity-90 mb-12">축하합니다! 이제 {currentGrade.name} 등급입니다.</p>
              <button onClick={() => setShowLevelUp(false)} className="px-12 py-5 bg-white text-orange-600 rounded-full font-black text-2xl hover:scale-110 transition-all">
                최고예요!
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );

  return (
    <div className="select-none">
      {screen === 'menu' ? renderMenu() : screen === 'levelSelect' ? renderLevelSelect() : renderPlaying()}
      {renderModals()}
    </div>
  );
}
