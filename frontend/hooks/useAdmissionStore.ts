import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AdmissionFormData {
  fullName: string;
  fatherName: string;
  motherName: string;
  dob: string;
  gender: 'Male' | 'Female' | 'Other';
  email: string;
  mobile: string;
  whatsapp: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  course: string;
  batchTiming: string;
  education: string;
  source: string;
  message: string;
  terms: boolean;
}

export interface SubmittedAdmission extends AdmissionFormData {
  applicationId: string;
  submittedAt: string;
  status: string;
}

interface AdmissionState {
  step: number;
  formData: AdmissionFormData;
  lastSubmitted: SubmittedAdmission | null;
  setStep: (step: number) => void;
  updateForm: (partial: Partial<AdmissionFormData>) => void;
  setLastSubmitted: (data: SubmittedAdmission) => void;
  resetForm: () => void;
}

const initialFormData: AdmissionFormData = {
  fullName: '',
  fatherName: '',
  motherName: '',
  dob: '',
  gender: 'Male',
  email: '',
  mobile: '',
  whatsapp: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  course: 'Full Stack',
  batchTiming: 'Evening',
  education: 'Graduate',
  source: 'Google',
  message: '',
  terms: false,
};

export const useAdmissionStore = create<AdmissionState>()(
  persist(
    (set) => ({
      step: 1,
      formData: initialFormData,
      lastSubmitted: null,
      setStep: (step) => set({ step }),
      updateForm: (partial) =>
        set((state) => ({
          formData: { ...state.formData, ...partial },
        })),
      setLastSubmitted: (data) => set({ lastSubmitted: data }),
      resetForm: () => set({ step: 1, formData: initialFormData }),
    }),
    {
      name: 'sk-keycode-admission-draft',
    }
  )
);
