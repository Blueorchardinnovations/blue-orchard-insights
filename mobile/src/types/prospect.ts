export type ProspectAssessmentStatus = "PENDING" | "ANALYZING" | "DONE" | "ERROR";
export type AttachmentStyleKey = "secure" | "anxious" | "avoidant" | "disorganized";

export interface ProspectAssessment {
  id: string;
  prospectId: string;
  status: ProspectAssessmentStatus;
  attachmentStyle: AttachmentStyleKey | null;
  certaintyPct: number | null;
  analysisJson: string | null;
  unansweredJson: string | null;
  createdAt: string;
  updatedAt: string;
  attachmentAssessmentId?: string | null;
  userAttachmentStyle?: string | null;
}

export interface LinkedProspect {
  id: string;
  name: string;
  nickname?: string | null;
  assessments: Array<{
    id: string;
    status: string;
    attachmentStyle?: string | null;
    certaintyPct?: number | null;
    attachmentAssessmentId?: string | null;
    userAttachmentStyle?: string | null;
    createdAt: string;
  }>;
}

export interface ProspectSessionSummary {
  id: string;
  title: string;
  sessionDate: string;
  status: string;
  transcript?: { transcriptText: string } | null;
}

export interface Prospect {
  id: string;
  userId: string;
  name: string;
  nickname: string | null;
  notes: string | null;
  isHidden: boolean;
  assessments: ProspectAssessment[];
  sessions: ProspectSessionSummary[];
  createdAt: string;
  updatedAt: string;
}

export type CompatibilityRating = "high" | "moderate" | "cautious" | "challenging";

export interface ProspectCompatibility {
  rating: CompatibilityRating;
  score: number;
  summary: string;
  green_flags: string[];
  cautions: string[];
  advice: string;
}

export interface ProspectAnalysis {
  attachment_style: AttachmentStyleKey;
  certainty_pct: number;
  style_breakdown: Record<AttachmentStyleKey, number>;
  summary: string;
  answered_question_indices: number[];
  unanswered_question_indices: number[];
  key_signals: string[];
  strengths: string[];
  concerns: string[];
  affirmation: string;
  compatibility?: ProspectCompatibility;
}
