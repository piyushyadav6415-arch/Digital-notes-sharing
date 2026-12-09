import { GoogleGenAI, Type } from '@google/genai';
import { extractTextHintFromPdf } from './pdf-security.ts';

export interface NoteAiAnalysis {
  mode: 'GEMINI_LIVE' | 'DEMO_MODE';
  isDemo: boolean;
  summary: string;
  importantTopics: string[];
  keywords: string[];
  suggestedClassification: {
    course: string;
    semester: string;
    unit: string;
    rationale: string;
  };
  notice?: string;
}

function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key.length > 10);
}

export async function analyzePdfNoteWithAi(params: {
  title: string;
  subject: string;
  course: string;
  semester: string;
  unit: string;
  description: string;
  pdfBuffer: Buffer;
}): Promise<NoteAiAnalysis> {
  const { title, subject, course, semester, unit, description, pdfBuffer } = params;

  if (!isGeminiConfigured()) {
    const extracted = extractTextHintFromPdf(pdfBuffer);
    const snippet = extracted
      ? `Based on the document text ("${extracted.slice(0, 140)}..."), `
      : '';
    return {
      mode: 'DEMO_MODE',
      isDemo: true,
      notice:
        'DEMO MODE — Sample AI output shown because GEMINI_API_KEY is not configured on the server. Configure GEMINI_API_KEY in Settings > Secrets for live Gemini analysis.',
      summary: `${snippet}this ${subject} study resource ("${title}") provides structured exam-oriented concepts for ${course} (${semester}, ${unit}). It breaks down core theoretical definitions, problem-solving steps, and revision checkpoints aligned with university coursework.`,
      importantTopics: [
        `Core Principles of ${title}`,
        `${subject} — ${unit} Problem Solving & Proofs`,
        'Algorithmic / Analytical Complexity & Trade-offs',
        'Exam Revision Checkpoints & Worked Examples',
      ],
      keywords: [
        subject,
        unit,
        course,
        ...title
          .split(/[\s,&:/-]+/)
          .filter((w) => w.length > 3)
          .slice(0, 5),
        'University Notes',
      ],
      suggestedClassification: {
        course: course || 'B.Tech CSE',
        semester: semester || 'Semester 4',
        unit: unit || 'Unit 1',
        rationale: `Matched academic metadata and PDF content patterns to ${subject} (${unit}) under ${course}.`,
      },
    };
  }

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const promptText = `Analyze this academic PDF note for university students.
Metadata provided by uploader:
- Title: ${title}
- Subject: ${subject}
- Course: ${course}
- Semester: ${semester}
- Unit: ${unit}
- Description: ${description}

Provide:
1. A clear, concise 3-4 sentence study summary of the actual PDF content.
2. 4 to 6 important academic topics covered in the document.
3. 6 to 10 important study keywords/terms.
4. Suggested academic classification (course, semester, unit, and a 1-sentence rationale).`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: 'application/pdf',
            data: pdfBuffer.toString('base64'),
          },
        },
        {
          text: promptText,
        },
      ],
    },
    config: {
      systemInstruction:
        'You are an academic study assistant for university students. Summarize lecture notes accurately, extract key exam topics, and output valid JSON matching the schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description: 'Concise 3-4 sentence academic summary of the PDF.',
          },
          importantTopics: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '4 to 6 important topics covered in the notes.',
          },
          keywords: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '6 to 10 key technical or academic terms.',
          },
          suggestedClassification: {
            type: Type.OBJECT,
            properties: {
              course: { type: Type.STRING },
              semester: { type: Type.STRING },
              unit: { type: Type.STRING },
              rationale: { type: Type.STRING },
            },
          },
        },
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText) as {
    summary?: string;
    importantTopics?: string[];
    keywords?: string[];
    suggestedClassification?: {
      course?: string;
      semester?: string;
      unit?: string;
      rationale?: string;
    };
  };

  return {
    mode: 'GEMINI_LIVE',
    isDemo: false,
    summary: parsed.summary || 'Summary generated from PDF content.',
    importantTopics: Array.isArray(parsed.importantTopics) ? parsed.importantTopics : [],
    keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
    suggestedClassification: {
      course: parsed.suggestedClassification?.course || course,
      semester: parsed.suggestedClassification?.semester || semester,
      unit: parsed.suggestedClassification?.unit || unit,
      rationale:
        parsed.suggestedClassification?.rationale ||
        'Aligned with uploaded subject and unit context.',
    },
  };
}
