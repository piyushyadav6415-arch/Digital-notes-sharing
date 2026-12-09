import crypto from 'node:crypto';
import fs from 'node:fs';
import { buildValidPdfBuffer, ensurePdfStorageDir, resolveSafePdfPath } from './pdf-security.ts';

export interface SeedNoteDefinition {
  id: string;
  title: string;
  course: string;
  semester: string;
  subject: string;
  unit: string;
  description: string;
  uploaderName: string;
  fileKey: string;
  fileName: string;
  status: 'approved' | 'pending';
  downloadCount: number;
  bookmarkCount: number;
  pdfLines: string[];
}

export const SAMPLE_UNIVERSITY_NOTES: SeedNoteDefinition[] = [
  {
    id: 'gla_cs201_trees_u3',
    title: 'AVL Trees, Red-Black Trees & B-Tree Indexing',
    course: 'B.Tech CSE',
    semester: 'Semester 3',
    subject: 'Data Structures & Algorithms',
    unit: 'Unit 3',
    description:
      'Comprehensive lecture notes covering self-balancing binary search trees, LL/RR/LR/RL rotations, Red-Black tree invariants, and B-Tree disk indexing with complexity proofs and GLA exam examples.',
    uploaderName: 'Aarav Sharma',
    fileKey: 'seed_gla_cs201_trees_u3.pdf',
    fileName: 'CS201_Unit3_Balanced_Trees.pdf',
    status: 'approved',
    downloadCount: 48,
    bookmarkCount: 19,
    pdfLines: [
      'Course: B.Tech CSE | Semester 3 | Subject: Data Structures & Algorithms',
      'Unit 3: Self-Balancing Trees & External Indexing',
      '1. AVL Tree Balance Factor: BF(node) = height(left) - height(right) in {-1, 0, 1}.',
      '2. Single Rotations (LL, RR) and Double Rotations (LR, RL) restore height balance in O(1) rotations.',
      '3. Worst-case search, insertion, and deletion time complexity remains O(log n).',
      '4. Red-Black Trees guarantee longest path <= 2x shortest path via color invariants.',
      '5. B-Trees of order m minimize disk I/O operations for relational database indexes.',
      'Practice Problems: Insert 10, 20, 30, 15, 25 into an initially empty AVL tree.',
    ],
  },
  {
    id: 'gla_cs302_dbms_norm_u3',
    title: 'Relational Normalization: 1NF, 2NF, 3NF & BCNF Proofs',
    course: 'B.Tech CSE',
    semester: 'Semester 4',
    subject: 'Database Management Systems',
    unit: 'Unit 3',
    description:
      'Step-by-step functional dependency closure algorithms, canonical cover computation, lossless-join decomposition checks, and dependency-preserving BCNF decomposition examples.',
    uploaderName: 'Ananya Verma',
    fileKey: 'seed_gla_cs302_dbms_norm_u3.pdf',
    fileName: 'CS302_Unit3_Normalization_BCNF.pdf',
    status: 'approved',
    downloadCount: 62,
    bookmarkCount: 27,
    pdfLines: [
      'Course: B.Tech CSE | Semester 4 | Subject: Database Management Systems',
      'Unit 3: Relational Database Design & Normalization',
      '1. Armstrong Axioms: Reflexivity, Augmentation, and Transitivity derive all FDs.',
      '2. Attribute Closure X+ determines candidate keys and superkeys systematically.',
      '3. 2NF eliminates partial dependencies on proper subsets of candidate keys.',
      '4. 3NF eliminates transitive dependencies of non-prime attributes.',
      '5. BCNF requires every non-trivial functional dependency X -> Y to have X as a superkey.',
      '6. Lossless join test: R1 intersect R2 must be a superkey of either R1 or R2.',
    ],
  },
  {
    id: 'gla_cs304_os_deadlocks_u2',
    title: 'Process Synchronization, Semaphores & Banker Algorithm',
    course: 'B.Tech CSE',
    semester: 'Semester 4',
    subject: 'Operating Systems',
    unit: 'Unit 2',
    description:
      'Detailed notes on critical section problem, Peterson solution, counting/binary semaphores, classic producer-consumer and dining philosophers problems, and deadlock avoidance via Banker Algorithm.',
    uploaderName: 'Rohan Agarwal',
    fileKey: 'seed_gla_cs304_os_deadlocks_u2.pdf',
    fileName: 'CS304_Unit2_Sync_Deadlocks.pdf',
    status: 'approved',
    downloadCount: 39,
    bookmarkCount: 15,
    pdfLines: [
      'Course: B.Tech CSE | Semester 4 | Subject: Operating Systems',
      'Unit 2: Concurrency, Synchronization & Deadlocks',
      '1. Critical Section requirements: Mutual Exclusion, Progress, Bounded Waiting.',
      '2. Semaphores use atomic wait() and signal() operations to coordinate threads.',
      '3. Four Coffman conditions for deadlock: Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait.',
      '4. Banker Algorithm computes Need = Max - Allocation and verifies a safe execution sequence.',
      '5. Deadlock recovery involves process termination or resource preemption with rollback.',
    ],
  },
  {
    id: 'gla_cs401_cn_tcp_u4',
    title: 'TCP Congestion Control, AIMD & Sliding Window Protocols',
    course: 'B.Tech CSE',
    semester: 'Semester 5',
    subject: 'Computer Networks',
    unit: 'Unit 4',
    description:
      'Transport layer architecture covering TCP three-way handshake, Go-Back-N vs Selective Repeat ARQ, slow start, congestion avoidance (AIMD), and fast retransmit/fast recovery.',
    uploaderName: 'Priya Singh',
    fileKey: 'seed_gla_cs401_cn_tcp_u4.pdf',
    fileName: 'CS401_Unit4_TCP_Congestion.pdf',
    status: 'approved',
    downloadCount: 34,
    bookmarkCount: 12,
    pdfLines: [
      'Course: B.Tech CSE | Semester 5 | Subject: Computer Networks',
      'Unit 4: Transport Layer & Congestion Control',
      '1. TCP provides reliable, ordered, byte-stream delivery over unreliable IP.',
      '2. Three-way handshake (SYN, SYN-ACK, ACK) synchronizes initial sequence numbers.',
      '3. Flow control uses receiver advertised window (rwnd) to prevent buffer overflow.',
      '4. Slow Start grows cwnd exponentially until ssthresh is reached.',
      '5. Congestion Avoidance applies Additive Increase Multiplicative Decrease (AIMD).',
    ],
  },
  {
    id: 'gla_ai301_ml_grad_u1',
    title: 'Supervised Learning, Gradient Descent & Bias-Variance Tradeoff',
    course: 'B.Tech AI & ML',
    semester: 'Semester 5',
    subject: 'Machine Learning',
    unit: 'Unit 1',
    description:
      'Foundations of linear and logistic regression, batch vs stochastic gradient descent, L1/L2 regularization (Lasso & Ridge), and decomposing generalization error into bias and variance.',
    uploaderName: 'Kabir Mehta',
    fileKey: 'seed_gla_ai301_ml_grad_u1.pdf',
    fileName: 'AI301_Unit1_ML_Foundations.pdf',
    status: 'approved',
    downloadCount: 55,
    bookmarkCount: 24,
    pdfLines: [
      'Course: B.Tech AI & ML | Semester 5 | Subject: Machine Learning',
      'Unit 1: Regression, Optimization & Regularization',
      '1. Linear Regression minimizes Mean Squared Error (MSE) via Normal Equation or Gradient Descent.',
      '2. Batch Gradient Descent updates weights using full dataset; SGD updates per sample.',
      '3. Logistic Regression applies Sigmoid activation with Binary Cross-Entropy loss.',
      '4. Ridge (L2) shrinks coefficients smoothly; Lasso (L1) induces feature sparsity.',
      '5. Total Error = Bias^2 + Variance + Irreducible Noise.',
    ],
  },
  {
    id: 'gla_bba201_fin_ratios_u2',
    title: 'Financial Statement Analysis & Liquidity Ratio Models',
    course: 'BBA',
    semester: 'Semester 3',
    subject: 'Financial Accounting',
    unit: 'Unit 2',
    description:
      'Practical guide to balance sheet interpretation, current and quick ratios, debt-to-equity leverage metrics, ROE DuPont decomposition, and working capital cycle cases.',
    uploaderName: 'Neha Gupta',
    fileKey: 'seed_gla_bba201_fin_ratios_u2.pdf',
    fileName: 'BBA201_Unit2_Financial_Ratios.pdf',
    status: 'pending',
    downloadCount: 0,
    bookmarkCount: 0,
    pdfLines: [
      'Course: BBA | Semester 3 | Subject: Financial Accounting',
      'Unit 2: Ratio Analysis & Working Capital Management',
      '1. Current Ratio = Current Assets / Current Liabilities (benchmark ~2:1).',
      '2. Quick Ratio excludes inventory to test immediate short-term liquidity.',
      '3. Debt-to-Equity Ratio measures long-term solvency and financial leverage.',
      '4. DuPont ROE = Net Profit Margin x Asset Turnover x Equity Multiplier.',
    ],
  },
];

export interface SeedFileMeta {
  fileKey: string;
  fileSize: number;
  fileSha256: string;
}

export function ensureSeedPdfsOnDisk(): Record<string, SeedFileMeta> {
  ensurePdfStorageDir();
  const metaMap: Record<string, SeedFileMeta> = {};

  for (const note of SAMPLE_UNIVERSITY_NOTES) {
    const targetPath = resolveSafePdfPath(note.fileKey);
    if (!targetPath) continue;

    let buf: Buffer;
    if (!fs.existsSync(targetPath)) {
      buf = buildValidPdfBuffer(
        note.title,
        `${note.course} | ${note.semester} | ${note.subject} | ${note.unit} | Author: ${note.uploaderName}`,
        note.pdfLines
      );
      fs.writeFileSync(targetPath, buf);
    } else {
      buf = fs.readFileSync(targetPath);
    }

    metaMap[note.fileKey] = {
      fileKey: note.fileKey,
      fileSize: buf.length,
      fileSha256: crypto.createHash('sha256').update(buf).digest('hex'),
    };
  }

  return metaMap;
}
