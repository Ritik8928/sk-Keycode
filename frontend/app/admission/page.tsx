'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Check, GraduationCap, Loader2 } from 'lucide-react';
import { useAdmissionStore } from '@/hooks/useAdmissionStore';
import { SERVICE_URLS, getAuthHeaders } from '@/lib/api';
import styles from './page.module.css';

const INDIAN_STATES = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const COURSES = [
  'C Programming',
  'C++',
  'Java',
  'Python',
  'Web Dev',
  'HTML & CSS',
  'JavaScript',
  'TypeScript',
  'React.js',
  'Node.js',
  'SQL / MySQL',
  'MongoDB',
  'DSA',
  'Full Stack',
  'Machine Learning',
  'Data Science',
  'Git & GitHub',
  'PHP / C#',
  'Other',
];

const BATCHES = ['Morning', 'Afternoon', 'Evening', 'Weekend'];
const EDUCATIONS = ['10th', '12th', 'Graduate', 'Post-Graduate', 'Other'];
const SOURCES = ['Friend', 'Social Media', 'Google', 'Walk-in', 'Other'];

const fullSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  fatherName: z.string().min(2, "Father's name is required"),
  motherName: z.string().optional(),
  dob: z.string().min(1, 'Date of birth is required'),
  gender: z.enum(['Male', 'Female', 'Other']),
  email: z.string().trim().email('Enter a valid email address'),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  whatsapp: z.string().trim().optional(),
  address: z.string().trim().min(5, 'Enter complete street/house address'),
  city: z.string().trim().min(2, 'City is required'),
  state: z.string().min(2, 'Select a state'),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code'),
  course: z.string().min(1, 'Select a course'),
  batchTiming: z.string().min(1, 'Select preferred batch timing'),
  education: z.string().min(1, 'Select current education'),
  source: z.string().optional(),
  message: z.string().optional(),
  terms: z.boolean().refine((v) => v === true, 'You must agree to the terms & conditions'),
});

type FormValues = z.infer<typeof fullSchema>;

const stepFields: Record<number, (keyof FormValues)[]> = {
  1: ['fullName', 'fatherName', 'motherName', 'dob', 'gender'],
  2: ['email', 'mobile', 'whatsapp', 'address', 'city', 'state', 'pincode'],
  3: ['course', 'batchTiming', 'education', 'source', 'message', 'terms'],
};

export default function AdmissionPage() {
  const router = useRouter();
  const { step, formData, setStep, updateForm, setLastSubmitted, resetForm } = useAdmissionStore();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    trigger,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(fullSchema),
    defaultValues: formData,
    mode: 'onTouched',
    shouldUnregister: false,
  });

  // Persist every change to Zustand draft
  useEffect(() => {
    const sub = watch((values) => {
      updateForm(values as Partial<FormValues>);
    });
    return () => sub.unsubscribe();
  }, [watch, updateForm]);

  async function handleNext() {
    const valid = await trigger(stepFields[step]);
    if (!valid) {
      toast.error('Please fix the highlighted fields before continuing.');
      return;
    }
    setStep(Math.min(3, step + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleStepJump(targetStep: number) {
    if (targetStep === step) return;
    if (targetStep < step) {
      setStep(targetStep);
      return;
    }
    for (let s = step; s < targetStep; s += 1) {
      const ok = await trigger(stepFields[s]);
      if (!ok) {
        setStep(s);
        toast.error('Please complete the current step first.');
        return;
      }
    }
    setStep(targetStep);
  }

  async function onSubmit(values: FormValues) {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${SERVICE_URLS.admission}/api/admission/apply`, {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify(values),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Submission failed');
      }

      setLastSubmitted({
        ...values,
        motherName: values.motherName || '',
        whatsapp: values.whatsapp || values.mobile,
        source: values.source || '',
        message: values.message || '',
        applicationId: data.applicationId,
        submittedAt: data.submittedAt || new Date().toISOString(),
        status: 'IN_PROCESS',
      });

      resetForm();
      toast.success(`Application ${data.applicationId} submitted!`);
      const tokenQ = data.receiptToken ? `&token=${encodeURIComponent(data.receiptToken)}` : '';
      router.push(`/admission/success?appId=${encodeURIComponent(data.applicationId)}${tokenQ}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit application');
    } finally {
      setSubmitting(false);
    }
  }

  function onInvalid(formErrors: Record<string, { message?: string }>) {
    const firstKey = Object.keys(formErrors)[0] as keyof FormValues | undefined;
    if (firstKey) {
      for (const s of [1, 2, 3]) {
        if (stepFields[s].includes(firstKey)) {
          setStep(s);
          break;
        }
      }
      toast.error(formErrors[firstKey]?.message || 'Please complete all required fields.');
    }
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <div className={styles.badge}>
          <GraduationCap size={15} /> SK Classes — Online Admission Portal
        </div>
        <h1 className={styles.title}>New Admission Application</h1>
        <p className={styles.subtitle}>
          Complete all 3 steps to get your unique Application ID &amp; downloadable Black &amp; White PDF acknowledgment.
        </p>
      </div>

      <div className={styles.stepper}>
        {[
          { num: 1, label: 'Personal Details' },
          { num: 2, label: 'Contact Details' },
          { num: 3, label: 'Course & Preferences' },
        ].map((s) => (
          <button
            type="button"
            key={s.num}
            onClick={() => handleStepJump(s.num)}
            className={`${styles.stepItem} ${step === s.num ? styles.stepActive : ''} ${step > s.num ? styles.stepDone : ''
              }`}
            style={{ cursor: 'pointer', textAlign: 'left', width: '100%' }}
          >
            <span className={styles.stepNum}>
              {step > s.num ? <Check size={14} /> : s.num}
            </span>
            <span>{s.label}</span>
          </button>
        ))}
      </div>

      <div className={styles.progressTrack}>
        <motion.div
          className={styles.progressFill}
          animate={{ width: `${(step / 3) * 100}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>

      <form className={styles.formCard} onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate>
        <AnimatePresence initial={false} mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0.98, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
              className={styles.grid}
            >
              <div className={`${styles.field} ${styles.fullSpan}`}>
                <label htmlFor="adm-fullName" className={styles.label}>Full Name *</label>
                <input id="adm-fullName" className={styles.input} placeholder="e.g. Aarav Sharma" {...register('fullName')} />
                {errors.fullName && <span className={styles.error}>{errors.fullName.message}</span>}
              </div>

              <div className={styles.field}>
                <label htmlFor="adm-fatherName" className={styles.label}>Father&apos;s Name *</label>
                <input id="adm-fatherName" className={styles.input} placeholder="e.g. Rajesh Sharma" {...register('fatherName')} />
                {errors.fatherName && <span className={styles.error}>{errors.fatherName.message}</span>}
              </div>

              <div className={styles.field}>
                <label htmlFor="adm-motherName" className={styles.label}>Mother&apos;s Name (Optional)</label>
                <input id="adm-motherName" className={styles.input} placeholder="e.g. Sunita Sharma" {...register('motherName')} />
              </div>

              <div className={styles.field}>
                <label htmlFor="adm-dob" className={styles.label}>Date of Birth *</label>
                <input id="adm-dob" type="date" className={styles.input} {...register('dob')} />
                {errors.dob && <span className={styles.error}>{errors.dob.message}</span>}
              </div>

              <div className={styles.field}>
                <span className={styles.label}>Gender *</span>
                <div className={styles.radioGroup}>
                  {(['Male', 'Female', 'Other'] as const).map((g) => (
                    <label key={g} htmlFor={`adm-gender-${g}`} className={styles.radioOption}>
                      <input id={`adm-gender-${g}`} type="radio" value={g} {...register('gender')} />
                      <span>{g}</span>
                    </label>
                  ))}
                </div>
                {errors.gender && <span className={styles.error}>{errors.gender.message}</span>}
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0.98, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
              className={styles.grid}
            >
              <div className={`${styles.field} ${styles.fullSpan}`}>
                <label htmlFor="adm-email" className={styles.label}>Email Address *</label>
                <input id="adm-email" type="email" className={styles.input} placeholder="aarav@example.com" {...register('email')} />
                {errors.email && <span className={styles.error}>{errors.email.message}</span>}
              </div>

              <div className={styles.field}>
                <label htmlFor="adm-mobile" className={styles.label}>Mobile Number *</label>
                <div className={styles.mobilePrefixWrap}>
                  <span className={styles.prefix}>+91</span>
                  <input
                    id="adm-mobile"
                    className={styles.mobileInput}
                    maxLength={10}
                    placeholder="e.g. 9820214679"
                    {...register('mobile')}
                  />
                </div>
                {errors.mobile && <span className={styles.error}>{errors.mobile.message}</span>}
              </div>

              <div className={styles.field}>
                <label htmlFor="adm-whatsapp" className={styles.label}>WhatsApp Number (Defaults to Mobile)</label>
                <div className={styles.mobilePrefixWrap}>
                  <span className={styles.prefix}>+91</span>
                  <input
                    id="adm-whatsapp"
                    className={styles.mobileInput}
                    maxLength={10}
                    placeholder="Same as mobile if blank"
                    {...register('whatsapp')}
                  />
                </div>
              </div>

              <div className={`${styles.field} ${styles.fullSpan}`}>
                <label htmlFor="adm-address" className={styles.label}>Full Residential Address *</label>
                <textarea id="adm-address" rows={2} className={styles.textarea} placeholder="House No, Street, Landmark" {...register('address')} />
                {errors.address && <span className={styles.error}>{errors.address.message}</span>}
              </div>

              <div className={styles.field}>
                <label htmlFor="adm-city" className={styles.label}>City *</label>
                <input id="adm-city" className={styles.input} placeholder="e.g. Pune" {...register('city')} />
                {errors.city && <span className={styles.error}>{errors.city.message}</span>}
              </div>

              <div className={styles.field}>
                <label htmlFor="adm-state" className={styles.label}>State *</label>
                <select id="adm-state" className={styles.select} {...register('state')}>
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
                {errors.state && <span className={styles.error}>{errors.state.message}</span>}
              </div>

              <div className={styles.field}>
                <label htmlFor="adm-pincode" className={styles.label}>PIN Code *</label>
                <input id="adm-pincode" className={styles.input} maxLength={6} placeholder="411001" {...register('pincode')} />
                {errors.pincode && <span className={styles.error}>{errors.pincode.message}</span>}
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0.98, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
              className={styles.grid}
            >
              <div className={styles.field}>
                <label htmlFor="adm-course" className={styles.label}>Class / Course Interested *</label>
                <select id="adm-course" className={styles.select} {...register('course')}>
                  {COURSES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {errors.course && <span className={styles.error}>{errors.course.message}</span>}
              </div>

              <div className={styles.field}>
                <label htmlFor="adm-batch" className={styles.label}>Preferred Batch Timing *</label>
                <select id="adm-batch" className={styles.select} {...register('batchTiming')}>
                  {BATCHES.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
                {errors.batchTiming && <span className={styles.error}>{errors.batchTiming.message}</span>}
              </div>

              <div className={styles.field}>
                <label htmlFor="adm-education" className={styles.label}>Current Education *</label>
                <select id="adm-education" className={styles.select} {...register('education')}>
                  {EDUCATIONS.map((ed) => (
                    <option key={ed} value={ed}>{ed}</option>
                  ))}
                </select>
                {errors.education && <span className={styles.error}>{errors.education.message}</span>}
              </div>

              <div className={styles.field}>
                <label htmlFor="adm-source" className={styles.label}>How did you hear about us?</label>
                <select id="adm-source" className={styles.select} {...register('source')}>
                  {SOURCES.map((src) => (
                    <option key={src} value={src}>{src}</option>
                  ))}
                </select>
              </div>

              <div className={`${styles.field} ${styles.fullSpan}`}>
                <label htmlFor="adm-message" className={styles.label}>Message / Query (Optional)</label>
                <textarea id="adm-message" rows={3} className={styles.textarea} placeholder="Any questions about syllabus, timings, or demo class..." {...register('message')} />
              </div>

              <div className={`${styles.field} ${styles.fullSpan}`}>
                <label htmlFor="adm-terms" className={styles.checkboxRow}>
                  <input id="adm-terms" type="checkbox" {...register('terms')} />
                  <span>
                    I confirm all details provided are accurate and I agree to SK Classes admission terms &amp; conditions.
                  </span>
                </label>
                {errors.terms && <span className={styles.error}>{errors.terms.message}</span>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className={styles.actions}>
          {step > 1 && (
            <button
              type="button"
              className={styles.backBtn}
              onClick={() => setStep(step - 1)}
            >
              <ArrowLeft size={16} /> Back
            </button>
          )}

          {step < 3 ? (
            <button type="button" className={styles.nextBtn} onClick={handleNext}>
              Save &amp; Continue <ArrowRight size={17} />
            </button>
          ) : (
            <button type="submit" className={styles.nextBtn} disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 size={17} className="animate-spin" /> Submitting...
                </>
              ) : (
                <>
                  Submit Application <Check size={17} />
                </>
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
