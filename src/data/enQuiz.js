export const enQuiz = [
  {
    topic: 'Automaton memory',
    question: 'What does a finite automaton store while reading a string?',
    answers: [
      'The whole string in separate cells',
      'Only the current state — a short fact about the past',
      'A counter with an unlimited number of digits',
    ],
    explanation: 'A state compresses the entire history into one of a finite number of facts. For parity, for example, it is enough to know “even” or “odd”.',
  },
  {
    topic: 'Reading a diagram',
    question: 'Which string will the “Suffix 01” automaton accept if the input ends in q₂?',
    answers: ['1010', '1101', '0111'],
    explanation: 'q₂ is the accepting state for suffix 01. The string 1101 ends in 01; 1010 and 0111 do not.',
  },
  {
    topic: 'Parity',
    question: 'The parity automaton has read 10110. What will its answer be?',
    answers: ['Accept: an even number of ones', 'Reject: an odd number of ones', 'Stop at the first zero'],
    explanation: 'The string contains three ones. Each one changes the state, so after an odd number the automaton is in the non-accepting “odd” state.',
  },
  {
    topic: 'Comparing models',
    question: 'What can a Turing machine do that an ordinary finite automaton cannot?',
    answers: [
      'Read symbols one at a time',
      'Have a start state',
      'Rewrite cells and move its head in both directions',
    ],
    explanation: 'Both finite automata and Turing machines read symbols and change states. The Turing machine’s extra abilities are writing on the tape and moving the head left and right.',
  },
  {
    topic: 'Working with a tape',
    question: 'What will be on the tape after the “Unary +1” example with input 111?',
    answers: ['110', '1111', '111□1'],
    explanation: 'The machine appends one 1 to the first blank cell on the right. Three tally marks become four: 1111.',
  },
  {
    topic: 'Binary carry',
    question: 'What result will “Binary +1” produce for input 1011?',
    answers: ['1100', '1010', '1111'],
    explanation: 'The two rightmost ones become zeros, and the next 0 becomes a 1: 1011 → 1010 → 1000 → 1100. In decimal, this is 11 + 1 = 12.',
  },
];
