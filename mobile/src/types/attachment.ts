export type AttachmentStyle = "secure" | "anxious" | "avoidant" | "disorganized";
export type AssessmentStatus = "CREATED" | "RECORDING" | "UPLOADED" | "TRANSCRIBING" | "TRANSCRIBED" | "ANALYZING" | "ANALYZED" | "ERROR";

export type RelationshipType = "romantic_partner" | "family" | "friendship" | "coworker";

export const RELATIONSHIP_TYPE_LABELS: Record<RelationshipType, string> = {
  romantic_partner: "Romantic Partner",
  family: "Family",
  friendship: "Friendship",
  coworker: "Coworker",
};

export const RELATIONSHIP_TYPE_ICONS: Record<RelationshipType, string> = {
  romantic_partner: "💑",
  family: "👨‍👩‍👧",
  friendship: "🤝",
  coworker: "💼",
};

export const RELATIONSHIP_TYPE_DESCRIPTIONS: Record<RelationshipType, string> = {
  romantic_partner: "Your partner or spouse",
  family: "Parent, sibling, or child",
  friendship: "Close friends & peers",
  coworker: "Workplace relationships",
};

export const RELATIONSHIP_TYPES: RelationshipType[] = [
  "romantic_partner",
  "family",
  "friendship",
  "coworker",
];

export interface AttachmentAssessment {
  id: string;
  userId: string;
  title: string;
  status: AssessmentStatus;
  audioUrl: string | null;
  transcriptText: string | null;
  analysisJson: string | null;
  attachmentStyle: AttachmentStyle | null;
  relationshipType: RelationshipType | null;
  isShared: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AttachmentAnalysis {
  primary_style: AttachmentStyle;
  style_breakdown: {
    secure: number;
    anxious: number;
    avoidant: number;
    disorganized: number;
  };
  summary: string;
  strengths: string[];
  growth_areas: string[];
  in_relationships: {
    you_tend_to: string[];
    you_need: string[];
    watch_for: string[];
  };
  compatibility: {
    best_match: AttachmentStyle;
    best_match_reason: string;
    mismatch_warning: {
      style: AttachmentStyle;
      challenges: string[];
      how_to_navigate: string[];
    };
  };
  healing_focus: string[];
  affirmation: string;
}

export interface SharedProfile {
  id: string;
  userName: string;
  attachmentStyle: AttachmentStyle;
  summary: string;
  isShared: boolean;
  createdAt: string;
}
