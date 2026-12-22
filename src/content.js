export const STORE = 'Syntax & Sons'; // also in index.html

// All the words in the game live here, so copy edits never touch scene code.

export const LIST_ITEMS = [
  { id: 'whoami', label: 'Who am I', ready: true },
  { id: 'experience', label: 'Experience', ready: true },
  { id: 'projects', label: 'Projects I have built', ready: true },
  { id: 'education', label: 'Education', ready: true },
  { id: 'milk', label: 'Milk', ready: true },
  { id: 'eggs', label: 'Eggs' },
  { id: 'batman', label: 'Batman costume' },
  { id: 'ladybug', label: 'Ladybug' },
  { id: 'contact', label: 'Contact', ready: true },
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

// One project per freezer door. `exhibit` picks the object inside (see world/exhibits.js).
const GITHUB = 'https://github.com/';
export const PROJECTS = [
  {
    exhibit: 'hazards',
    color: '#ff9a4d',
    short: 'Disaster Radar',
    title: 'Geospatial Risk Analysis System',
    hook: 'Drop a pin. Find out what nature has planned.',
    tools: 'Python, GeoPandas, Random Forest, RAG, Ollama',
    points: [
      'Give it a latitude and longitude and it scores the risk of **flood, wildfire, earthquake and storms** there.',
      'It learns from **10 years of public government disaster data**, using a **random forest** model.',
      'Risk scores are no use if nobody understands them, so a **RAG assistant** explains each result in plain language.',
      'The language model runs **locally with Ollama**, so there are no cloud bills and nothing leaves your machine.',
    ],
    links: [['See the code', `${GITHUB}0sha-dow0/osm-RAS`]],
  },
  {
    exhibit: 'starlink',
    color: '#7da2ff',
    short: 'Starlink Detour',
    title: 'Starlink vs. Terrestrial ISP: Routing Asymmetry Study',
    hook: 'Messaging your neighbour, by way of another country.',
    tools: 'Python, RIPE Atlas, traceroute, DNS',
    points: [
      'I raced satellite internet against ordinary internet for **five days in six countries**, collecting **8,200+ measurements**.',
      'In Jamaica and Madagascar, Starlink sent **100% of domestic traffic abroad** before bringing it home. Ordinary providers sent close to none.',
      'That detour made local websites **up to 22 times slower** to reach.',
      'The surprise: space is not the problem. **Where the ground stations are built** is, and that is something a provider can fix.',
    ],
    links: [],
  },
  {
    exhibit: 'scanner',
    color: '#ff5d73',
    short: 'PipelineIQ',
    title: 'PipelineIQ: Security Scanner Analytics',
    hook: 'Who scans the scanners?',
    tools: 'FastAPI, React, DuckDB, Python, Semgrep',
    points: [
      'Security scanners cry wolf, and engineers lose hours checking. PipelineIQ measures **how often a scanner is right**.',
      'It compares scanner results across **15 open-source repositories** and **6 languages**, with a **Python to DuckDB pipeline** that checks its own data quality.',
      'A **React dashboard** tracks **false positive rate**, finding density and severity, and flags when a scanner gets worse.',
      '**ROI reporting** turns all of that into the question a team really asks: is this tool worth paying for?',
    ],
    links: [['See the code', `${GITHUB}sugunaaa/vulnerability-authentication`]],
  },
  {
    exhibit: 'harvest',
    color: '#f2c14a',
    short: 'Hack the Harvest',
    title: 'Hack the Harvest: Harvest Console',
    hook: 'Reading corn fields from space.',
    tools: 'Python, Random Forest, Sentinel-1 and Sentinel-2, TypeScript',
    points: [
      'Corn grown for animal feed and corn grown for grain look alike most of the season. Our team taught a model to **tell them apart from orbit**.',
      'It combines **satellite photos with radar**, which sees through clouds, and learned from about **10,600 field seasons**.',
      'On regions it had never seen, it reached **0.72 balanced accuracy**, where hand-written rules scored 0.50, no better than a coin toss.',
      'It knows when it is unsure. The trickiest **24% of fields go to a human analyst**, with the evidence laid out for review.',
    ],
    links: [['See the code', `${GITHUB}pavan-nuthi/hack-the-harvest`]],
  },
  {
    exhibit: 'flood',
    color: '#4fe3c1',
    short: 'Flooding the Switch',
    title: 'Attacking Open Source SDN',
    hook: 'How to overwhelm a network with introductions.',
    tools: 'Python, Mininet, Ryu, OpenFlow, Scapy, Bash',
    points: [
      'In a software-defined network, one controller is the brain. It politely writes down **every new device it meets**.',
      'So, in a sealed lab, our team introduced it to a **flood of devices that did not exist** and watched the brain fill up.',
      'We measured what honest users felt **before, during and after** the attack, using live traffic and a large image transfer.',
      'Automated **Bash and Python experiments** make the weakness repeatable, which is the first step to **defending against it**.',
    ],
    links: [['See the code', `${GITHUB}TheGhostCoder0/ECS235A_TermProject_SDN_Exploitation`]],
  },
  {
    exhibit: 'bugs',
    color: '#b18cff',
    short: 'Robot Homework',
    title: 'LLMs for CWE: Is AI Code Safe?',
    hook: 'We gave three AIs the same homework, then checked it for bugs.',
    tools: 'Python, Semgrep, SonarCloud, Horusec, Amazon CodeGuru',
    points: [
      '**GPT, Claude and Gemini** answered 150 coding tasks where it is easy to slip in a security hole.',
      'That produced **over 4,000 programs** in C, Java, JavaScript, Python and SQL.',
      'Then **four security scanners** marked the homework. Semgrep alone raised **977 warnings**.',
      'Repeat offenders were **forged web requests** and **poorly protected passwords**. Handy to know before you paste AI code into production.',
    ],
    links: [['See the code', `${GITHUB}Priyankaa2503/LLMs-for-CWE`]],
  },
  {
    exhibit: 'heart',
    color: '#ff5a7a',
    short: 'Heartbeat Reader',
    title: 'Congenital Heart Disease Detection with a CNN',
    hook: 'What does a heartbeat look like?',
    tools: 'Python, CNN, spectrogram analysis',
    points: [
      'Just **5 seconds of heartbeat audio** becomes a picture of the sound, called a spectrogram.',
      'A **convolutional neural network** studies that picture and tells a normal heart from **three kinds of heart defect**: atrial, ventricular and atrioventricular septal defects.',
      'It gets it right **97.12%** of the time.',
      'The work is **published in IEEE Xplore**. A recording this short could one day make early screening quicker and easier.',
    ],
    links: [['Read the paper', 'https://ieeexplore.ieee.org/document/10170429']],
  },
];

// One pop-up book per degree, in the order they happened. `popup` picks the paper world (see world/popups.js).
export const EDUCATION = [
  {
    popup: 'signals',
    color: '#ffb25e',
    short: 'BNM Institute of Technology',
    cover: ['CIRCUITS', '& SIGNALS'],
    years: '2019 to 2023',
    title: 'B.E. in Electronics and Communication',
    place: 'BNM Institute of Technology, Bangalore',
    dates: 'August 2019 to August 2023',
    points: [
      'Graduated with a GPA of **8.45 out of 10**.',
      'Four years of **circuits, signals and systems**: how a message gets from here to there, starting with the wire.',
      'This is where I first got interested in **machine learning** and curious about **networks**, and started exploring how the two things I love fit together.',
      'Knowing what happens underneath the code paid off. My first job was building **network software** at Extreme Networks.',
    ],
  },
  {
    popup: 'davis',
    color: '#7fb0ff',
    short: 'University of California, Davis',
    cover: ['COMPUTER', 'SCIENCE'],
    years: '2025 to 2027',
    title: 'M.S. in Computer Science',
    place: 'University of California, Davis',
    dates: 'September 2025 to March 2027',
    points: [
      'Current GPA: **3.9 out of 4.0**.',
      'After two years in industry, I came back to study **machine learning, AI and LLMs**, plus what keeps them trustworthy: **AI security, formal verification and system design**.',
      '**Networks:** I traced how **Starlink** sends local traffic on a detour abroad, and worked with a team on **flooding a software-defined network (SDN)** to see how it breaks.',
      '**AI and ML:** I worked on a **geospatial risk system** that scores a location for floods, wildfires, earthquakes and storms, and on **LLMs for CWE**, which checks AI-written code for security holes.',
      'All four are on ice in the freezer aisle, behind doors 1, 2, 5 and 6.',
    ],
  },
];

// The milk: served by a cow, with a notice on the back of the carton.
export const MILK = {
  served: { name: 'Milk department', text: 'Moo. (That one is yours. Give it a click.)' },
  again: { name: 'Employee of the month', text: 'You again? Fine. Click the carton.' },
  choice: 'Turn the carton around',
  notice: { name: 'On the back of the carton', text: 'MISSING: one semicolon. Last seen on line 42. Nothing works without it. If found, click it.' },
  thanks: { name: 'On the back of the carton', text: 'FOUND: one semicolon. Everything compiles again. Thank you!' },
  hint: 'Psst: the semicolon is hiding outside another room. Close this list to look around.',
  found: { name: 'Build succeeded', text: '0 errors, 0 warnings. You found the missing semicolon, and it is going back where it belongs: on the sign out front.' },
  bill: [1, 'Milk', 'served by a cow'],
  returned: [1, 'Semicolon', 'returned'],
};

// The bill at the checkout. `scans` names what each visited place puts in the cart.
export const CONTACT = {
  scans: {
    whoami: 'Software developer',
    experience: 'Staff badge',
    projects: 'Projects, frozen',
    education: 'Pop-up book',
    milk: 'Milk, served by a cow',
    mystery: 'Mystery item',
  },
  cashier: 'Nobody',
  lines: [
    [1, 'Software developer', 'fresh'],
    [JOBS.length, 'Jobs', 'one per floor'],
    [PROJECTS.length, 'Projects', 'frozen'],
    [EDUCATION.length, 'Degrees', 'one still baking'],
    [1, 'Curiosity', 'no charge'],
  ],
  total: 'One conversation',
  email: 'suguna.3029@gmail.com',
  links: [
    ['LinkedIn', 'https://www.linkedin.com/in/suguna-shekar/'],
    ['GitHub', 'https://github.com/sugunaaa'],
  ],
  footer: 'No returns. Replies welcome.',
};
