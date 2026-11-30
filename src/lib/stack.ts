// Detección de tecnologías por reglas, sin modelo de lenguaje: el texto de la
// web, los lenguajes de GitHub y los temas de los repositorios. Los nombres son
// los del informe de Manfred para poder cruzarlos con sus cifras.
//
// Módulo puro: se prueba con `node --test`.

// Cada patrón exige límite de palabra; los casos raros (Go, R, C#, C++) van
// aparte porque son palabras normales o llevan símbolos.
const TEXT_PATTERNS: [string, RegExp][] = [
  ['Kubernetes', /\b(kubernetes|k8s)\b/i],
  ['Azure', /\bazure\b/i],
  ['Terraform', /\bterraform\b/i],
  ['Google Cloud', /\b(google cloud|gcp)\b/i],
  ['SQL', /\b(sql|mysql|postgres(ql)?|sqlite|mariadb|sql server)\b/i],
  ['PostgreSQL', /\bpostgres(ql)?\b/i],
  ['AWS', /\b(aws|amazon web services)\b/i],
  ['Python', /\bpython\b/i],
  ['Java', /\bjava\b(?!\s*script)/i],
  ['C#', /(^|[^a-z0-9])c#/i],
  ['.NET', /(^|\s)\.net\b|\bdotnet\b/i],
  ['C++', /(^|[^a-z0-9])c\+\+/i],
  ['TypeScript', /\btypescript\b/i],
  ['React', /\breact(\.?js)?\b(?!\s*native)/i],
  ['React Native', /\breact\s*native\b/i],
  ['Node.js', /\bnode(\.?js)?\b/i],
  ['JavaScript', /\b(javascript|ecmascript)\b/i],
  ['CSS', /\b(css3?|sass|scss|tailwind(css)?)\b/i],
  ['PHP', /\b(php|laravel|symfony)\b/i],
  ['Go', /\bgolang\b/i],
  ['Ruby', /\b(ruby|rails)\b/i],
  ['Rust', /\brust(lang)?\b/i],
  ['Angular', /\bangular(js)?\b/i],
  ['Vue', /\bvue(\.?js)?\b/i],
  ['Kotlin', /\bkotlin\b/i],
  ['Flutter', /\bflutter\b/i],
  ['Ionic', /\bionic\b/i],
  ['Swift', /\bswift(ui)?\b/i],
  ['Pandas', /\bpandas\b/i],
  ['Spark', /\b(apache )?spark\b/i],
  ['Scala', /\bscala\b/i],
  ['Hadoop', /\bhadoop\b/i],
  ['Bash', /\b(bash|shell scripting)\b/i],
  ['Ansible', /\bansible\b/i],
  ['PowerShell', /\bpowershell\b/i],
  ['TensorFlow', /\btensorflow\b/i],
  ['PyTorch', /\bpytorch\b/i],
  ['Scikit-learn', /\b(scikit-learn|sklearn)\b/i],
  ['LangChain', /\blangchain\b/i],
  ['LangGraph', /\blanggraph\b/i],
  ['Claude Code', /\bclaude code\b/i],
  ['Docker', /\bdocker\b/i],
  ['CI/CD', /\b(ci\/cd|github actions|gitlab ci|circleci)\b/i],
  ['Microservicios', /\b(microservicios|microservices)\b/i],
  ['Machine learning', /\b(machine learning|aprendizaje automático)\b/i],
  ['Kafka', /\bkafka\b/i],
  ['Spring Boot', /\bspring( boot)?\b/i],
  ['Jenkins', /\bjenkins\b/i],
  ['Inteligencia artificial', /\b(inteligencia artificial|artificial intelligence|llms?|rag|openai|ia generativa|generative ai)\b/i],
];

// Lenguajes que devuelve GitHub → nombre del informe.
const GITHUB_LANGUAGES: Record<string, string> = {
  JavaScript: 'JavaScript',
  TypeScript: 'TypeScript',
  Python: 'Python',
  'Jupyter Notebook': 'Python',
  Java: 'Java',
  'C#': 'C#',
  'C++': 'C++',
  Go: 'Go',
  Ruby: 'Ruby',
  Rust: 'Rust',
  PHP: 'PHP',
  Kotlin: 'Kotlin',
  Swift: 'Swift',
  Dart: 'Flutter',
  Scala: 'Scala',
  R: 'R',
  Shell: 'Bash',
  PowerShell: 'PowerShell',
  HCL: 'Terraform',
  CSS: 'CSS',
  SCSS: 'CSS',
  Vue: 'Vue',
};

export function detectStackInText(text: string): string[] {
  const found = new Set<string>();
  for (const [name, re] of TEXT_PATTERNS) if (re.test(text)) found.add(name);
  return [...found];
}

export function stackFromGithubLanguages(languages: Record<string, number>): string[] {
  const found = new Set<string>();
  for (const lang of Object.keys(languages)) {
    const name = GITHUB_LANGUAGES[lang];
    if (name) found.add(name);
  }
  return [...found];
}

export function stackFromTopics(topics: string[]): string[] {
  // Los temas vienen en minúsculas y con guiones: "react-native", "nodejs".
  return detectStackInText(topics.map((t) => t.replace(/-/g, ' ')).join(' · '));
}
