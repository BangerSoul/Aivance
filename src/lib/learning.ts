export interface LearningResource {
  title: string;
  url: string;
  kind: 'Free' | 'Paid' | 'Docs';
}

const ENCODE = (s: string) => encodeURIComponent(s);

const GENERIC = (skill: string): LearningResource[] => [
  { title: `${skill} on Coursera`, url: `https://www.coursera.org/search?query=${ENCODE(skill)}`, kind: 'Paid' },
  { title: `${skill} on Class Central`, url: `https://www.classcentral.com/search?q=${ENCODE(skill)}`, kind: 'Free' },
  { title: `${skill} on YouTube`, url: `https://www.youtube.com/results?search_query=${ENCODE(skill + ' tutorial')}`, kind: 'Free' },
  { title: `${skill} on Google`, url: `https://www.google.com/search?q=${ENCODE(skill + ' course free')}`, kind: 'Docs' },
];

const MAP: Record<string, LearningResource[]> = {
  // Tech
  'JavaScript': [
    { title: 'MDN JavaScript Guide', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide', kind: 'Docs' },
    { title: 'freeCodeCamp JavaScript', url: 'https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures-v8/', kind: 'Free' },
    { title: 'JavaScript on Coursera', url: 'https://www.coursera.org/search?query=javascript', kind: 'Paid' },
  ],
  'TypeScript': [
    { title: 'TypeScript Handbook', url: 'https://www.typescriptlang.org/docs/handbook/intro.html', kind: 'Docs' },
    { title: 'Total TypeScript (free articles)', url: 'https://www.totaltypescript.com/tutorials', kind: 'Free' },
    { title: 'Understanding TypeScript (Udemy)', url: 'https://www.udemy.com/course/understanding-typescript/', kind: 'Paid' },
  ],
  'Python': [
    { title: 'Python Tutorial', url: 'https://docs.python.org/3/tutorial/', kind: 'Docs' },
    { title: 'freeCodeCamp Scientific Computing with Python', url: 'https://www.freecodecamp.org/learn/scientific-computing-with-python/', kind: 'Free' },
    { title: 'Python on Coursera', url: 'https://www.coursera.org/search?query=python', kind: 'Paid' },
  ],
  'Java': [
    { title: 'Java Tutorials', url: 'https://docs.oracle.com/javase/tutorial/', kind: 'Docs' },
    { title: 'Java Programming (Coursera)', url: 'https://www.coursera.org/specializations/java-programming', kind: 'Paid' },
    { title: 'Java on freeCodeCamp', url: 'https://www.freecodecamp.org/news/tag/java/', kind: 'Free' },
  ],
  'SQL': [
    { title: 'SQLBolt', url: 'https://sqlbolt.com/', kind: 'Free' },
    { title: 'W3Schools SQL', url: 'https://www.w3schools.com/sql/', kind: 'Docs' },
    { title: 'SQL on Coursera', url: 'https://www.coursera.org/search?query=sql', kind: 'Paid' },
  ],
  'React': [
    { title: 'React Learn', url: 'https://react.dev/learn', kind: 'Docs' },
    { title: 'freeCodeCamp Front End Libraries', url: 'https://www.freecodecamp.org/learn/front-end-development-libraries/', kind: 'Free' },
    { title: 'React on Coursera', url: 'https://www.coursera.org/search?query=react', kind: 'Paid' },
  ],
  'Node.js': [
    { title: 'Node.js Learn', url: 'https://nodejs.org/en/learn', kind: 'Docs' },
    { title: 'freeCodeCamp Back End Development and APIs', url: 'https://www.freecodecamp.org/learn/back-end-development-and-apis/', kind: 'Free' },
    { title: 'Node.js on Coursera', url: 'https://www.coursera.org/search?query=node.js', kind: 'Paid' },
  ],
  'Git': [
    { title: 'Git Documentation', url: 'https://git-scm.com/docs', kind: 'Docs' },
    { title: 'freeCodeCamp Git Crash Course', url: 'https://www.freecodecamp.org/news/git-and-github-crash-course/', kind: 'Free' },
    { title: 'Git on Coursera', url: 'https://www.coursera.org/search?query=git', kind: 'Paid' },
  ],
  'AWS': [
    { title: 'AWS Documentation', url: 'https://docs.aws.amazon.com/', kind: 'Docs' },
    { title: 'AWS Skill Builder', url: 'https://skillbuilder.aws/', kind: 'Free' },
    { title: 'AWS on Coursera', url: 'https://www.coursera.org/search?query=aws', kind: 'Paid' },
  ],
  'Docker': [
    { title: 'Docker Get Started', url: 'https://docs.docker.com/get-started/', kind: 'Docs' },
    { title: 'freeCodeCamp Docker Crash Course', url: 'https://www.freecodecamp.org/news/docker-crash-course/', kind: 'Free' },
    { title: 'Docker on Coursera', url: 'https://www.coursera.org/search?query=docker', kind: 'Paid' },
  ],
  // Business / Finance
  'Excel': [
    { title: 'Excel Easy', url: 'https://www.excel-easy.com/', kind: 'Free' },
    { title: 'Microsoft Excel Help', url: 'https://support.microsoft.com/en-us/excel', kind: 'Docs' },
    { title: 'Excel on Coursera', url: 'https://www.coursera.org/search?query=excel', kind: 'Paid' },
  ],
  'Financial Modeling': [
    { title: 'CFI Free Finance Courses', url: 'https://corporatefinanceinstitute.com/collections/courses/', kind: 'Free' },
    { title: 'Investopedia Financial Modeling', url: 'https://www.investopedia.com/terms/f/financialmodeling.asp', kind: 'Docs' },
    { title: 'Financial Modeling on Coursera', url: 'https://www.coursera.org/search?query=financial+modeling', kind: 'Paid' },
  ],
  'Accounting': [
    { title: 'Khan Academy Accounting', url: 'https://www.khanacademy.org/economics-finance-domain/core-finance/accounting-and-financial-statements', kind: 'Free' },
    { title: 'AICPA Resources', url: 'https://www.aicpa-cima.com/', kind: 'Docs' },
    { title: 'Accounting on Coursera', url: 'https://www.coursera.org/search?query=accounting', kind: 'Paid' },
  ],
  'Auditing': [
    { title: 'Auditing (Coursera)', url: 'https://www.coursera.org/learn/auditing', kind: 'Paid' },
    { title: 'AICPA Auditing', url: 'https://www.aicpa-cima.com/', kind: 'Docs' },
    { title: 'Auditing on YouTube', url: 'https://www.youtube.com/results?search_query=auditing+course', kind: 'Free' },
  ],
  'Forecasting': [
    { title: 'Investopedia Forecasting', url: 'https://www.investopedia.com/terms/f/forecasting.asp', kind: 'Docs' },
    { title: 'Business Forecasting (Coursera)', url: 'https://www.coursera.org/learn/business-forecasting', kind: 'Paid' },
    { title: 'Forecasting on YouTube', url: 'https://www.youtube.com/results?search_query=forecasting+course', kind: 'Free' },
  ],
  'Budgeting': [
    { title: 'Investopedia Budgeting', url: 'https://www.investopedia.com/terms/b/budget.asp', kind: 'Docs' },
    { title: 'Khan Academy', url: 'https://www.khanacademy.org/', kind: 'Free' },
    { title: 'Budgeting on Coursera', url: 'https://www.coursera.org/search?query=budgeting', kind: 'Paid' },
  ],
  'SAP': [
    { title: 'SAP Learning', url: 'https://learning.sap.com/', kind: 'Free' },
    { title: 'SAP Documentation', url: 'https://help.sap.com/', kind: 'Docs' },
    { title: 'SAP on Coursera', url: 'https://www.coursera.org/search?query=sap', kind: 'Paid' },
  ],
  'QuickBooks': [
    { title: 'QuickBooks Tutorials', url: 'https://quickbooks.intuit.com/learn-support/', kind: 'Docs' },
    { title: 'QuickBooks Training', url: 'https://quickbooks.intuit.com/tutorials/', kind: 'Free' },
    { title: 'QuickBooks on Coursera', url: 'https://www.coursera.org/search?query=quickbooks', kind: 'Paid' },
  ],
  // Marketing
  'SEO': [
    { title: "Google SEO Starter Guide", url: 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide', kind: 'Docs' },
    { title: 'Moz Beginner Guide to SEO', url: 'https://moz.com/beginners-guide-to-seo', kind: 'Free' },
    { title: 'SEO on Coursera', url: 'https://www.coursera.org/search?query=seo', kind: 'Paid' },
  ],
  'SEM': [
    { title: 'Google Ads Skillshop', url: 'https://skillshop.exceedlms.com/student/catalog', kind: 'Free' },
    { title: 'WordStream SEM Guide', url: 'https://www.wordstream.com/sem', kind: 'Docs' },
    { title: 'SEM on Coursera', url: 'https://www.coursera.org/search?query=sem', kind: 'Paid' },
  ],
  'Google Analytics': [
    { title: 'Google Analytics Academy', url: 'https://analytics.google.com/analytics/academy/', kind: 'Free' },
    { title: 'Google Analytics Help', url: 'https://support.google.com/analytics/', kind: 'Docs' },
    { title: 'Google Analytics on Coursera', url: 'https://www.coursera.org/search?query=google+analytics', kind: 'Paid' },
  ],
  'Content Writing': [
    { title: 'HubSpot Content Writing', url: 'https://blog.hubspot.com/marketing/content-writing', kind: 'Free' },
    { title: 'Content Writing (Coursera)', url: 'https://www.coursera.org/learn/content-writing', kind: 'Paid' },
    { title: 'Content Writing on YouTube', url: 'https://www.youtube.com/results?search_query=content+writing+course', kind: 'Free' },
  ],
  'Social Media': [
    { title: 'HubSpot Social Media Marketing', url: 'https://academy.hubspot.com/courses/social-media-marketing', kind: 'Free' },
    { title: 'Social Media on Coursera', url: 'https://www.coursera.org/search?query=social+media+marketing', kind: 'Paid' },
    { title: 'Social Media on YouTube', url: 'https://www.youtube.com/results?search_query=social+media+marketing+course', kind: 'Free' },
  ],
  'CRM': [
    { title: 'HubSpot CRM', url: 'https://www.hubspot.com/products/crm', kind: 'Docs' },
    { title: 'Salesforce Trailhead CRM Basics', url: 'https://trailhead.salesforce.com/content/learn/modules/crm-basics', kind: 'Free' },
    { title: 'CRM on Coursera', url: 'https://www.coursera.org/search?query=crm', kind: 'Paid' },
  ],
  'HubSpot': [
    { title: 'HubSpot Academy', url: 'https://academy.hubspot.com/', kind: 'Free' },
    { title: 'HubSpot Documentation', url: 'https://knowledge.hubspot.com/', kind: 'Docs' },
    { title: 'HubSpot on Coursera', url: 'https://www.coursera.org/search?query=hubspot', kind: 'Paid' },
  ],
  'Salesforce': [
    { title: 'Salesforce Trailhead', url: 'https://trailhead.salesforce.com/', kind: 'Free' },
    { title: 'Salesforce Developer Docs', url: 'https://developer.salesforce.com/docs', kind: 'Docs' },
    { title: 'Salesforce on Coursera', url: 'https://www.coursera.org/search?query=salesforce', kind: 'Paid' },
  ],
  'Copywriting': [
    { title: 'Copyblogger', url: 'https://copyblogger.com/', kind: 'Free' },
    { title: 'Copywriting (Coursera)', url: 'https://www.coursera.org/learn/copywriting', kind: 'Paid' },
    { title: 'Copywriting on YouTube', url: 'https://www.youtube.com/results?search_query=copywriting+course', kind: 'Free' },
  ],
  // Design
  'Figma': [
    { title: 'Figma Learn', url: 'https://help.figma.com/hc/en-us/categories/360002051613-Figma-Design', kind: 'Docs' },
    { title: 'Figma Resource Library', url: 'https://www.figma.com/resource-library/', kind: 'Free' },
    { title: 'Figma on Coursera', url: 'https://www.coursera.org/search?query=figma', kind: 'Paid' },
  ],
  'Adobe Photoshop': [
    { title: 'Adobe Photoshop Tutorials', url: 'https://helpx.adobe.com/photoshop/tutorials.html', kind: 'Free' },
    { title: 'Photoshop User Guide', url: 'https://helpx.adobe.com/photoshop/user-guide.html', kind: 'Docs' },
    { title: 'Photoshop on Coursera', url: 'https://www.coursera.org/search?query=photoshop', kind: 'Paid' },
  ],
  'Illustrator': [
    { title: 'Adobe Illustrator Tutorials', url: 'https://helpx.adobe.com/illustrator/tutorials.html', kind: 'Free' },
    { title: 'Illustrator User Guide', url: 'https://helpx.adobe.com/illustrator/user-guide.html', kind: 'Docs' },
    { title: 'Illustrator on Coursera', url: 'https://www.coursera.org/search?query=illustrator', kind: 'Paid' },
  ],
  'InDesign': [
    { title: 'Adobe InDesign Tutorials', url: 'https://helpx.adobe.com/indesign/tutorials.html', kind: 'Free' },
    { title: 'InDesign User Guide', url: 'https://helpx.adobe.com/indesign/user-guide.html', kind: 'Docs' },
    { title: 'InDesign on Coursera', url: 'https://www.coursera.org/search?query=indesign', kind: 'Paid' },
  ],
  'UI/UX': [
    { title: 'Google UX Design (Coursera)', url: 'https://www.coursera.org/professional-certificates/google-ux-design', kind: 'Paid' },
    { title: 'Nielsen Norman Group Articles', url: 'https://www.nngroup.com/articles/', kind: 'Docs' },
    { title: 'Interaction Design Foundation', url: 'https://www.interaction-design.org/', kind: 'Paid' },
  ],
  'Wireframing': [
    { title: 'Figma Wireframing', url: 'https://www.figma.com/resource-library/wireframing/', kind: 'Free' },
    { title: 'Wireframing Guide (NN/g)', url: 'https://www.nngroup.com/articles/wireframes/', kind: 'Docs' },
    { title: 'Wireframing on Coursera', url: 'https://www.coursera.org/search?query=wireframing', kind: 'Paid' },
  ],
  'Prototyping': [
    { title: 'Figma Resource Library', url: 'https://www.figma.com/resource-library/', kind: 'Free' },
    { title: 'Prototyping (NN/g)', url: 'https://www.nngroup.com/articles/prototyping/', kind: 'Docs' },
    { title: 'Prototyping on Coursera', url: 'https://www.coursera.org/search?query=prototyping', kind: 'Paid' },
  ],
  'Typography': [
    { title: 'Google Fonts Knowledge', url: 'https://fonts.google.com/knowledge', kind: 'Free' },
    { title: 'Practical Typography', url: 'https://practicaltypography.com/', kind: 'Docs' },
    { title: 'Typography on Coursera', url: 'https://www.coursera.org/search?query=typography', kind: 'Paid' },
  ],
  // Healthcare
  'Patient Care': [
    { title: 'Open RN Nursing Fundamentals', url: 'https://wtcs.pressbooks.pub/nursingfundamentals/', kind: 'Free' },
    { title: 'WHO Health Topics', url: 'https://www.who.int/health-topics', kind: 'Docs' },
    { title: 'Patient Care on Coursera', url: 'https://www.coursera.org/search?query=patient+care', kind: 'Paid' },
  ],
  'Clinical Documentation': [
    { title: 'Open RN Nursing Fundamentals', url: 'https://wtcs.pressbooks.pub/nursingfundamentals/', kind: 'Free' },
    { title: 'AAFP Clinical Docs', url: 'https://www.aafp.org/', kind: 'Docs' },
    { title: 'Clinical Documentation on Coursera', url: 'https://www.coursera.org/search?query=clinical+documentation', kind: 'Paid' },
  ],
  'EMR': [
    { title: 'HealthIT.gov Basics', url: 'https://www.healthit.gov/topic/health-it-and-health-information-exchange-basics', kind: 'Docs' },
    { title: 'EMR on Coursera', url: 'https://www.coursera.org/search?query=emr+electronic+medical+records', kind: 'Paid' },
    { title: 'EMR on YouTube', url: 'https://www.youtube.com/results?search_query=emr+training', kind: 'Free' },
  ],
  'HIPAA': [
    { title: 'HHS HIPAA for Professionals', url: 'https://www.hhs.gov/hipaa/for-professionals/privacy/index.html', kind: 'Docs' },
    { title: 'HHS HIPAA Training', url: 'https://www.hhs.gov/hipaa/index.html', kind: 'Free' },
    { title: 'HIPAA on Coursera', url: 'https://www.coursera.org/search?query=hipaa', kind: 'Paid' },
  ],
  'BLS': [
    { title: 'American Heart Association CPR', url: 'https://cpr.heart.org/en/cpr-courses-and-kits/', kind: 'Paid' },
    { title: 'Red Cross Classes', url: 'https://www.redcross.org/take-a-class', kind: 'Paid' },
    { title: 'BLS on YouTube', url: 'https://www.youtube.com/results?search_query=bls+certification', kind: 'Free' },
  ],
  'ACLS': [
    { title: 'AHA ACLS', url: 'https://cpr.heart.org/en/cpr-courses-and-kits/advanced-cardiovascular-life-support', kind: 'Paid' },
    { title: 'ACLS on YouTube', url: 'https://www.youtube.com/results?search_query=acls+training', kind: 'Free' },
    { title: 'ACLS on Coursera', url: 'https://www.coursera.org/search?query=acls', kind: 'Paid' },
  ],
  'Medical Coding': [
    { title: 'AAPC', url: 'https://www.aapc.com/', kind: 'Paid' },
    { title: 'CMS', url: 'https://www.cms.gov/', kind: 'Docs' },
    { title: 'Medical Coding on Coursera', url: 'https://www.coursera.org/search?query=medical+coding', kind: 'Paid' },
  ],
  'Phlebotomy': [
    { title: 'NHA', url: 'https://www.nhanow.com/', kind: 'Paid' },
    { title: 'MedlinePlus Phlebotomy', url: 'https://medlineplus.gov/', kind: 'Docs' },
    { title: 'Phlebotomy on YouTube', url: 'https://www.youtube.com/results?search_query=phlebotomy+training', kind: 'Free' },
  ],
  // Education
  'Curriculum Design': [
    { title: 'Cult of Pedagogy', url: 'https://www.cultofpedagogy.com/', kind: 'Free' },
    { title: 'ASCD', url: 'https://www.ascd.org/', kind: 'Paid' },
    { title: 'Curriculum Design on Coursera', url: 'https://www.coursera.org/search?query=curriculum+design', kind: 'Paid' },
  ],
  'Lesson Planning': [
    { title: 'Edutopia', url: 'https://www.edutopia.org/', kind: 'Free' },
    { title: 'Teaching Channel', url: 'https://www.teachingchannel.com/', kind: 'Free' },
    { title: 'Lesson Planning on Coursera', url: 'https://www.coursera.org/search?query=lesson+planning', kind: 'Paid' },
  ],
  'Classroom Management': [
    { title: 'Edutopia Classroom Management', url: 'https://www.edutopia.org/topic/classroom-management/', kind: 'Free' },
    { title: 'Cult of Pedagogy', url: 'https://www.cultofpedagogy.com/', kind: 'Free' },
    { title: 'Classroom Management on Coursera', url: 'https://www.coursera.org/search?query=classroom+management', kind: 'Paid' },
  ],
  'Research': [
    { title: 'Understanding Research Methods (Coursera)', url: 'https://www.coursera.org/learn/research-methods', kind: 'Paid' },
    { title: 'Research Methods on YouTube', url: 'https://www.youtube.com/results?search_query=research+methods+course', kind: 'Free' },
    { title: 'Google Scholar', url: 'https://scholar.google.com/', kind: 'Docs' },
  ],
  'Academic Writing': [
    { title: 'Purdue OWL', url: 'https://owl.purdue.edu/', kind: 'Free' },
    { title: 'Academic Writing (Coursera)', url: 'https://www.coursera.org/learn/academic-writing', kind: 'Paid' },
    { title: 'Academic Writing on YouTube', url: 'https://www.youtube.com/results?search_query=academic+writing+course', kind: 'Free' },
  ],
  'Tutoring': [
    { title: 'Khan Academy', url: 'https://www.khanacademy.org/', kind: 'Free' },
    { title: 'National Tutoring Association', url: 'https://www.ntatutor.com/', kind: 'Paid' },
    { title: 'Tutoring on YouTube', url: 'https://www.youtube.com/results?search_query=tutoring+skills', kind: 'Free' },
  ],
  // Hospitality / Retail
  'Customer Service': [
    { title: 'HubSpot Customer Service', url: 'https://academy.hubspot.com/courses/customer-service', kind: 'Free' },
    { title: 'Customer Service (Coursera)', url: 'https://www.coursera.org/learn/customer-service', kind: 'Paid' },
    { title: 'Customer Service on YouTube', url: 'https://www.youtube.com/results?search_query=customer+service+training', kind: 'Free' },
  ],
  'Inventory Management': [
    { title: 'Investopedia Inventory Management', url: 'https://www.investopedia.com/terms/i/inventory-management.asp', kind: 'Docs' },
    { title: 'Supply Chain (Coursera)', url: 'https://www.coursera.org/learn/supply-chain-management', kind: 'Paid' },
    { title: 'Inventory Management on YouTube', url: 'https://www.youtube.com/results?search_query=inventory+management+course', kind: 'Free' },
  ],
  'POS Systems': [
    { title: 'Toast POS Resources', url: 'https://pos.toasttab.com/', kind: 'Docs' },
    { title: 'Square POS', url: 'https://squareup.com/us/en/point-of-sale', kind: 'Docs' },
    { title: 'POS Systems on YouTube', url: 'https://www.youtube.com/results?search_query=pos+system+training', kind: 'Free' },
  ],
  'Merchandising': [
    { title: 'Retail Dogma', url: 'https://www.retaildogma.com/', kind: 'Free' },
    { title: 'Investopedia Merchandising', url: 'https://www.investopedia.com/terms/m/merchandising.asp', kind: 'Docs' },
    { title: 'Merchandising on Coursera', url: 'https://www.coursera.org/search?query=merchandising', kind: 'Paid' },
  ],
  'Team Leadership': [
    { title: 'Leading Teams (Coursera)', url: 'https://www.coursera.org/learn/leading-teams', kind: 'Paid' },
    { title: 'Mind Tools Leadership', url: 'https://www.mindtools.com/', kind: 'Free' },
    { title: 'Team Leadership on YouTube', url: 'https://www.youtube.com/results?search_query=team+leadership+course', kind: 'Free' },
  ],
  'Scheduling': [
    { title: 'When I Work Blog', url: 'https://wheniwork.com/blog/', kind: 'Free' },
    { title: 'Mind Tools Time Management', url: 'https://www.mindtools.com/', kind: 'Docs' },
    { title: 'Scheduling on Coursera', url: 'https://www.coursera.org/search?query=employee+scheduling', kind: 'Paid' },
  ],
  // Universal
  'Communication': [
    { title: 'Communication Skills (Coursera)', url: 'https://www.coursera.org/learn/communication-skills', kind: 'Paid' },
    { title: 'Mind Tools Communication', url: 'https://www.mindtools.com/', kind: 'Free' },
    { title: 'Communication on YouTube', url: 'https://www.youtube.com/results?search_query=communication+skills+course', kind: 'Free' },
  ],
  'Leadership': [
    { title: 'Leading People (Coursera)', url: 'https://www.coursera.org/learn/leading-people', kind: 'Paid' },
    { title: 'Mind Tools Leadership', url: 'https://www.mindtools.com/', kind: 'Free' },
    { title: 'Leadership on YouTube', url: 'https://www.youtube.com/results?search_query=leadership+course', kind: 'Free' },
  ],
  'Problem Solving': [
    { title: 'Problem Solving (Coursera)', url: 'https://www.coursera.org/learn/problem-solving', kind: 'Paid' },
    { title: 'Mind Tools Problem Solving', url: 'https://www.mindtools.com/', kind: 'Free' },
    { title: 'Problem Solving on YouTube', url: 'https://www.youtube.com/results?search_query=problem+solving+course', kind: 'Free' },
  ],
  'Project Management': [
    { title: 'Google Project Management (Coursera)', url: 'https://www.coursera.org/professional-certificates/google-project-management', kind: 'Paid' },
    { title: 'PMI', url: 'https://www.pmi.org/', kind: 'Docs' },
    { title: 'Project Management on YouTube', url: 'https://www.youtube.com/results?search_query=project+management+course', kind: 'Free' },
  ],
  'Data Analysis': [
    { title: 'Google Data Analytics (Coursera)', url: 'https://www.coursera.org/professional-certificates/google-data-analytics', kind: 'Paid' },
    { title: 'Khan Academy Statistics', url: 'https://www.khanacademy.org/math/statistics-probability', kind: 'Free' },
    { title: 'Data Analysis on YouTube', url: 'https://www.youtube.com/results?search_query=data+analysis+course', kind: 'Free' },
  ],
  'Presentation': [
    { title: 'Public Speaking (Coursera)', url: 'https://www.coursera.org/learn/public-speaking', kind: 'Paid' },
    { title: 'TED Talks', url: 'https://www.ted.com/talks', kind: 'Free' },
    { title: 'Presentation Skills on YouTube', url: 'https://www.youtube.com/results?search_query=presentation+skills+course', kind: 'Free' },
  ],
  'Negotiation': [
    { title: 'Successful Negotiation (Coursera)', url: 'https://www.coursera.org/learn/negotiation-skills', kind: 'Paid' },
    { title: 'Harvard PON', url: 'https://www.pon.harvard.edu/', kind: 'Docs' },
    { title: 'Negotiation on YouTube', url: 'https://www.youtube.com/results?search_query=negotiation+skills+course', kind: 'Free' },
  ],
};

export function getLearningResources(skill: string): LearningResource[] {
  const curated = MAP[skill];
  if (curated && curated.length) return curated;
  return GENERIC(skill);
}