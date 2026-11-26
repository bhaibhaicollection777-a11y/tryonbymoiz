// Pin the model so quality, resolution and costs change only after review.
export const TRYON_MODEL = "lucy-vton-3.6" as const;

export type SessionToken = {
  apiKey: string;
  expiresAt: string;
  sessionId: string;
  maxSeconds: number;
  estimatedUsdPerSecond: number;
};
