export type SessionStatus = "CREATED" | "UPLOADED" | "TRANSCRIBING" | "TRANSCRIBED" | "COMPLETE" | "ERROR";

export interface AppSession {
  id: string;
  userId: string;
  title: string;
  sessionDate: string;
  consentConfirmed: boolean;
  audioUrl: string | null;
  status: SessionStatus;
  prospectId: string | null;
  attachmentAssessmentId: string | null;
  createdAt: string;
  updatedAt: string;
  transcript?: Transcript | null;
  suggestions?: Suggestion | null;
  debrief?: Debrief | null;
  prospect?: { id: string; name: string; nickname: string | null } | null;
}

export interface Transcript {
  id: string;
  sessionId: string;
  transcriptText: string;
  createdAt: string;
}

export interface Suggestion {
  id: string;
  sessionId: string;
  suggestionsJson: string;
  createdAt: string;
}

export interface Debrief {
  id: string;
  sessionId: string;
  debriefJson: string;
  createdAt: string;
}

export interface SuggestionsData {
  categories: {
    name: string;
    questions: {
      question: string;
      why_this_helps: string;
      softer_version: string;
      more_direct_version: string;
    }[];
  }[];
}

export interface DebriefData {
  top_takeaways: string[];
  what_seems_important: string[];
  communication_notes: {
    strengths: string[];
    gaps: string[];
  };
  green_flags: string[];
  yellow_flags: string[];
  next_best_questions: string[];
}
