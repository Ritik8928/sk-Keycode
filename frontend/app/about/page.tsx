import { Award, BookCheck, Briefcase, Cpu, GraduationCap, Layers, Mail, MapPin, Phone, Users } from 'lucide-react';
import AdmissionCard from '@/components/AdmissionCard/AdmissionCard';
import { INSTITUTE_CONFIG } from '@/lib/api';
import styles from './page.module.css';

export default function AboutPage() {
  return (
    <div className={styles.wrapper}>
      <div className={styles.hero}>
        <div className={styles.eyebrow}>
          <span className={styles.dot} /> ABOUT {INSTITUTE_CONFIG.name.toUpperCase()} &bull; {INSTITUTE_CONFIG.type.toUpperCase()}
        </div>
        <h1 className={styles.title}>
          12+ Years of Building Real Engineers,{' '}
          <span className={styles.titleAccent}>Not Just Exam Crammers.</span>
        </h1>
        <p className={styles.subtitle}>
          {INSTITUTE_CONFIG.name} has been mentoring computer science students, fresh graduates, and working developers for over{' '}
          <strong>12 years</strong>—combining disciplined classroom teaching with real enterprise software and AI engineering experience.
        </p>
      </div>

      {/* Expanded Founder & Leadership Profile */}
      <section className={styles.founderCard}>
        <div className={styles.founderLeft}>
          <div className={styles.founderBadge}>Founder &amp; Lead Mentor</div>
          <h2 className={styles.founderName}>{INSTITUTE_CONFIG.founderName}</h2>
          <p className={styles.founderRoles}>
            {INSTITUTE_CONFIG.designation} &bull; Former Manager at TCS (Tata Consultancy Services) &bull; AI Developer &bull; Full Stack Developer
          </p>
          <p className={styles.founderStory}>
            With more than <strong>12 years</strong> in technology education and software delivery—including managerial leadership at{' '}
            <strong>TCS (Tata Consultancy Services)</strong> alongside active hands-on development in <strong>Artificial Intelligence</strong> and{' '}
            <strong>Full Stack Web Architecture</strong>—{INSTITUTE_CONFIG.founderName} founded {INSTITUTE_CONFIG.name} to bridge the exact gap between college theory and real tech hiring.
          </p>
          <p className={styles.founderStory}>
            Every student learns directly from production coding standards: writing clean C/C++, Java, and Python, mastering Data Structures &amp; Algorithms from scratch, shipping full-stack projects, and building practical AI workflows.
          </p>
        </div>

        <div className={styles.credentialsGrid}>
          <div className={styles.credItem}>
            <GraduationCap size={19} color="#1d4ed8" />
            <strong>12+ Years Experience</strong>
            <span>Trusted coding institute with a decade-long track record of student growth.</span>
          </div>
          <div className={styles.credItem}>
            <Briefcase size={19} color="#1d4ed8" />
            <strong>Ex-TCS Manager</strong>
            <span>Real enterprise project leadership &amp; IT hiring insights straight from TCS.</span>
          </div>
          <div className={styles.credItem}>
            <Cpu size={19} color="#1d4ed8" />
            <strong>AI Developer</strong>
            <span>Modern LLM workflows, data pipelines &amp; applied AI engineering mentorship.</span>
          </div>
          <div className={styles.credItem}>
            <Layers size={19} color="#1d4ed8" />
            <strong>Full Stack Developer</strong>
            <span>End-to-end architecture across React, Next.js, Node.js, Java, SQL &amp; MongoDB.</span>
          </div>
        </div>
      </section>

      <section className={styles.missionSection}>
        <div className={styles.missionBox}>
          <h2>Our Mission &amp; Learning Objectives</h2>
          <p>
            Our mission is to build strong computer science fundamentals alongside practical full-stack and AI engineering habits so learners can confidently write production software, solve algorithmic interviews, and showcase real project work.
          </p>
        </div>
        <div className={styles.objectivesList}>
          <div className={styles.objectiveItem}>
            <strong>01. Core Foundations</strong>
            <span>Master C, C++, Java, Python, SQL, and Data Structures cleanly from first principles.</span>
          </div>
          <div className={styles.objectiveItem}>
            <strong>02. Hands-On CodeLab</strong>
            <span>Practice concepts immediately in the browser compiler and 100 structured coding challenges.</span>
          </div>
          <div className={styles.objectiveItem}>
            <strong>03. Portfolio &amp; Guidance</strong>
            <span>Build verified projects, track genuine progress, and receive direct faculty mentorship.</span>
          </div>
        </div>
      </section>

      <div className={styles.grid}>
        <div className={styles.card}>
          <Users size={22} color="#1d4ed8" />
          <h2 className={styles.cardTitle}>Small Mentored Batches</h2>
          <p className={styles.cardText}>
            Focused classroom and hybrid batches across Morning, Afternoon, Evening, and Weekend slots with direct 1-on-1 doubt resolution.
          </p>
        </div>

        <div className={styles.card}>
          <BookCheck size={22} color="#1d4ed8" />
          <h2 className={styles.cardTitle}>Concept + Practice First</h2>
          <p className={styles.cardText}>
            Every concept links directly to 397+ structured chapters, our live CodeLab runner, and 100 hand-crafted coding challenges.
          </p>
        </div>

        <div className={styles.card}>
          <Award size={22} color="#1d4ed8" />
          <h2 className={styles.cardTitle}>Verified SK Certification</h2>
          <p className={styles.cardText}>
            Solve 10 challenges cleanly on your own to unlock an official stamped SK Classes Completion Certificate signed by Prof. Sahil Khan.
          </p>
        </div>
      </div>

      {/* Campus & Direct Contact Card */}
      <section className={styles.contactStrip}>
        <div className={styles.contactStripItem}>
          <MapPin size={18} color="#1d4ed8" />
          <div>
            <strong>Campus Address</strong>
            <p>{INSTITUTE_CONFIG.address}</p>
          </div>
        </div>
        <div className={styles.contactStripItem}>
          <Phone size={18} color="#1d4ed8" />
          <div>
            <strong>Mobile &amp; WhatsApp</strong>
            <p>{INSTITUTE_CONFIG.phone}</p>
          </div>
        </div>
        <div className={styles.contactStripItem}>
          <Mail size={18} color="#1d4ed8" />
          <div>
            <strong>Official Email</strong>
            <p>{INSTITUTE_CONFIG.email}</p>
          </div>
        </div>
      </section>

      <AdmissionCard />
    </div>
  );
}
