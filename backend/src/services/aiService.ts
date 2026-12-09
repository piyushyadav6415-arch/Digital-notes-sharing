import { GoogleGenAI, Type } from '@google/genai';
import { env } from '../config/environment.ts';
import { AppError } from '../middleware/errorMiddleware.ts';
import { readPdfBytes } from './fileService.ts';

export interface AiAnalysisOutput {
  available: true;
  model: string;
  summary: string;
  importantTopics: string[];
  keywords: string[];
  practiceQuestions: string[];
  revisionNotes: string[];
}

export async function analyzeNoteWithAi(note: {
  storagePath: string;
  title: string;
  subject: string;
  course: string;
  semester: string;
  unit: string;
  description: string;
}): Promise<AiAnalysisOutput> {
  if (!env.AI_API_KEY) {
    throw new AppError(
      503,
      'AI functionality is currently unavailable because no AI_API_KEY / GEMINI_API_KEY is configured on the server.'
    );
  }

  const pdfBuffer = readPdfBytes(note.storagePath);
  const ai = new GoogleGenAI({
    apiKey: env.AI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const prompt = `Analyze this academic PDF lecture note for university students.
Metadata:
- Title: ${note.title}
- Subject: ${note.subject}
- Course: ${note.course}
- Semester: ${note.semester}
- Unit: ${note.unit}
- Description: ${note.description}

Extract from the actual PDF content:
1. A concise 3-4 sentence academic summary.
2. 4 to 6 important topics covered.
3. 6 to 10 key technical terms/keywords.
4. 3 to 5 university exam practice questions.
5. 4 to 6 short bullet-point revision notes.`;

  try {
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
          { text: prompt },
        ],
      },
      config: {
        systemInstruction:
          'You are an academic study assistant. Analyze the provided PDF strictly and return structured JSON.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            importantTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
            keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            practiceQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            revisionNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<AiAnalysisOutput>;
    return {
      available: true,
      model: 'gemini-4-hydrogen',
      summary: parsed.summary || 'Summary generated from PDF.',
      importantTopics: Array.isArray(parsed.importantTopics) ? parsed.importantTopics : [],
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      practiceQuestions: Array.isArray(parsed.practiceQuestions) ? parsed.practiceQuestions : [],
      revisionNotes: Array.isArray(parsed.revisionNotes) ? parsed.revisionNotes : [],
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
      throw new AppError(429, 'AI quota exceeded temporarily. Please try again later.');
    }
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
      throw new AppError(503, 'Configured AI API key is invalid or unauthorized.');
    }
    throw new AppError(502, 'AI service could not analyze the PDF at this time.');
  }
}
