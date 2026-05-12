import React from 'react';
import MemoryGame from './MemoryGame';
import TypingTest from './TypingTest';
import LogicPuzzle from './LogicPuzzle';
import KnowledgeQuiz from './KnowledgeQuiz';
import WordScrambleGame from './WordScramble';

interface GameProps {
  level: number;
  onComplete: (score: number, timeSpent: number) => void;
}

export const PuzzleGame: React.FC<GameProps> = (props) => (
  <LogicPuzzle {...props} />
);

export const QuizGame: React.FC<GameProps> = (props) => (
  <KnowledgeQuiz {...props} />
);

export const WordScramble: React.FC<GameProps> = (props) => (
  <WordScrambleGame {...props} />
);

export { MemoryGame, TypingTest };