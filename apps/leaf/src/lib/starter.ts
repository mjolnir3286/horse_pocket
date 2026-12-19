/**
 * First-run starter bank and quiz so new users can immediately try Study, Exam, and Flashcards.
 * Editable and deletable like any other bank or quiz.
 */
import type { AppData } from './data.ts';

export const STARTER_BANK_ID = 'bank_starter_general';
export const STARTER_QUIZ_ID = 'quiz_starter_warmup';

export function createStarterData(now = new Date().toISOString()): AppData {
  const questions = [
    {
      id: 'q_starter_1',
      type: 'multiple-choice' as const,
      prompt: 'What is the capital of France?',
      choices: ['London', 'Paris', 'Rome', 'Madrid'],
      correctIndices: [1],
      explanation: 'Paris has been France’s capital since 987.',
      keepAnswerOrder: false,
      flagged: false,
    },
    {
      id: 'q_starter_2',
      type: 'multiple-choice' as const,
      prompt: 'Which pigment gives green plants their color and absorbs light for photosynthesis?',
      choices: ['Hemoglobin', 'Melanin', 'Chlorophyll', 'Keratin'],
      correctIndices: [2],
      explanation: 'Chlorophyll absorbs red and blue light and reflects green light.',
      keepAnswerOrder: false,
      flagged: false,
    },
    {
      id: 'q_starter_3',
      type: 'true-false' as const,
      prompt: 'Sound travels faster through water than through air.',
      choices: ['True', 'False'],
      correctIndices: [0],
      explanation: 'Water molecules are packed closer together than air molecules, so sound waves travel about four times faster in water.',
      keepAnswerOrder: false,
      flagged: false,
    },
    {
      id: 'q_starter_4',
      type: 'select-many' as const,
      prompt: 'Which of the following are prime numbers?',
      choices: ['2', '9', '11', '15', '17'],
      correctIndices: [0, 2, 4],
      explanation: '2, 11, and 17 are only divisible by 1 and themselves. 9 = 3 × 3 and 15 = 3 × 5.',
      keepAnswerOrder: false,
      flagged: false,
    },
    {
      id: 'q_starter_5',
      type: 'multiple-choice' as const,
      prompt: 'Which of these can water exist as on Earth?',
      choices: ['Solid ice', 'Liquid water', 'Water vapor', 'All of the above'],
      correctIndices: [3],
      explanation: 'Earth’s temperatures and pressures allow water to exist naturally as a solid, liquid, and gas.',
      keepAnswerOrder: false,
      flagged: false,
    },
    {
      id: 'q_starter_6',
      type: 'true-false' as const,
      prompt: 'The Pacific Ocean is the largest ocean on Earth.',
      choices: ['True', 'False'],
      correctIndices: [0],
      explanation: 'The Pacific Ocean covers about one-third of Earth’s surface—more area than all land combined.',
      keepAnswerOrder: false,
      flagged: false,
    },
  ];

  return {
    banks: [
      {
        id: STARTER_BANK_ID,
        name: 'General Knowledge Starter',
        questions,
        createdAt: now,
        updatedAt: now,
      },
    ],
    quizzes: [
      {
        id: STARTER_QUIZ_ID,
        name: 'Quick Warm-Up',
        bankIds: [STARTER_BANK_ID],
        selectionMode: 'random',
        questionCount: questions.length,
        questionIds: questions.map((q) => q.id),
        selectManyScoring: 'all-or-nothing',
        createdAt: now,
        updatedAt: now,
      },
    ],
    results: [],
    starterSeeded: true,
    questionStats: {},
  };
}
