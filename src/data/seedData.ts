import {
  AppSettings,
  BaselineMetricOffsets,
  Client,
  DEFAULT_SERVICE_TYPES,
  DocumentItem,
  FollowUp,
  MessageTemplate,
  NotificationItem,
  TeamMember,
} from '../types/crm';

export const DEMO_REFERENCE_DATE = '2026-12-04';

export const INITIAL_TEAM: TeamMember[] = [
  {
    id: 'tm-1',
    name: 'Elena Vance',
    role: 'Principal Migration Advisor',
    email: 'elena.vance@clientchase.example',
    specialty: 'Skilled Migration & PR',
    active: true,
  },
  {
    id: 'tm-2',
    name: 'Marcus Thorne',
    role: 'Senior Education Consultant',
    email: 'marcus.thorne@clientchase.example',
    specialty: 'Student Visas & Admissions',
    active: true,
  },
  {
    id: 'tm-3',
    name: 'Priya Nair',
    role: 'Corporate Visa Specialist',
    email: 'priya.nair@clientchase.example',
    specialty: 'Work Permits & Business Visas',
    active: true,
  },
  {
    id: 'tm-4',
    name: 'David Okafor',
    role: 'Client Case Coordinator',
    email: 'david.okafor@clientchase.example',
    specialty: 'Partner & Family Sponsorship',
    active: true,
  },
];

export const INITIAL_CLIENTS: Client[] = [
  {
    id: 'cl-101',
    fullName: 'Aarav Mehta',
    email: 'aarav.mehta@example.com',
    phone: '+61 412 384 910',
    serviceType: 'Skilled Migration',
    assignedConsultant: 'Elena Vance',
    status: 'Documents Pending',
    dateAdded: '2026-12-03',
    targetCountry: 'Australia',
    notes: 'Software engineer aiming for subclass 189; awaiting employment verification letter.',
  },
  {
    id: 'cl-102',
    fullName: 'Sofia Martinez',
    email: 'sofia.martinez@example.com',
    phone: '+1 416 555 0148',
    serviceType: 'Student Visa',
    assignedConsultant: 'Marcus Thorne',
    status: 'Consultation Scheduled',
    dateAdded: '2026-12-02',
    targetCountry: 'Canada',
    notes: 'Admitted to University of Toronto MSc Data Science. Reviewing GIC and study permit timeline.',
  },
  {
    id: 'cl-103',
    fullName: 'Liam O’Connor',
    email: 'liam.oconnor@example.com',
    phone: '+44 7700 900412',
    serviceType: 'Work Permit',
    assignedConsultant: 'Priya Nair',
    status: 'Application Submitted',
    dateAdded: '2026-11-28',
    targetCountry: 'United Kingdom',
    notes: 'Skilled Worker sponsorship certificate issued; biometrics completed.',
  },
  {
    id: 'cl-104',
    fullName: 'Mei-Ling Chen',
    email: 'meiling.chen@example.com',
    phone: '+65 9123 4820',
    serviceType: 'Permanent Residency',
    assignedConsultant: 'Elena Vance',
    status: 'Awaiting Decision',
    dateAdded: '2026-11-19',
    targetCountry: 'Canada',
    notes: 'Express Entry ITA submitted on Nov 21. Medicals passed.',
  },
  {
    id: 'cl-105',
    fullName: 'Daniel Kowalski',
    email: 'daniel.kowalski@example.com',
    phone: '+49 170 555 2914',
    serviceType: 'Business Innovation',
    assignedConsultant: 'Priya Nair',
    status: 'Assessment Positive',
    dateAdded: '2026-12-01',
    targetCountry: 'Germany',
    notes: 'Meets EU Blue Card and startup founders criteria. Preparing retainer agreement.',
  },
  {
    id: 'cl-106',
    fullName: 'Nadia Al-Mansoor',
    email: 'nadia.almansoor@example.com',
    phone: '+971 50 555 0193',
    serviceType: 'Student Visa',
    assignedConsultant: 'Marcus Thorne',
    status: 'New Lead',
    dateAdded: '2026-12-04',
    targetCountry: 'Australia',
    notes: 'Interested in Fall 2027 MBA programs in Melbourne and Sydney.',
  },
  {
    id: 'cl-107',
    fullName: 'Mateo Silva',
    email: 'mateo.silva@example.com',
    phone: '+55 11 98765 4321',
    serviceType: 'Partner / Family Visa',
    assignedConsultant: 'David Okafor',
    status: 'Documentation in Progress',
    dateAdded: '2026-11-25',
    targetCountry: 'Australia',
    notes: 'Compiling relationship timeline statements and joint lease records.',
  },
  {
    id: 'cl-108',
    fullName: 'Hannah Lindqvist',
    email: 'hannah.lindqvist@example.com',
    phone: '+46 70 123 4589',
    serviceType: 'Work Permit',
    assignedConsultant: 'Priya Nair',
    status: 'Agreement Pending',
    dateAdded: '2026-11-30',
    targetCountry: 'United States',
    notes: 'L-1A intra-company transfer assessment approved; waiting on signed engagement letter.',
  },
  {
    id: 'cl-109',
    fullName: 'Tariq Hassan',
    email: 'tariq.hassan@example.com',
    phone: '+44 7700 900765',
    serviceType: 'Skilled Migration',
    assignedConsultant: 'Elena Vance',
    status: 'Initial Assessment',
    dateAdded: '2026-12-03',
    targetCountry: 'New Zealand',
    notes: 'Civil engineer with 7 years experience; verifying Washington Accord degree.',
  },
  {
    id: 'cl-110',
    fullName: 'Chloe Dubois',
    email: 'chloe.dubois@example.com',
    phone: '+33 6 12 34 56 78',
    serviceType: 'Student Visa',
    assignedConsultant: 'Marcus Thorne',
    status: 'Completed',
    dateAdded: '2026-10-14',
    targetCountry: 'Canada',
    notes: 'Study permit approved for 24 months; pre-departure briefing complete.',
  },
  {
    id: 'cl-111',
    fullName: 'Vikram Patel',
    email: 'vikram.patel@example.com',
    phone: '+91 98201 55412',
    serviceType: 'Visitor Visa',
    assignedConsultant: 'David Okafor',
    status: 'New Lead',
    dateAdded: '2026-12-04',
    targetCountry: 'United Kingdom',
    notes: 'Visiting daughter in London for graduation ceremony.',
  },
  {
    id: 'cl-112',
    fullName: 'Yuki Takahashi',
    email: 'yuki.takahashi@example.com',
    phone: '+81 90 4412 8890',
    serviceType: 'Work Permit',
    assignedConsultant: 'Priya Nair',
    status: 'Documentation in Progress',
    dateAdded: '2026-11-22',
    targetCountry: 'Canada',
    notes: 'LMIA exempt intra-company transfer dossier under final review.',
  },
  {
    id: 'cl-113',
    fullName: 'Grace Mensah',
    email: 'grace.mensah@example.com',
    phone: '+233 24 555 0182',
    serviceType: 'Partner / Family Visa',
    assignedConsultant: 'David Okafor',
    status: 'Documents Pending',
    dateAdded: '2026-11-27',
    targetCountry: 'United Kingdom',
    notes: 'Waiting on updated bank statements and TB test certificate.',
  },
  {
    id: 'cl-114',
    fullName: 'Lucas Fernandez',
    email: 'lucas.fernandez@example.com',
    phone: '+34 612 555 901',
    serviceType: 'Skilled Migration',
    assignedConsultant: 'Elena Vance',
    status: 'Completed',
    dateAdded: '2026-10-08',
    targetCountry: 'Australia',
    notes: 'Subclass 190 Permanent Residency grant received.',
  },
  {
    id: 'cl-115',
    fullName: 'Amira Benali',
    email: 'amira.benali@example.com',
    phone: '+212 661 550 234',
    serviceType: 'Student Visa',
    assignedConsultant: 'Marcus Thorne',
    status: 'Assessment Positive',
    dateAdded: '2026-12-01',
    targetCountry: 'Germany',
    notes: 'Strong GPA and TestDaF score; ready to schedule university selection call.',
  },
  {
    id: 'cl-116',
    fullName: 'Rohan Deshmukh',
    email: 'rohan.deshmukh@example.com',
    phone: '+91 98450 22319',
    serviceType: 'Permanent Residency',
    assignedConsultant: 'Elena Vance',
    status: 'Consultation Scheduled',
    dateAdded: '2026-12-02',
    targetCountry: 'Australia',
    notes: 'Reviewing ACS skills assessment outcome and points breakdown.',
  },
  {
    id: 'cl-117',
    fullName: 'Sienna Brooks',
    email: 'sienna.brooks@example.com',
    phone: '+1 647 555 0137',
    serviceType: 'Visitor Visa',
    assignedConsultant: 'David Okafor',
    status: 'Rejected / Closed',
    dateAdded: '2026-11-10',
    targetCountry: 'United States',
    notes: 'Client postponed travel plans until mid-2027.',
  },
  {
    id: 'cl-118',
    fullName: 'Noah Lindholm',
    email: 'noah.lindholm@example.com',
    phone: '+45 20 55 81 40',
    serviceType: 'Skilled Migration',
    assignedConsultant: 'Elena Vance',
    status: 'New Lead',
    dateAdded: '2026-12-04',
    targetCountry: 'Canada',
    notes: 'Requested CRS score calculation and French language bonus review.',
  },
];

// Baseline offsets calibrate the live seed state to exact demo KPI numbers:
// Total Clients: 128, New Leads: 24, Active Applications: 36,
// Follow-ups Due: 8, Pending Documents: 16, Completed Cases: 42
export const BASELINE_METRIC_OFFSETS: BaselineMetricOffsets = {
  totalClientsOffset: 110,
  newLeadsOffset: 21,
  activeApplicationsOffset: 24,
  followUpsDueOffset: 0,
  pendingDocumentsOffset: 0,
  completedCasesOffset: 40,
  lostLeadsOffset: 13,
  followUpsCompletedOffset: 60,
  monthlyNewLeadsOffset: 10,
};

export const INITIAL_FOLLOWUPS: FollowUp[] = [
  // Overdue (3)
  {
    id: 'fu-201',
    clientId: 'cl-101',
    title: 'Chase signed employment reference letter',
    dueDate: '2026-12-01',
    dueTime: '10:00',
    type: 'Email',
    assignedTo: 'Elena Vance',
    completed: false,
    notes: 'Client needs HR stamp on previous employer letter for ACS assessment.',
  },
  {
    id: 'fu-202',
    clientId: 'cl-113',
    title: 'Confirm TB test appointment & bank statements',
    dueDate: '2026-12-02',
    dueTime: '14:30',
    type: 'WhatsApp',
    assignedTo: 'David Okafor',
    completed: false,
    notes: 'Check if 28-day savings statement is ready.',
  },
  {
    id: 'fu-203',
    clientId: 'cl-108',
    title: 'Follow up on signed retainer agreement',
    dueDate: '2026-12-03',
    dueTime: '16:00',
    type: 'Phone Call',
    assignedTo: 'Priya Nair',
    completed: false,
    notes: 'Sent DocuSign link on Nov 30.',
  },
  // Today (5) -> 3 Overdue + 5 Today = 8 Follow-ups Due
  {
    id: 'fu-204',
    clientId: 'cl-102',
    title: 'Study permit strategy consultation',
    dueDate: '2026-12-04',
    dueTime: '11:00',
    type: 'Video Consultation',
    assignedTo: 'Marcus Thorne',
    completed: false,
    notes: 'Review GIC funding proof and SOP draft.',
  },
  {
    id: 'fu-205',
    clientId: 'cl-106',
    title: 'Initial discovery call for Melbourne MBA',
    dueDate: '2026-12-04',
    dueTime: '13:30',
    type: 'Phone Call',
    assignedTo: 'Marcus Thorne',
    completed: false,
    notes: 'Verify IELTS/PTE timeline and scholarship eligibility.',
  },
  {
    id: 'fu-206',
    clientId: 'cl-109',
    title: 'Verify Washington Accord engineering qualification',
    dueDate: '2026-12-04',
    dueTime: '15:00',
    type: 'Email',
    assignedTo: 'Elena Vance',
    completed: false,
    notes: 'Send NZQA assessment checklist if university is not exempt.',
  },
  {
    id: 'fu-207',
    clientId: 'cl-111',
    title: 'Send UK visitor visa document checklist',
    dueDate: '2026-12-04',
    dueTime: '16:30',
    type: 'Email',
    assignedTo: 'David Okafor',
    completed: false,
    notes: 'Include university invitation letter template.',
  },
  {
    id: 'fu-208',
    clientId: 'cl-118',
    title: 'CRS score assessment & initial call',
    dueDate: '2026-12-04',
    dueTime: '17:15',
    type: 'Video Consultation',
    assignedTo: 'Elena Vance',
    completed: false,
    notes: 'Walk through Express Entry vs PNP options.',
  },
  // Upcoming (4)
  {
    id: 'fu-209',
    clientId: 'cl-105',
    title: 'Send EU Blue Card retainer & fee schedule',
    dueDate: '2026-12-05',
    dueTime: '10:30',
    type: 'Email',
    assignedTo: 'Priya Nair',
    completed: false,
    notes: 'Include Berlin relocation timeline.',
  },
  {
    id: 'fu-210',
    clientId: 'cl-116',
    title: 'Review ACS skills assessment outcome',
    dueDate: '2026-12-06',
    dueTime: '11:00',
    type: 'Video Consultation',
    assignedTo: 'Elena Vance',
    completed: false,
    notes: 'Prepare EOI submission draft.',
  },
  {
    id: 'fu-211',
    clientId: 'cl-107',
    title: 'Audit partner visa statutory declarations',
    dueDate: '2026-12-08',
    dueTime: '14:00',
    type: 'Phone Call',
    assignedTo: 'David Okafor',
    completed: false,
    notes: 'Check Form 888 witness signatures.',
  },
  {
    id: 'fu-212',
    clientId: 'cl-112',
    title: 'Final submission sign-off with employer HR',
    dueDate: '2026-12-10',
    dueTime: '09:30',
    type: 'Video Consultation',
    assignedTo: 'Priya Nair',
    completed: false,
    notes: 'Confirm support letter dates match LMIA-exempt offer.',
  },
  // Completed (4)
  {
    id: 'fu-213',
    clientId: 'cl-103',
    title: 'Biometrics appointment confirmation',
    dueDate: '2026-11-29',
    dueTime: '10:00',
    type: 'Email',
    assignedTo: 'Priya Nair',
    completed: true,
    completedAt: '2026-11-29',
    notes: 'Uploaded VFS receipt to portal.',
  },
  {
    id: 'fu-214',
    clientId: 'cl-104',
    title: 'Share Express Entry AOR confirmation',
    dueDate: '2026-11-24',
    dueTime: '15:00',
    type: 'Email',
    assignedTo: 'Elena Vance',
    completed: true,
    completedAt: '2026-11-24',
    notes: 'Client acknowledged IRCC AOR.',
  },
  {
    id: 'fu-215',
    clientId: 'cl-110',
    title: 'Pre-departure orientation call',
    dueDate: '2026-11-20',
    dueTime: '11:30',
    type: 'Video Consultation',
    assignedTo: 'Marcus Thorne',
    completed: true,
    completedAt: '2026-11-20',
    notes: 'Covered SIN application and study permit port-of-entry tips.',
  },
  {
    id: 'fu-216',
    clientId: 'cl-114',
    title: 'Deliver PR grant notice & welcome pack',
    dueDate: '2026-11-18',
    dueTime: '16:00',
    type: 'Phone Call',
    assignedTo: 'Elena Vance',
    completed: true,
    completedAt: '2026-11-18',
    notes: 'Case closed successfully.',
  },
];

// Exactly 16 items in Pending statuses (Not Requested / Requested / Rejected)
// so Pending Documents KPI starts at exact 16 and updates live!
export const INITIAL_DOCUMENTS: DocumentItem[] = [
  // cl-101 Aarav Mehta (2 pending, 2 received/approved)
  { id: 'doc-301', clientId: 'cl-101', name: 'Valid Passport Copy', status: 'Approved', updatedAt: '2026-11-29' },
  { id: 'doc-302', clientId: 'cl-101', name: 'IELTS Academic / PTE Score', status: 'Received', updatedAt: '2026-12-01' },
  { id: 'doc-303', clientId: 'cl-101', name: 'Employment Reference Letter', status: 'Requested', updatedAt: '2026-12-02' },
  { id: 'doc-304', clientId: 'cl-101', name: 'Police Clearance Certificate', status: 'Not Requested', updatedAt: '2026-12-02' },

  // cl-102 Sofia Martinez (2 pending, 2 received/under review)
  { id: 'doc-305', clientId: 'cl-102', name: 'University Offer Letter', status: 'Approved', updatedAt: '2026-11-30' },
  { id: 'doc-306', clientId: 'cl-102', name: 'Academic Transcripts', status: 'Under Review', updatedAt: '2026-12-02' },
  { id: 'doc-307', clientId: 'cl-102', name: 'GIC Financial Proof', status: 'Requested', updatedAt: '2026-12-03' },
  { id: 'doc-308', clientId: 'cl-102', name: 'Statement of Purpose', status: 'Rejected', updatedAt: '2026-12-03', notes: 'Needs stronger career progression link.' },

  // cl-103 Liam O'Connor (0 pending, 3 approved)
  { id: 'doc-309', clientId: 'cl-103', name: 'Certificate of Sponsorship (CoS)', status: 'Approved', updatedAt: '2026-11-25' },
  { id: 'doc-310', clientId: 'cl-103', name: 'Valid Passport Copy', status: 'Approved', updatedAt: '2026-11-24' },
  { id: 'doc-311', clientId: 'cl-103', name: 'Biometric Enrolment Receipt', status: 'Approved', updatedAt: '2026-11-29' },

  // cl-104 Mei-Ling Chen (0 pending, 4 approved)
  { id: 'doc-312', clientId: 'cl-104', name: 'ECA Degree Equivalency', status: 'Approved', updatedAt: '2026-11-15' },
  { id: 'doc-313', clientId: 'cl-104', name: 'Police Clearance Certificate', status: 'Approved', updatedAt: '2026-11-17' },
  { id: 'doc-314', clientId: 'cl-104', name: 'Medical Exam Confirmation', status: 'Approved', updatedAt: '2026-11-20' },
  { id: 'doc-315', clientId: 'cl-104', name: 'Proof of Settlement Funds', status: 'Approved', updatedAt: '2026-11-18' },

  // cl-105 Daniel Kowalski (2 pending, 1 received)
  { id: 'doc-316', clientId: 'cl-105', name: 'University Degree Certificate', status: 'Received', updatedAt: '2026-12-01' },
  { id: 'doc-317', clientId: 'cl-105', name: 'Signed Employment Contract', status: 'Requested', updatedAt: '2026-12-02' },
  { id: 'doc-318', clientId: 'cl-105', name: 'Health Insurance Policy', status: 'Not Requested', updatedAt: '2026-12-02' },

  // cl-107 Mateo Silva (2 pending, 2 received/under review)
  { id: 'doc-319', clientId: 'cl-107', name: 'Marriage / Partnership Certificate', status: 'Approved', updatedAt: '2026-11-26' },
  { id: 'doc-320', clientId: 'cl-107', name: 'Joint Financial & Lease Statements', status: 'Under Review', updatedAt: '2026-12-01' },
  { id: 'doc-321', clientId: 'cl-107', name: 'Form 888 Witness Declarations', status: 'Requested', updatedAt: '2026-12-02' },
  { id: 'doc-322', clientId: 'cl-107', name: 'Sponsor Police Clearance', status: 'Not Requested', updatedAt: '2026-12-02' },

  // cl-108 Hannah Lindqvist (2 pending, 1 received)
  { id: 'doc-323', clientId: 'cl-108', name: 'Signed Retainer Agreement', status: 'Requested', updatedAt: '2026-11-30' },
  { id: 'doc-324', clientId: 'cl-108', name: 'Corporate Organizational Chart', status: 'Received', updatedAt: '2026-12-01' },
  { id: 'doc-325', clientId: 'cl-108', name: 'US Petition Support Letter', status: 'Not Requested', updatedAt: '2026-12-01' },

  // cl-109 Tariq Hassan (2 pending, 1 received)
  { id: 'doc-326', clientId: 'cl-109', name: 'Bachelor of Civil Engineering Transcript', status: 'Received', updatedAt: '2026-12-03' },
  { id: 'doc-327', clientId: 'cl-109', name: 'Valid Passport Copy', status: 'Requested', updatedAt: '2026-12-03' },
  { id: 'doc-328', clientId: 'cl-109', name: 'CV & Project Portfolio', status: 'Not Requested', updatedAt: '2026-12-03' },

  // cl-112 Yuki Takahashi (1 pending, 2 approved)
  { id: 'doc-329', clientId: 'cl-112', name: 'Valid Passport Copy', status: 'Approved', updatedAt: '2026-11-23' },
  { id: 'doc-330', clientId: 'cl-112', name: 'Employer Support Letter', status: 'Under Review', updatedAt: '2026-12-02' },
  { id: 'doc-331', clientId: 'cl-112', name: 'Pay Stubs (Last 12 Months)', status: 'Requested', updatedAt: '2026-12-03' },

  // cl-113 Grace Mensah (3 pending, 1 approved)
  { id: 'doc-332', clientId: 'cl-113', name: 'Valid Passport Copy', status: 'Approved', updatedAt: '2026-11-27' },
  { id: 'doc-333', clientId: 'cl-113', name: '28-Day Bank Statements', status: 'Rejected', updatedAt: '2026-12-01', notes: 'Statement date older than 31 days.' },
  { id: 'doc-334', clientId: 'cl-113', name: 'TB Test Certificate', status: 'Requested', updatedAt: '2026-11-28' },
  { id: 'doc-335', clientId: 'cl-113', name: 'Accommodation Proof', status: 'Not Requested', updatedAt: '2026-11-28' },
];

export const INITIAL_TEMPLATES: MessageTemplate[] = [
  {
    id: 'tpl-1',
    name: 'Initial Follow-up',
    category: 'Initial Follow-up',
    subject: 'Next steps for your {{service_type}} inquiry — {{target_country}}',
    body: `Hi {{first_name}},

Thank you for reaching out regarding your {{service_type}} plans for {{target_country}}. I have reviewed your initial details and would love to schedule a brief assessment call to walk through your eligibility, expected timeline, and required documentation.

Would you be available for a 20-minute call this week? Feel free to reply with two time windows that work best for you.

Warm regards,
{{consultant_name}}
Senior Advisory Team`,
    updatedAt: '2026-11-28',
  },
  {
    id: 'tpl-2',
    name: 'Document Reminder',
    category: 'Document Reminder',
    subject: 'Action required: Remaining documents for your {{service_type}} file',
    body: `Hi {{first_name}},

Hope your week is going well. To keep your {{service_type}} application moving forward smoothly, we still need the following item(s) on file:

Pending documents: {{missing_documents}}

Please upload clear PDF or high-resolution scans at your earliest convenience so we can complete our compliance review before submission.

Best regards,
{{consultant_name}}`,
    updatedAt: '2026-12-01',
  },
  {
    id: 'tpl-3',
    name: 'Consultation Reminder',
    category: 'Consultation Reminder',
    subject: 'Reminder: Upcoming {{service_type}} consultation on {{consultation_date}}',
    body: `Hi {{first_name}},

This is a friendly reminder about your upcoming consultation scheduled for {{consultation_date}} with {{consultant_name}}.

During our session, we will review your current stage ({{stage}}) and finalize the checklist for your {{target_country}} application. Please keep a copy of your passport and academic or employment records handy if you have questions.

Looking forward to speaking with you soon.

Best regards,
{{consultant_name}}`,
    updatedAt: '2026-12-02',
  },
  {
    id: 'tpl-4',
    name: 'Application Update',
    category: 'Application Update',
    subject: 'Status update on your {{target_country}} {{service_type}} application',
    body: `Hi {{first_name}},

I am writing to share an update on your {{service_type}} case for {{target_country}}. Your file is currently at the "{{stage}}" stage.

If any additional verification or supporting evidence is requested by the authorities, I will reach out immediately. In the meantime, please let me know if your contact details or travel plans change.

Kind regards,
{{consultant_name}}`,
    updatedAt: '2026-12-03',
  },
];

export const INITIAL_SETTINGS: AppSettings = {
  agencyName: 'Meridian Migration & Education',
  contactEmail: 'hello@meridianadvisory.example',
  defaultReferenceDate: DEMO_REFERENCE_DATE,
  defaultReminderDays: 3,
  autoAssignFollowUps: true,
  emailDigestEnabled: true,
  serviceTypes: [...DEFAULT_SERVICE_TYPES],
};

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'not-1',
    title: '3 overdue follow-ups require attention',
    description: 'Aarav Mehta, Grace Mensah, and Hannah Lindqvist have overdue tasks.',
    targetSection: 'followups',
    read: false,
    createdAt: '2026-12-04 08:30',
  },
  {
    id: 'not-2',
    title: 'Document rejected during review',
    description: 'Sofia Martinez — Statement of Purpose needs revision.',
    targetSection: 'documents',
    read: false,
    createdAt: '2026-12-03 17:10',
  },
  {
    id: 'not-3',
    title: '3 new leads added today',
    description: 'Nadia Al-Mansoor, Vikram Patel, and Noah Lindholm entered New Lead.',
    targetSection: 'clients',
    read: true,
    createdAt: '2026-12-04 09:05',
  },
];

export const MONTHLY_GROWTH_DATA = [
  { month: 'Jul', newClients: 14, completed: 5 },
  { month: 'Aug', newClients: 17, completed: 6 },
  { month: 'Sep', newClients: 19, completed: 8 },
  { month: 'Oct', newClients: 21, completed: 7 },
  { month: 'Nov', newClients: 23, completed: 9 },
  { month: 'Dec', newClients: 24, completed: 7 },
];
