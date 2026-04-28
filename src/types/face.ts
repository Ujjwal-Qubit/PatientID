export interface Face {
  id: string;
  name: string;
  confidence: number;

  boundingBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  image: string;
  lastSeen: Date;
  notes?: string;
  isKnown: boolean;
  hasBeenRecognized?: boolean;
  descriptor?: number[]; // face embedding for matching
}

export interface FaceFormData {
  fullName: string;
  birthdate: string; // ISO string
  gender: 'Male' | 'Female' | 'Different' | '';
  documentType: 'Citizen ID' | 'Identity card' | 'Passport' | '';
  documentNumber: string;
  email: string;
  registrationDate: string;
  notes: string;
}

declare global {
  interface Window {
    FaceDetector?: any;
    updateDetectedFace?: (faceId: string, updates: Partial<Face>) => void;
  }
}