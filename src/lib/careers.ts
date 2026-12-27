export type CareerStage = 'student' | 'early' | 'experienced' | 'switcher';
export type CareerField =
  | 'business' | 'healthcare' | 'marketing' | 'finance'
  | 'design' | 'tech' | 'education' | 'hospitality';

export type ResumeTemplateStyle = 'Corporate' | 'Academic' | 'Creative' | 'Tech';

export const CAREER_STAGES: { id: CareerStage; label: string }[] = [
  { id: 'student', label: 'Student / Fresh Grad' },
  { id: 'early', label: 'Early Career' },
  { id: 'experienced', label: 'Experienced Professional' },
  { id: 'switcher', label: 'Career Switcher' },
];

export const CAREER_FIELDS: { id: CareerField; label: string; desc: string }[] = [
  { id: 'business', label: 'Business, Consulting & Management', desc: 'Strategy, operations, product and leadership roles.' },
  { id: 'healthcare', label: 'Healthcare, Nursing & Clinical', desc: 'Clinical, admin and research roles in health.' },
  { id: 'marketing', label: 'Marketing, Growth & Sales', desc: 'Brand, content, growth and sales roles.' },
  { id: 'finance', label: 'Finance, Accounting & Operations', desc: 'Analysis, accounting, audit and risk roles.' },
  { id: 'design', label: 'Design, Media & Creative', desc: 'UX, UI, graphic and motion design roles.' },
  { id: 'tech', label: 'Software, Data & Engineering', desc: 'Engineering, data and infrastructure roles.' },
  { id: 'education', label: 'Education, Research & Academia', desc: 'Teaching, research and academic roles.' },
  { id: 'hospitality', label: 'Retail, Hospitality & Services', desc: 'Retail, service and customer success roles.' },
];

export const FIELD_ROLE_PRESETS: Record<CareerField, string[]> = {
  business: ['Business Analyst', 'Management Consultant', 'Operations Manager', 'Project Manager', 'Product Manager', 'Strategy Associate'],
  healthcare: ['Registered Nurse', 'Clinical Research Associate', 'Healthcare Administrator', 'Medical Coder', 'Physiotherapist', 'Pharmacist'],
  marketing: ['Marketing Associate', 'Digital Marketing Manager', 'Content Strategist', 'Growth Marketer', 'SEO Specialist', 'Brand Manager'],
  finance: ['Financial Analyst', 'Accountant', 'Auditor', 'Investment Analyst', 'Risk Analyst', 'Treasury Analyst'],
  design: ['Graphic Designer', 'UX Designer', 'UI Designer', 'Product Designer', 'Motion Designer', 'Art Director'],
  tech: ['Software Engineer', 'Data Analyst', 'Frontend Developer', 'Backend Developer', 'QA Engineer', 'DevOps Engineer'],
  education: ['Teacher', 'Lecturer', 'Research Assistant', 'Curriculum Designer', 'Academic Advisor', 'Tutor'],
  hospitality: ['Retail Manager', 'Store Supervisor', 'Hospitality Manager', 'Customer Success Associate', 'Sales Associate', 'Event Coordinator'],
};

export const UNIVERSAL_SKILLS: string[] = [
  // Tech
  'JavaScript', 'TypeScript', 'Python', 'Java', 'SQL', 'React', 'Node.js', 'Git', 'AWS', 'Docker',
  // Business/Finance
  'Excel', 'Financial Modeling', 'Accounting', 'Auditing', 'Forecasting', 'Budgeting', 'SAP', 'QuickBooks',
  // Marketing
  'SEO', 'SEM', 'Google Analytics', 'Content Writing', 'Social Media', 'CRM', 'HubSpot', 'Salesforce', 'Copywriting',
  // Design
  'Figma', 'Adobe Photoshop', 'Illustrator', 'InDesign', 'UI/UX', 'Wireframing', 'Prototyping', 'Typography',
  // Healthcare
  'Patient Care', 'Clinical Documentation', 'EMR', 'HIPAA', 'BLS', 'ACLS', 'Medical Coding', 'Phlebotomy',
  // Education
  'Curriculum Design', 'Lesson Planning', 'Classroom Management', 'Research', 'Academic Writing', 'Tutoring',
  // Hospitality/Retail
  'Customer Service', 'Inventory Management', 'POS Systems', 'Merchandising', 'Team Leadership', 'Scheduling',
  // Universal
  'Communication', 'Leadership', 'Problem Solving', 'Project Management', 'Data Analysis', 'Presentation', 'Negotiation',
];

export const FIELD_ACTION_VERBS: Record<CareerField, string[]> = {
  business: ['Led', 'Optimized', 'Streamlined', 'Directed', 'Scaled', 'Delivered'],
  healthcare: ['Administered', 'Monitored', 'Coordinated', 'Assessed', 'Supported', 'Documented'],
  marketing: ['Launched', 'Grew', 'Increased', 'Drove', 'Optimized', 'Engaged'],
  finance: ['Analyzed', 'Reconciled', 'Forecasted', 'Audited', 'Reduced', 'Managed'],
  design: ['Designed', 'Created', 'Prototyped', 'Iterated', 'Delivered', 'Crafted'],
  tech: ['Built', 'Developed', 'Deployed', 'Optimized', 'Automated', 'Architected'],
  education: ['Taught', 'Mentored', 'Designed', 'Evaluated', 'Facilitated', 'Researched'],
  hospitality: ['Managed', 'Served', 'Resolved', 'Coordinated', 'Trained', 'Improved'],
};

export const FIELD_INTERVIEW_PROMPTS: Record<CareerField, { core: string[]; behavioral: string[]; cases: string[] }> = {
  business: {
    core: ['Walk me through how you prioritize competing projects.', 'How do you measure success for an operations initiative?'],
    behavioral: ['Tell me about a time you led a cross-functional team.', 'Describe a decision you made with incomplete data.'],
    cases: ['A client wants to cut costs by 20%. How do you approach it?', 'How would you enter a new market?'],
  },
  healthcare: {
    core: ['How do you handle a high-stress clinical situation?', 'Walk me through patient assessment steps.'],
    behavioral: ['Tell me about a time you advocated for a patient.', 'Describe handling a conflict with a colleague.'],
    cases: ['A patient refuses treatment. What do you do?', 'How do you prioritize in an emergency?'],
  },
  marketing: {
    core: ['How do you measure campaign ROI?', 'Walk me through building a content strategy.'],
    behavioral: ['Tell me about a campaign that failed and what you learned.', 'Describe influencing stakeholders.'],
    cases: ['Launch a product with zero budget. Plan?', 'How do you grow organic traffic 3x?'],
  },
  finance: {
    core: ['Walk me through a financial model you built.', 'How do you detect anomalies in accounts?'],
    behavioral: ['Tell me about a time you found an error.', 'Describe working under a tight deadline.'],
    cases: ['A company is over-leveraged. Recommendations?', 'How do you value a startup?'],
  },
  design: {
    core: ['Walk me through your design process.', 'How do you handle critique?'],
    behavioral: ['Tell me about a design that failed.', 'Describe collaborating with engineers.'],
    cases: ['Redesign a checkout flow. Approach?', 'How do you balance aesthetics and usability?'],
  },
  tech: {
    core: ['Explain a system you built end to end.', 'How do you ensure code quality?'],
    behavioral: ['Tell me about a production incident.', 'Describe a technical disagreement.'],
    cases: ['Design a URL shortener.', 'How would you scale a feed?'],
  },
  education: {
    core: ['How do you differentiate instruction?', 'Walk me through lesson planning.'],
    behavioral: ['Tell me about a difficult student.', 'Describe adapting to remote teaching.'],
    cases: ['A class is disengaged. What do you do?', 'How do you measure learning outcomes?'],
  },
  hospitality: {
    core: ['How do you handle an angry customer?', 'Walk me through opening a store.'],
    behavioral: ['Tell me about a time you exceeded expectations.', 'Describe leading a team under pressure.'],
    cases: ['Sales dropped 15%. Plan?', 'How do you schedule staff for peak hours?'],
  },
};

export const ROADMAPS_BY_FIELD: Record<CareerField, { label: string; milestones: { id: string; title: string; detail: string; skills: string[]; duration: string; project?: string }[] }> = {
  business: { label: 'Business & Management', milestones: [
    { id: 'rm-b1', title: 'Problem Framing & Discovery', detail: 'Run user interviews and define a crisp problem.', skills: ['User Research', 'Problem Framing'], duration: '3h' },
    { id: 'rm-b2', title: 'Metrics & Experiments', detail: 'Define north star and run A/B tests.', skills: ['Analytics', 'A/B Testing'], duration: '2h 30m' },
    { id: 'rm-b3', title: 'Roadmap & Stakeholders', detail: 'Sequence outcomes and communicate.', skills: ['Roadmapping', 'Communication'], duration: '2h' },
    { id: 'rm-b4', title: 'Pricing & Unit Economics', detail: 'Model tiers and margins.', skills: ['Pricing', 'Unit Economics'], duration: '2h 45m' },
  ]},
  healthcare: { label: 'Healthcare & Clinical', milestones: [
    { id: 'rm-h1', title: 'Clinical Documentation', detail: 'Accurate EMR and charting.', skills: ['EMR', 'Documentation'], duration: '2h' },
    { id: 'rm-h2', title: 'Patient Communication', detail: 'Empathy and clear explanations.', skills: ['Communication', 'Empathy'], duration: '1h 30m' },
    { id: 'rm-h3', title: 'Safety & Compliance', detail: 'HIPAA and protocols.', skills: ['HIPAA', 'Safety'], duration: '2h' },
  ]},
  marketing: { label: 'Marketing & Growth', milestones: [
    { id: 'rm-mk1', title: 'Campaign Planning', detail: 'Brief, channels, KPIs.', skills: ['Campaigns', 'KPIs'], duration: '2h' },
    { id: 'rm-mk2', title: 'SEO & Content', detail: 'Keyword research and content calendar.', skills: ['SEO', 'Content'], duration: '3h' },
    { id: 'rm-mk3', title: 'Analytics & Attribution', detail: 'Measure ROI and optimize.', skills: ['Analytics', 'Attribution'], duration: '2h 30m' },
  ]},
  finance: { label: 'Finance & Accounting', milestones: [
    { id: 'rm-fn1', title: 'Financial Modeling', detail: 'Build 3-statement models.', skills: ['Modeling', 'Excel'], duration: '3h' },
    { id: 'rm-fn2', title: 'Reconciliation & Audit', detail: 'Close books and find errors.', skills: ['Reconciliation', 'Audit'], duration: '2h' },
    { id: 'rm-fn3', title: 'Forecasting & Budgeting', detail: 'Plan and variance analysis.', skills: ['Forecasting', 'Budgeting'], duration: '2h' },
  ]},
  design: { label: 'Design & Creative', milestones: [
    { id: 'rm-d1', title: 'Design Process', detail: 'Research to hi-fi.', skills: ['Research', 'Prototyping'], duration: '3h' },
    { id: 'rm-d2', title: 'Accessibility', detail: 'WCAG and inclusive design.', skills: ['Accessibility', 'WCAG'], duration: '2h' },
    { id: 'rm-d3', title: 'Portfolio', detail: 'Case studies and presentation.', skills: ['Portfolio', 'Storytelling'], duration: '2h' },
  ]},
  tech: { label: 'Software & Engineering', milestones: [
    { id: 'rm-t1', title: 'System Design', detail: 'Scalable architecture.', skills: ['System Design', 'Scalability'], duration: '3h' },
    { id: 'rm-t2', title: 'Code Quality', detail: 'Testing and reviews.', skills: ['Testing', 'Reviews'], duration: '2h' },
    { id: 'rm-t3', title: 'Performance', detail: 'Profiling and optimization.', skills: ['Performance', 'Profiling'], duration: '2h' },
  ]},
  education: { label: 'Education & Academia', milestones: [
    { id: 'rm-e1', title: 'Lesson Planning', detail: 'Objectives and assessment.', skills: ['Planning', 'Assessment'], duration: '2h' },
    { id: 'rm-e2', title: 'Differentiation', detail: 'Adapt for diverse learners.', skills: ['Differentiation', 'Inclusion'], duration: '2h' },
    { id: 'rm-e3', title: 'Research', detail: 'Methodology and writing.', skills: ['Research', 'Writing'], duration: '3h' },
  ]},
  hospitality: { label: 'Retail & Hospitality', milestones: [
    { id: 'rm-ho1', title: 'Customer Experience', detail: 'Service standards.', skills: ['Service', 'CX'], duration: '2h' },
    { id: 'rm-ho2', title: 'Operations', detail: 'Scheduling and inventory.', skills: ['Operations', 'Inventory'], duration: '2h' },
    { id: 'rm-ho3', title: 'Team Leadership', detail: 'Hiring and coaching.', skills: ['Leadership', 'Coaching'], duration: '2h' },
  ]},
};

export function detectCareerField(text: string): CareerField {
  const t = text.toLowerCase();
  if (/nurse|clinical|patient|hospital|medical|pharma/.test(t)) return 'healthcare';
  if (/market|seo|content|brand|growth/.test(t)) return 'marketing';
  if (/account|finance|audit|tax|budget/.test(t)) return 'finance';
  if (/design|figma|ux|ui|creative/.test(t)) return 'design';
  if (/teacher|lecturer|research|academic/.test(t)) return 'education';
  if (/retail|store|hospitality|customer service/.test(t)) return 'hospitality';
  if (/engineer|developer|software|data|devops/.test(t)) return 'tech';
  return 'business';
}

export function templateForField(field: CareerField): ResumeTemplateStyle {
  if (field === 'healthcare' || field === 'education') return 'Academic';
  if (field === 'design') return 'Creative';
  if (field === 'tech') return 'Tech';
  return 'Corporate';
}

// Legacy compat: map old Track to CareerField
export function trackToField(track: string): CareerField {
  if (track === 'mobile' || track === 'frontend' || track === 'ai') return 'tech';
  if (track === 'product') return 'business';
  return 'business';
}