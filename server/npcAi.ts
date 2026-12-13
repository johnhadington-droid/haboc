import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { BotInteractionAction, RomanceStage } from '../src/types/game.ts';

export interface RecentRoomMessage {
  sender: string;
  text: string;
}

interface NpcReplyRequest {
  npcName: string;
  npcRole: string;
  npcPersonality: string;
  roomName: string;
  roomDescription?: string;
  playerName: string;
  userMessage: string;
  action?: BotInteractionAction;
  affinity: number;
  romance: number;
  stage: RomanceStage;
  recentMessages?: RecentRoomMessage[];
}

export interface NpcReplyResult {
  reply: string;
  aiPowered: boolean;
}

const TEXT_MODEL_CANDIDATES = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
type CandidateModel = (typeof TEXT_MODEL_CANDIDATES)[number];

let cachedAi: GoogleGenAI | null = null;
const modelCooldownUntil = new Map<CandidateModel, number>();

export class GeminiQuotaError extends Error {
  readonly isDaily: boolean;
  readonly retrySeconds: number;

  constructor(message: string, isDaily: boolean, retrySeconds: number) {
    super(message);
    this.name = 'GeminiQuotaError';
    this.isDaily = isDaily;
    this.retrySeconds = retrySeconds;
  }
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAi;
}

const ACTION_CONTEXT: Record<BotInteractionAction, string> = {
  greet: 'El huésped acaba de acercarse para saludarte cordialmente.',
  flirt: 'El huésped te lanza un comentario coqueto con elegancia.',
  compliment: 'El huésped elogia tu estilo, presencia o buen gusto.',
  coffee: 'El huésped te invita a tomar un café espresso o cóctel juntos.',
  gift_rose: 'El huésped te obsequia una rosa fresca con una sonrisa.',
  dance: 'El huésped te invita a bailar al ritmo de la música del salón.',
  joke: 'El huésped te cuenta una ocurrencia divertida para sacarte una sonrisa.',
  deep_talk: 'El huésped quiere tener una conversación sincera y profunda contigo.',
  toggle_resort_wear:
    'Como pareja especial en el hotel, acaban de cambiar a un estilo ligero de resort/piscina elegante y relajado.',
  romantic_night:
    'Como pareja especial, comparten un momento romántico bajo las luces suaves de la suite con música tranquila.',
  intimate_moment:
    'Como pareja (+18), comparten un encuentro íntimo y apasionado pero elegante en la privacidad de la suite, manteniendo siempre un tono afectuoso, romántico y respetuoso sin descripciones explícitas.',
};

function formatHistory(recentMessages?: RecentRoomMessage[]): string {
  if (!recentMessages || recentMessages.length === 0) return 'Sin mensajes previos recientes.';
  return recentMessages
    .slice(-8)
    .map((m) => `${m.sender}: ${m.text}`)
    .join('\n');
}

function cleanNpcOutput(raw: string | undefined, npcName: string, maxLen = 195): string {
  let text = (raw || '').trim();
  const prefixRegex = new RegExp(
    `^${npcName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:\\s*`,
    'i'
  );
  text = text.replace(prefixRegex, '');
  text = text
    .replace(/[*_`~]/g, '')
    .replace(/^["'«“]+|["'»”]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length <= maxLen) return text;
  const sliced = text.slice(0, maxLen);
  const lastStop = Math.max(
    sliced.lastIndexOf('.'),
    sliced.lastIndexOf('!'),
    sliced.lastIndexOf('?')
  );
  if (lastStop >= Math.floor(maxLen * 0.45)) {
    return sliced.slice(0, lastStop + 1).trim();
  }
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).trim();
}

function parseQuotaDetails(err: unknown): {
  isQuota: boolean;
  isDaily: boolean;
  retrySeconds: number;
} {
  const msg = err instanceof Error ? err.message : String(err);
  const isQuota =
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('quota');
  if (!isQuota) {
    return { isQuota: false, isDaily: false, retrySeconds: 0 };
  }

  const isDaily =
    msg.includes('PerDay') ||
    msg.includes('requests per day') ||
    msg.includes('FreeTier');

  let retrySeconds = isDaily ? 1800 : 45;
  const delayMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (delayMatch) {
    const parsed = Number(delayMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0) {
      retrySeconds = parsed;
    }
  }

  return {
    isQuota: true,
    isDaily: isDaily && retrySeconds >= 120,
    retrySeconds,
  };
}

function isTransientNetworkError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('500') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('fetch') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

async function generateWithTransientRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      // Never blindly retry 429 quota errors (avoids multiplying quota burn)
      if (!isTransientNetworkError(err) || attempt === 2) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 450));
    }
  }
  throw lastError;
}

export async function generateNpcReply(req: NpcReplyRequest): Promise<NpcReplyResult> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY no está configurada en el servidor.');
  }

  const actionLine = req.action
    ? ACTION_CONTEXT[req.action]
    : 'Te habla directamente en el chat de la sala.';

  const systemInstruction = `Eres ${req.npcName}, ${req.npcRole} en el Gran Hotel Social HABBOX.
Personalidad: ${req.npcPersonality}.
Sala actual: ${req.roomName}${req.roomDescription ? ` (${req.roomDescription})` : ''}.
Relación actual con ${req.playerName}: etapa "${req.stage}" (amistad ${req.affinity}/100, romance ${req.romance}/100).

Reglas estrictas:
- Responde SIEMPRE en español natural, ingenioso, carismático, cálido y coherente con lo que acaba de decir ${req.playerName}.
- Demuestra memoria del contexto reciente y responde directamente a la pregunta o comentario del huésped.
- Respuesta concisa de chat social: 1 o 2 frases completas (entre 25 y 165 caracteres).
- Sin markdown, sin asteriscos, sin prefijos de nombre y sin etiquetas robóticas.
- Ajusta el tono al nivel de relación (${req.stage}) manteniendo siempre un estilo elegante y encantador.`;

  const userPrompt = `Historial reciente en la sala:
${formatHistory(req.recentMessages)}

${actionLine}
Mensaje de ${req.playerName}: "${req.userMessage}"`;

  const now = Date.now();
  let lastQuotaInfo: { isDaily: boolean; retrySeconds: number } | null = null;
  let lastNonQuotaErr: unknown = null;

  for (const model of TEXT_MODEL_CANDIDATES) {
    const blockedUntil = modelCooldownUntil.get(model) ?? 0;
    if (blockedUntil > now) {
      const remSec = Math.max(1, Math.ceil((blockedUntil - now) / 1000));
      lastQuotaInfo = { isDaily: remSec > 120, retrySeconds: remSec };
      continue;
    }

    try {
      const config =
        model === 'gemini-4-hydrogen'
          ? {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            }
          : {
              systemInstruction,
            };

      const response = await generateWithTransientRetry(() =>
        ai.models.generateContent({
          model,
          contents: userPrompt,
          config,
        })
      );

      const text = cleanNpcOutput(response.text, req.npcName, 195);
      if (!text) {
        throw new Error('La respuesta del modelo Gemini llegó vacía.');
      }

      return {
        reply: text,
        aiPowered: true,
      };
    } catch (err) {
      const q = parseQuotaDetails(err);
      if (q.isQuota) {
        // Put failing model on cooldown so subsequent turns don't hammer an exhausted tier
        const cooldownMs = Math.min(q.retrySeconds, 3600) * 1000;
        modelCooldownUntil.set(model, Date.now() + cooldownMs);
        lastQuotaInfo = { isDaily: q.isDaily, retrySeconds: q.retrySeconds };
        continue;
      }
      lastNonQuotaErr = err;
    }
  }

  if (lastQuotaInfo) {
    const msg = lastQuotaInfo.isDaily
      ? 'Cuota diaria gratuita de Gemini alcanzada. Puedes ampliar la cuota seleccionando una clave con facturación en Settings > Secrets.'
      : `Límite temporal de peticiones de Gemini alcanzado. Intenta de nuevo en ${Math.min(lastQuotaInfo.retrySeconds, 60)} s o configura una clave con facturación en Settings > Secrets.`;
    throw new GeminiQuotaError(msg, lastQuotaInfo.isDaily, lastQuotaInfo.retrySeconds);
  }

  if (lastNonQuotaErr instanceof Error) {
    throw lastNonQuotaErr;
  }

  throw new Error('No fue posible conectar con el servicio Gemini en este momento.');
}
