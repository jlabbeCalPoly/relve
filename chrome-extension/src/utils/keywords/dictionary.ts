import type { Category } from '../types';

export interface SkillEntry {
    /** Name shown in the UI; also the key for IMPLIES. */
    term: string;
    category: Exclude<Category, 'title' | 'unknown'>;
    /** Matched case-insensitively, on word boundaries that allow C++, C#, .NET. */
    aliases: string[];
    /** Matched case-sensitively, for words that are ambiguous in lowercase ("Go"). */
    exactAliases?: string[];
    /** Where the entry came from (set by mergeSkills in skills.ts). */
    source?: 'curated' | 'esco';
}

// Hand-written skills. These take priority over ESCO (see skills.ts): use this list
// for categories ESCO doesn't have (tool, domain, cert), short aliases ("k8s"),
// and fixes when an ESCO match is wrong.
export const SKILLS: SkillEntry[] = [
    // Languages
    { term: 'JavaScript', category: 'tool', aliases: ['javascript', 'es6', 'ecmascript'] },
    { term: 'TypeScript', category: 'tool', aliases: ['typescript'] },
    { term: 'Python', category: 'tool', aliases: ['python'] },
    { term: 'Java', category: 'tool', aliases: ['java'] },
    { term: 'Kotlin', category: 'tool', aliases: ['kotlin'] },
    { term: 'Swift', category: 'tool', aliases: ['swift'] },
    { term: 'Go', category: 'tool', aliases: ['golang'], exactAliases: ['Go'] },
    { term: 'Rust', category: 'tool', aliases: ['rust'] },
    { term: 'C++', category: 'tool', aliases: ['c++', 'cpp'] },
    { term: 'C#', category: 'tool', aliases: ['c#', 'csharp'] },
    { term: 'Ruby', category: 'tool', aliases: ['ruby'] },
    { term: 'PHP', category: 'tool', aliases: ['php'] },
    { term: 'Scala', category: 'tool', aliases: ['scala'] },
    { term: 'SQL', category: 'tool', aliases: ['sql'] },
    { term: 'HTML', category: 'tool', aliases: ['html', 'html5'] },
    { term: 'CSS', category: 'tool', aliases: ['css', 'css3'] },

    // Frontend
    { term: 'React', category: 'tool', aliases: ['react', 'react.js', 'reactjs'] },
    { term: 'Next.js', category: 'tool', aliases: ['next.js', 'nextjs'] },
    { term: 'Vue', category: 'tool', aliases: ['vue', 'vue.js', 'vuejs'] },
    { term: 'Angular', category: 'tool', aliases: ['angular'] },
    { term: 'Svelte', category: 'tool', aliases: ['svelte'] },
    { term: 'Vite', category: 'tool', aliases: ['vite'] },
    { term: 'Webpack', category: 'tool', aliases: ['webpack'] },
    { term: 'Tailwind CSS', category: 'tool', aliases: ['tailwind', 'tailwindcss'] },
    { term: 'Redux', category: 'tool', aliases: ['redux'] },
    { term: 'GraphQL', category: 'tool', aliases: ['graphql'] },
    { term: 'React Native', category: 'tool', aliases: ['react native'] },

    // Backend / runtimes
    { term: 'Node.js', category: 'tool', aliases: ['node.js', 'nodejs', 'node'] },
    { term: 'Django', category: 'tool', aliases: ['django'] },
    { term: 'Flask', category: 'tool', aliases: ['flask'] },
    { term: 'FastAPI', category: 'tool', aliases: ['fastapi'] },
    { term: 'Spring', category: 'tool', aliases: ['spring boot', 'spring'] },
    { term: 'Rails', category: 'tool', aliases: ['ruby on rails', 'rails'] },
    { term: '.NET', category: 'tool', aliases: ['.net', 'dotnet'] },
    { term: 'REST APIs', category: 'hard', aliases: ['rest api', 'rest apis', 'restful'] },
    { term: 'gRPC', category: 'tool', aliases: ['grpc'] },

    // Data
    { term: 'PostgreSQL', category: 'tool', aliases: ['postgresql', 'postgres'] },
    { term: 'MySQL', category: 'tool', aliases: ['mysql'] },
    { term: 'MongoDB', category: 'tool', aliases: ['mongodb', 'mongo'] },
    { term: 'Redis', category: 'tool', aliases: ['redis'] },
    { term: 'Kafka', category: 'tool', aliases: ['kafka'] },
    { term: 'Spark', category: 'tool', aliases: ['apache spark', 'pyspark', 'spark'] },
    { term: 'Airflow', category: 'tool', aliases: ['airflow'] },
    { term: 'Snowflake', category: 'tool', aliases: ['snowflake'] },
    { term: 'dbt', category: 'tool', aliases: ['dbt'] },
    { term: 'ETL', category: 'hard', aliases: ['etl', 'elt'] },
    { term: 'Data warehouse', category: 'hard', aliases: ['data warehouse', 'data warehousing'] },
    { term: 'Data modeling', category: 'hard', aliases: ['data modeling', 'data modelling'] },

    // Cloud / infra
    { term: 'AWS', category: 'tool', aliases: ['aws', 'amazon web services'] },
    { term: 'GCP', category: 'tool', aliases: ['gcp', 'google cloud'] },
    { term: 'Azure', category: 'tool', aliases: ['azure'] },
    { term: 'Docker', category: 'tool', aliases: ['docker'] },
    { term: 'Kubernetes', category: 'tool', aliases: ['kubernetes', 'k8s'] },
    { term: 'Terraform', category: 'tool', aliases: ['terraform'] },
    { term: 'Linux', category: 'tool', aliases: ['linux', 'unix'] },
    { term: 'Git', category: 'tool', aliases: ['git', 'github', 'gitlab'] },
    { term: 'CI/CD', category: 'hard', aliases: ['ci/cd', 'continuous integration', 'continuous delivery'] },
    { term: 'GPUs', category: 'hard', aliases: ['gpu', 'gpus', 'cuda'] },

    // Engineering skills
    { term: 'Distributed systems', category: 'hard', aliases: ['distributed systems', 'distributed system'] },
    { term: 'Systems programming', category: 'hard', aliases: ['systems programming', 'low-level systems', 'systems code'] },
    { term: 'Frontend development', category: 'hard', aliases: ['frontend', 'front-end', 'front end'] },
    { term: 'Full-stack development', category: 'hard', aliases: ['full-stack', 'full stack', 'fullstack'] },
    { term: 'Backend development', category: 'hard', aliases: ['backend', 'back-end', 'back end'] },
    { term: 'Infrastructure', category: 'hard', aliases: ['infrastructure'] },
    { term: 'Observability', category: 'hard', aliases: ['observability', 'monitoring'] },
    { term: 'Performance optimization', category: 'hard', aliases: ['performance optimization', 'profiling', 'performant'] },
    { term: 'Sandboxing', category: 'hard', aliases: ['sandboxing', 'sandboxed', 'isolation'] },
    { term: 'Compilers', category: 'hard', aliases: ['compilers', 'compiler'] },
    { term: 'Testing', category: 'hard', aliases: ['unit testing', 'automated testing', 'test automation'] },
    { term: 'Design systems', category: 'hard', aliases: ['design system', 'design systems'] },
    { term: 'UX', category: 'hard', aliases: ['user experience', 'user experiences', 'ux'] },
    { term: 'Machine learning', category: 'hard', aliases: ['machine learning', 'ml'] },
    { term: 'Evals', category: 'hard', aliases: ['evals', 'evaluations', 'evaluation'] },
    { term: 'Inference', category: 'hard', aliases: ['inference'] },

    // Domains / industry terms
    { term: 'AI', category: 'domain', aliases: ['ai', 'artificial intelligence'] },
    { term: 'LLMs', category: 'domain', aliases: ['llm', 'llms', 'large language model', 'large language models'] },
    { term: 'AI agents', category: 'domain', aliases: ['coding agents', 'ai agents', 'agentic', 'agent harness'] },
    { term: 'Fintech', category: 'domain', aliases: ['fintech', 'financial technology'] },
    { term: 'Payments', category: 'domain', aliases: ['payments'] },
    { term: 'Developer tools', category: 'domain', aliases: ['developer tools', 'developer platform', 'developer-platform'] },
    { term: 'Open source', category: 'domain', aliases: ['open source', 'open-source'] },
    { term: 'SaaS', category: 'domain', aliases: ['saas'] },

    // Business, sales & marketing (small starter set so non-engineering roles get keywords)
    { term: 'Sales', category: 'hard', aliases: ['sales', 'ad sales', 'direct sales'] },
    { term: 'Account management', category: 'hard', aliases: ['account management', 'account planning', 'managing clients'] },
    { term: 'Negotiation', category: 'hard', aliases: ['negotiation', 'negotiate', 'negotiating'] },
    { term: 'Prospecting', category: 'hard', aliases: ['prospecting', 'prospect and source', 'lead generation'] },
    { term: 'Digital advertising', category: 'domain', aliases: ['digital advertising', 'advertising', 'ad technology', 'ad-buying', 'media buying'] },
    { term: 'Marketing', category: 'domain', aliases: ['marketing'] },
    // Office, business and HR tools. Ambiguous names ("Word", "Slack", "Greenhouse")
    // only match when capitalized.
    { term: 'Excel', category: 'tool', aliases: ['microsoft excel', 'ms excel', 'excel spreadsheets'], exactAliases: ['Excel'] },
    { term: 'Google Sheets', category: 'tool', aliases: ['google sheets', 'gsheets'] },
    { term: 'Spreadsheets', category: 'tool', aliases: ['spreadsheets', 'spreadsheet'] },
    { term: 'PowerPoint', category: 'tool', aliases: ['powerpoint', 'google slides', 'keynote'] },
    { term: 'Microsoft Word', category: 'tool', aliases: ['microsoft word', 'ms word', 'google docs'] },
    { term: 'Microsoft Office', category: 'tool', aliases: ['microsoft office', 'ms office', 'microsoft 365', 'office 365'] },
    { term: 'Google Workspace', category: 'tool', aliases: ['google workspace', 'g suite', 'gsuite'] },
    { term: 'Tableau', category: 'tool', aliases: ['tableau'] },
    { term: 'Power BI', category: 'tool', aliases: ['power bi', 'powerbi'] },
    { term: 'Looker', category: 'tool', aliases: ['looker'] },
    { term: 'Salesforce', category: 'tool', aliases: ['salesforce', 'sfdc'] },
    { term: 'HubSpot', category: 'tool', aliases: ['hubspot'] },
    { term: 'Zendesk', category: 'tool', aliases: ['zendesk'] },
    { term: 'ServiceNow', category: 'tool', aliases: ['servicenow'] },
    { term: 'Jira', category: 'tool', aliases: ['jira'] },
    { term: 'Confluence', category: 'tool', aliases: ['confluence'] },
    { term: 'Asana', category: 'tool', aliases: ['asana'] },
    { term: 'Slack', category: 'tool', aliases: [], exactAliases: ['Slack'] },
    { term: 'Workday', category: 'tool', aliases: ['workday'] },
    { term: 'Greenhouse', category: 'tool', aliases: ['greenhouse ats'], exactAliases: ['Greenhouse'] },
    { term: 'SAP', category: 'tool', aliases: [], exactAliases: ['SAP'] },
    { term: 'NetSuite', category: 'tool', aliases: ['netsuite'] },
    { term: 'QuickBooks', category: 'tool', aliases: ['quickbooks'] },
    { term: 'HRIS', category: 'hard', aliases: ['hris', 'hcm system', 'hcm systems'] },
    { term: 'ATS', category: 'hard', aliases: ['applicant tracking system', 'applicant tracking systems'], exactAliases: ['ATS'] },
    { term: 'Payroll', category: 'domain', aliases: ['payroll'] },
    { term: 'Accounting', category: 'hard', aliases: ['accounting'] },
    { term: 'Troubleshooting', category: 'hard', aliases: ['troubleshooting', 'troubleshoot', 'troubleshoot issues'] },
    { term: 'Data analysis', category: 'hard', aliases: ['data analysis', 'analyze data', 'analytics'] },
    { term: 'Stakeholder management', category: 'soft', aliases: ['stakeholder management', 'stakeholders', 'multi-stakeholder'] },
    { term: 'Presentations', category: 'soft', aliases: ['presentations', 'presenting', 'pitch'] },
    { term: 'Revenue growth', category: 'hard', aliases: ['revenue goals', 'grow revenue', 'book of business', 'quota'] },
    { term: 'RFPs', category: 'hard', aliases: ['rfp', 'rfps'] },
    { term: 'Campaign strategy', category: 'hard', aliases: ['campaign strategies', 'campaign strategy', 'campaign performance'] },
    { term: 'Entertainment industry', category: 'domain', aliases: ['entertainment industry', 'media & entertainment', 'media and entertainment'] },
    { term: 'Gaming', category: 'domain', aliases: ['gaming', 'video games'] },
    { term: 'Product management', category: 'hard', aliases: ['product management', 'product roadmap', 'roadmap'] },

    // Certifications
    { term: 'AWS Certified', category: 'cert', aliases: ['aws certified', 'aws certification'] },
    { term: 'PMP', category: 'cert', aliases: ['pmp'] },
    { term: 'CISSP', category: 'cert', aliases: ['cissp'] },
    { term: 'Security+', category: 'cert', aliases: ['security+'] },

    // Soft skills
    { term: 'Communication', category: 'soft', aliases: ['communication', 'communicator'] },
    { term: 'Collaboration', category: 'soft', aliases: ['cross-functional', 'collaborate', 'collaboration', 'work closely'] },
    { term: 'Ownership', category: 'soft', aliases: ['ownership', 'take ownership', 'own meaningful', 'owns problems'] },
    { term: 'Leadership', category: 'soft', aliases: ['leadership', 'mentor', 'mentoring', 'mentorship'] },
    { term: 'Problem solving', category: 'soft', aliases: ['problem solving', 'problem-solving', 'debug', 'debugging'] },
    { term: 'Fast-paced environment', category: 'soft', aliases: ['fast-paced', 'fast paced', 'high urgency'] },
    { term: 'Attention to detail', category: 'soft', aliases: ['attention to detail', 'attention to visual', 'detail-oriented'] },
    { term: 'Fast learner', category: 'soft', aliases: ['learn quickly', 'quick learner', 'fast learner'] },

    // Education
    { term: "Bachelor's degree", category: 'education', aliases: ["bachelor's", 'bachelors', 'b.s.', 'b.a.', 'bs degree', 'undergraduate degree'] },
    { term: "Master's degree", category: 'education', aliases: ["master's", 'masters', 'm.s.'] },
    { term: 'PhD', category: 'education', aliases: ['phd', 'ph.d.', 'doctorate'] },
    { term: 'Computer Science', category: 'education', aliases: ['computer science'] },
];

/** Skills a role implies even when the posting doesn't say them (Step 4). */
export const IMPLIES: Record<string, string[]> = {
    'React': ['JavaScript', 'HTML', 'CSS'],
    'Next.js': ['React', 'JavaScript'],
    'Vue': ['JavaScript', 'HTML', 'CSS'],
    'Angular': ['TypeScript', 'HTML', 'CSS'],
    'TypeScript': ['JavaScript'],
    'Frontend development': ['JavaScript', 'HTML', 'CSS'],
    'Full-stack development': ['JavaScript', 'SQL', 'REST APIs'],
    'Backend development': ['SQL', 'REST APIs'],
    'Data warehouse': ['SQL', 'ETL', 'Data modeling'],
    'Spark': ['Python', 'Distributed systems'],
    'Kubernetes': ['Docker', 'Linux'],
    'Distributed systems': ['Infrastructure', 'Observability'],
    'Infrastructure': ['Linux', 'CI/CD'],
    'LLMs': ['Python', 'Machine learning'],
    'AI agents': ['LLMs', 'Python'],
    'Machine learning': ['Python'],
};
