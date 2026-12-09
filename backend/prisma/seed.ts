import crypto from 'node:crypto';
import fs from 'node:fs';
import { getDatabase } from '../src/config/database.ts';
import { env } from '../src/config/environment.ts';
import {
  buildValidAcademicPdf,
  ensureUploadDirectory,
  resolveSafeUploadPath,
} from '../src/utils/fileValidation.ts';
import { hashPassword } from '../src/utils/passwordUtils.ts';

interface SeedNoteSpec {
  id: string;
  uploaderEmail: string;
  title: string;
  description: string;
  course: string;
  semester: string;
  subject: string;
  unit: string;
  storageKey: string;
  originalFileName: string;
  status: 'APPROVED' | 'PENDING';
  downloadCount: number;
  pdfLines: string[];
}

const SEED_NOTES: SeedNoteSpec[] = [
  {
    id: 'note_cs201_trees_u3',
    uploaderEmail: 'student@gla.ac.in',
    title: 'AVL Trees, Red-Black Trees & B-Tree Indexing',
    description:
      'Comprehensive lecture notes covering self-balancing binary search trees, LL/RR/LR/RL rotations, Red-Black tree invariants, and B-Tree disk indexing with complexity proofs and GLA exam examples.',
    course: 'B.Tech CSE',
    semester: 'Semester 3',
    subject: 'Data Structures & Algorithms',
    unit: 'Unit 3',
    storageKey: 'seed_cs201_trees_u3.pdf',
    originalFileName: 'CS201_Unit3_Balanced_Trees.pdf',
    status: 'APPROVED',
    downloadCount: 48,
    pdfLines: [
      'Course: B.Tech CSE | Semester 3 | Subject: Data Structures & Algorithms',
      'Unit 3: Self-Balancing Trees & External Indexing',
      '1. AVL Tree Balance Factor: BF(node) = height(left) - height(right) in {-1, 0, 1}.',
      '2. Single Rotations (LL, RR) and Double Rotations (LR, RL) restore balance in O(1) rotations.',
      '3. Worst-case search, insertion, and deletion time complexity remains O(log n).',
      '4. Red-Black Trees guarantee longest path <= 2x shortest path via color invariants.',
      '5. B-Trees of order m minimize disk I/O operations for relational database indexes.',
    ],
  },
  {
    id: 'note_cs302_dbms_norm_u3',
    uploaderEmail: 'student@gla.ac.in',
    title: 'Relational Normalization: 1NF, 2NF, 3NF & BCNF Proofs',
    description:
      'Step-by-step functional dependency closure algorithms, canonical cover computation, lossless-join decomposition checks, and dependency-preserving BCNF decomposition examples.',
    course: 'B.Tech CSE',
    semester: 'Semester 4',
    subject: 'Database Management Systems',
    unit: 'Unit 3',
    storageKey: 'seed_cs302_dbms_norm_u3.pdf',
    originalFileName: 'CS302_Unit3_Normalization_BCNF.pdf',
    status: 'APPROVED',
    downloadCount: 62,
    pdfLines: [
      'Course: B.Tech CSE | Semester 4 | Subject: Database Management Systems',
      'Unit 3: Relational Database Design & Normalization',
      '1. Armstrong Axioms: Reflexivity, Augmentation, and Transitivity derive all FDs.',
      '2. Attribute Closure X+ determines candidate keys and superkeys systematically.',
      '3. 2NF eliminates partial dependencies on proper subsets of candidate keys.',
      '4. 3NF eliminates transitive dependencies of non-prime attributes.',
      '5. BCNF requires every non-trivial FD X -> Y to have X as a superkey.',
    ],
  },
  {
    id: 'note_cs304_os_deadlocks_u2',
    uploaderEmail: 'reviewer@gla.ac.in',
    title: 'Process Synchronization, Semaphores & Banker Algorithm',
    description:
      'Detailed notes on critical section problem, Peterson solution, counting/binary semaphores, classic producer-consumer problems, and deadlock avoidance via Banker Algorithm.',
    course: 'B.Tech CSE',
    semester: 'Semester 4',
    subject: 'Operating Systems',
    unit: 'Unit 2',
    storageKey: 'seed_cs304_os_deadlocks_u2.pdf',
    originalFileName: 'CS304_Unit2_Sync_Deadlocks.pdf',
    status: 'APPROVED',
    downloadCount: 39,
    pdfLines: [
      'Course: B.Tech CSE | Semester 4 | Subject: Operating Systems',
      'Unit 2: Concurrency, Synchronization & Deadlocks',
      '1. Critical Section requirements: Mutual Exclusion, Progress, Bounded Waiting.',
      '2. Semaphores use atomic wait() and signal() operations to coordinate threads.',
      '3. Four Coffman conditions: Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait.',
      '4. Banker Algorithm computes Need = Max - Allocation and verifies a safe execution sequence.',
    ],
  },
  {
    id: 'note_cs401_cn_tcp_u4',
    uploaderEmail: 'piyush.yadav_cs26@gla.ac.in',
    title: 'TCP Congestion Control, AIMD & Sliding Window Protocols',
    description:
      'Transport layer architecture covering TCP three-way handshake, Go-Back-N vs Selective Repeat ARQ, slow start, congestion avoidance (AIMD), and fast retransmit.',
    course: 'B.Tech CSE',
    semester: 'Semester 5',
    subject: 'Computer Networks',
    unit: 'Unit 4',
    storageKey: 'seed_cs401_cn_tcp_u4.pdf',
    originalFileName: 'CS401_Unit4_TCP_Congestion.pdf',
    status: 'APPROVED',
    downloadCount: 34,
    pdfLines: [
      'Course: B.Tech CSE | Semester 5 | Subject: Computer Networks',
      'Unit 4: Transport Layer & Congestion Control',
      '1. TCP provides reliable, ordered, byte-stream delivery over IP.',
      '2. Three-way handshake (SYN, SYN-ACK, ACK) synchronizes sequence numbers.',
      '3. Slow Start grows cwnd exponentially until ssthresh is reached.',
      '4. Congestion Avoidance applies Additive Increase Multiplicative Decrease (AIMD).',
    ],
  },
  {
    id: 'note_ai301_ml_grad_u1',
    uploaderEmail: 'student@gla.ac.in',
    title: 'Supervised Learning, Gradient Descent & Bias-Variance Tradeoff',
    description:
      'Foundations of linear and logistic regression, batch vs stochastic gradient descent, L1/L2 regularization (Lasso & Ridge), and bias-variance decomposition.',
    course: 'B.Tech AI & ML',
    semester: 'Semester 5',
    subject: 'Machine Learning',
    unit: 'Unit 1',
    storageKey: 'seed_ai301_ml_grad_u1.pdf',
    originalFileName: 'AI301_Unit1_ML_Foundations.pdf',
    status: 'APPROVED',
    downloadCount: 55,
    pdfLines: [
      'Course: B.Tech AI & ML | Semester 5 | Subject: Machine Learning',
      'Unit 1: Regression, Optimization & Regularization',
      '1. Linear Regression minimizes Mean Squared Error via Gradient Descent.',
      '2. Logistic Regression applies Sigmoid activation with Binary Cross-Entropy loss.',
      '3. Ridge (L2) shrinks weights smoothly; Lasso (L1) induces sparsity.',
      '4. Total Error = Bias^2 + Variance + Irreducible Noise.',
    ],
  },
  {
    id: 'note_bba201_fin_ratios_u2',
    uploaderEmail: 'student@gla.ac.in',
    title: 'Financial Statement Analysis & Liquidity Ratio Models',
    description:
      'Practical guide to balance sheet interpretation, current and quick ratios, debt-to-equity leverage metrics, ROE DuPont decomposition, and working capital cycle cases.',
    course: 'BBA',
    semester: 'Semester 3',
    subject: 'Financial Accounting',
    unit: 'Unit 2',
    storageKey: 'seed_bba201_fin_ratios_u2.pdf',
    originalFileName: 'BBA201_Unit2_Financial_Ratios.pdf',
    status: 'PENDING',
    downloadCount: 0,
    pdfLines: [
      'Course: BBA | Semester 3 | Subject: Financial Accounting',
      'Unit 2: Ratio Analysis & Working Capital Management',
      '1. Current Ratio = Current Assets / Current Liabilities.',
      '2. Quick Ratio excludes inventory to test short-term liquidity.',
      '3. DuPont ROE = Net Profit Margin x Asset Turnover x Equity Multiplier.',
    ],
  },
];

export async function seedDatabase(): Promise<void> {
  const db = getDatabase();
  ensureUploadDirectory(env.UPLOAD_DIRECTORY);

  const existingUsersCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number }
  ).cnt;

  const now = new Date().toISOString();
  const demoPassword = process.env.SEED_DEMO_PASSWORD || 'GlaNotes2026!';
  const passwordHash = await hashPassword(demoPassword);

  const seedUsers = [
    {
      id: 'usr_admin_piyush',
      fullName: 'Piyush Yadav',
      email: 'piyush.yadav_cs26@gla.ac.in',
      studentId: 'GLA2026CS001',
      role: 'ADMIN',
    },
    {
      id: 'usr_reviewer_ananya',
      fullName: 'Ananya Verma (CR)',
      email: 'reviewer@gla.ac.in',
      studentId: 'GLA2026CR001',
      role: 'REVIEWER',
    },
    {
      id: 'usr_student_aarav',
      fullName: 'Aarav Sharma',
      email: 'student@gla.ac.in',
      studentId: 'GLA2026CS101',
      role: 'STUDENT',
    },
  ];

  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (id, fullName, email, studentId, passwordHash, role, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const u of seedUsers) {
    insertUser.run(u.id, u.fullName, u.email, u.studentId, passwordHash, u.role, now, now);
  }

  const emailToId = new Map<string, string>();
  for (const u of seedUsers) {
    const row = db.prepare('SELECT id FROM users WHERE email = ?').get(u.email) as { id: string };
    emailToId.set(u.email, row.id);
  }

  const insertNote = db.prepare(`
    INSERT OR IGNORE INTO notes (
      id, uploaderId, title, description, course, semester, subject, unit,
      storagePath, originalFileName, fileSize, fileSha256, status, downloadCount, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertReview = db.prepare(`
    INSERT OR IGNORE INTO review_history (id, noteId, reviewerId, action, rejectionReason, reviewedAt)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const reviewerId = emailToId.get('reviewer@gla.ac.in')!;

  for (const item of SEED_NOTES) {
    const safePath = resolveSafeUploadPath(item.storageKey, env.UPLOAD_DIRECTORY);
    if (!safePath) continue;

    let pdfBuffer: Buffer;
    if (!fs.existsSync(safePath)) {
      pdfBuffer = buildValidAcademicPdf(
        item.title,
        `${item.course} | ${item.semester} | ${item.subject} | ${item.unit}`,
        item.pdfLines
      );
      fs.writeFileSync(safePath, pdfBuffer);
    } else {
      pdfBuffer = fs.readFileSync(safePath);
    }

    const sha256 = crypto.createHash('sha256').update(pdfBuffer).digest('hex');
    const uploaderId = emailToId.get(item.uploaderEmail) || reviewerId;

    if (existingUsersCount === 0) {
      insertNote.run(
        item.id,
        uploaderId,
        item.title,
        item.description,
        item.course,
        item.semester,
        item.subject,
        item.unit,
        item.storageKey,
        item.originalFileName,
        pdfBuffer.length,
        sha256,
        item.status,
        item.downloadCount,
        now,
        now
      );

      if (item.status === 'APPROVED') {
        insertReview.run(`rev_${item.id}`, item.id, reviewerId, 'APPROVED', null, now);
      }
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedDatabase()
    .then(() => {
      console.log('NoteSphere database seeded successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
