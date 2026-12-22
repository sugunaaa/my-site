// All the words in the game live here, so copy edits never touch scene code.

export const LIST_ITEMS = [
  { id: 'whoami', label: 'Who am I', ready: true },
  { id: 'experience', label: 'Experience', ready: true },
  { id: 'projects', label: 'Projects I have built' },
  { id: 'education', label: 'Education' },
  { id: 'contact', label: 'Contact' },
  { id: 'milk', label: 'Milk' },
  { id: 'eggs', label: 'Eggs' },
  { id: 'batman', label: 'Batman costume' },
  { id: 'ladybug', label: 'Ladybug' },
];

export const WHO_AM_I = {
  greeting: { name: 'Girl coder', text: 'Hey, how is it going? How can I help you?' },
  choice: 'Who are you?',
  intro: {
    name: 'Suguna',
    text:
      "Oh, I'm Suguna and I am a Software Developer. I love to build things, break them, to give myself an opportunity to stay curious and learn more. " +
      'I have explored full stack development with React, Go, Bash scripting, MariaDB, RESTful APIs, gRPC protocols, SQL and also love playing with ML algorithms development using PyTorch. ' +
      'I have also recently dived into the world of AI Agents and its applications. ' +
      'You can choose other items in the shopping list to find out more.',
  },
};

// One job per elevator floor, oldest at the bottom. **Double stars** make a keyword bold.
export const JOBS = [
  {
    floor: 1,
    short: 'Extreme Networks',
    role: 'Associate Software Developer',
    place: 'Extreme Networks',
    dates: 'July 2023 to August 2025',
    points: [
      '**Built the UI** for **Network Visualisation Orchestrator** from scratch, a friendlier way to see and configure a network. It is part of Extreme Platform ONE, which serves over **50,000 corporate customers**.',
      'Kept the database, **microservices** and **Kubernetes** clusters healthy, so **7 teams** building on Extreme Cloud Orchestrator could keep shipping.',
      'Wrote **reusable Go libraries** for the features our devices support, then built each workflow end to end with **gRPC, SQL and REST APIs**.',
      'Drove a fast-paced project to run a **proprietary OS** alongside the existing one, with **over a million dollars** of financial impact.',
    ],
  },
  {
    floor: 2,
    short: 'GlobalLogic',
    role: 'AI Product Builder Intern',
    place: 'GlobalLogic, a Hitachi company, Santa Clara',
    dates: 'June to July 2026',
    points: [
      'Built **ClearSpec**, an **AI agent** that reads product requirement documents, flags what is ambiguous and turns the gaps into a checklist of questions for stakeholders.',
      'Gave it a **rubric-driven LLM pipeline** and a verification step that **blocks made-up quotes**.',
      'Measured **precision, recall and F1** for each type of issue.',
      'Ran the model locally with **Ollama**, so **confidential specs** never leave the machine.',
    ],
  },
  {
    floor: 3,
    short: 'Sam King Lab',
    role: 'Graduate Student Researcher',
    place: 'Sam King Lab, University of California, Davis',
    dates: 'July to September 2026',
    points: [
      'Used **Dafny**, a **formal verification** language, to verify an **automated insulin delivery algorithm** that runs on a pump, working through **7 functions** by hand.',
      'Teamed with **4 researchers** on new delivery logic that better predicts the insulin a patient needs, with an **AI agent** making the final dosing decision.',
      'Worked on **Alpha Robotics**, an open-source insulin delivery algorithm, comparing **CNN, attention, LSTM, RL and RNN models** to find the best predictor.',
    ],
  },
];
