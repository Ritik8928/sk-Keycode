'use client';

import { useState } from 'react';
import Link from 'next/link';
import Tilt from 'react-parallax-tilt';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Bot,
  Briefcase,
  Code2,
  Cpu,
  GraduationCap,
  Layers,
  MessageCircle,
  Minus,
  Plus,
  TerminalSquare,
  UserPlus,
} from 'lucide-react';
import AdmissionCard from '@/components/AdmissionCard/AdmissionCard';
import { FadeInUp, ScrollReveal } from '@/components/ui/MotionPrimitives';
import { INSTITUTE_CONFIG, getWhatsAppEnquiryUrl } from '@/lib/api';
import styles from './page.module.css';

const PATH_CATEGORIES = [
  {
    id: 'fullstack',
    label: 'Full Stack Dev',
    tracks: [
      {
        title: 'MERN & Next.js Full Stack',
        tag: '20 Weeks • Job Ready',
        desc: 'Master HTML5, CSS3, TypeScript, React.js, Next.js, Node.js, Express, and MongoDB Atlas from architecture to deployment.',
        href: '/notes/react',
      },
      {
        title: 'Backend APIs & Databases',
        tag: 'Microservices • SQL + NoSQL',
        desc: 'Design scalable REST APIs with JWT authentication, MySQL schemas, MongoDB indexing, and production error handling.',
        href: '/notes/nodejs',
      },
      {
        title: 'JavaScript Deep Dive',
        tag: 'ES6+ • Async Engine',
        desc: 'Closures, promises, event loop, DOM engineering, and hands-on CodeLab execution challenges.',
        href: '/notes/javascript',
      },
    ],
  },
  {
    id: 'ai',
    label: 'AI & Data Science',
    tracks: [
      {
        title: 'Python & Applied AI Engineering',
        tag: '16 Weeks • Trending',
        desc: 'Build LLM-powered applications, prompt pipelines, API integrations, and real Python automation scripts.',
        href: '/notes/machine-learning',
      },
      {
        title: 'Data Science & Analytics',
        tag: 'NumPy • Pandas • ML',
        desc: 'Clean, analyze, and model real datasets with scikit-learn, regression, classification, and visualization.',
        href: '/notes/data-science',
      },
      {
        title: 'Python Mastery Track',
        tag: 'Beginner to Pro',
        desc: 'Complete Python foundations, OOP, file handling, exception architecture, and interview problem solving.',
        href: '/notes/python',
      },
    ],
  },
  {
    id: 'dsa',
    label: 'DSA & Core CS',
    tracks: [
      {
        title: 'Data Structures & Algorithms',
        tag: '100+ Challenges',
        desc: 'Arrays, Linked Lists, Stacks, Trees, Graphs, Dynamic Programming, and timed interview rounds.',
        href: '/notes/dsa',
      },
      {
        title: 'C & C++ Foundations + STL',
        tag: '12 Weeks • Core Systems',
        desc: 'Pointers, memory management, object-oriented programming, STL containers, and competitive logic.',
        href: '/notes/cpp',
      },
      {
        title: 'Java Enterprise + Collections',
        tag: '16 Weeks • Placement Prep',
        desc: 'Core Java OOP, exception handling, multithreading, Streams API, and enterprise design patterns.',
        href: '/notes/java',
      },
    ],
  },
  {
    id: 'databases',
    label: 'Databases & Git',
    tracks: [
      {
        title: 'SQL & MySQL Relational Mastery',
        tag: 'Joins • Indexing • Queries',
        desc: 'Write complex analytical queries, normalized schemas, stored procedures, and ACID transactions.',
        href: '/notes/sql',
      },
      {
        title: 'MongoDB Document Engineering',
        tag: 'Aggregation • Atlas Cloud',
        desc: 'Schema modeling, aggregation pipelines, multi-user data isolation, and Atlas cloud hosting.',
        href: '/notes/mongodb',
      },
      {
        title: 'Git & GitHub Team Workflows',
        tag: 'Branching • Pull Requests',
        desc: 'Real collaborative engineering workflows used in enterprise IT teams like TCS and modern startups.',
        href: '/notes/git-github',
      },
    ],
  },
];

const LEARNER_PERSONAS = [
  {
    id: 'students',
    label: 'College Students',
    quote: 'Build rock-solid CS fundamentals, ace practicals, and clear campus placements with confidence.',
  },
  {
    id: 'graduates',
    label: 'Recent Graduates',
    quote: 'Bridge college theory to production code with DSA mastery, Full Stack projects, and mock interviews.',
  },
  {
    id: 'professionals',
    label: 'Working Professionals',
    quote: 'Upgrade directly into AI development, system design, and modern Full Stack architectures.',
  },
  {
    id: 'switchers',
    label: 'Career Switchers',
    quote: 'Start from zero with personal mentorship from Prof. Sahil Ibrahim Khan and real hands-on labs.',
  },
];

const DEMAND_CHART = [
  { year: '2025', val: 45.6, pct: 39 },
  { year: '2026', val: 55.1, pct: 47 },
  { year: '2027', val: 66.5, pct: 57 },
  { year: '2028', val: 80.4, pct: 69 },
  { year: '2029', val: 97.0, pct: 83 },
  { year: '2030', val: 117.2, pct: 100, peak: true },
];

const SUMMIT_MILESTONES = [
  { title: 'CS Foundations', sub: 'C, C++, Python & clean syntax', tag: 'PHASE 1' },
  { title: 'DSA & Logic', sub: 'Solve 100 coding challenges', tag: 'PHASE 2' },
  { title: 'Full Stack Apps', sub: 'React, Next.js, Node & SQL', tag: 'PHASE 3' },
  { title: 'AI Engineering', sub: 'Applied LLMs & scalable systems', tag: 'PHASE 4' },
];

const FEATURES = [
  {
    icon: BookOpen,
    title: '397+ Structured Chapters',
    text: 'Complete study guides across 20 languages and technologies with crystal-clear code examples.',
    href: '/notes',
    cta: 'Open Learn',
  },
  {
    icon: Code2,
    title: 'CodeLab Monaco Editor',
    text: 'Write and execute JavaScript, Python, C, C++, Java, and SQL directly in your browser.',
    href: '/editor',
    cta: 'Open CodeLab',
  },
  {
    icon: TerminalSquare,
    title: '100 Coding Challenges',
    text: 'Practice Easy, Medium, Hard & Difficult problems in a clean editor built for genuine mastery.',
    href: '/practice',
    cta: 'Solve Challenges',
  },
  {
    icon: Bot,
    title: 'SK Tutor (Streaming AI)',
    text: '24/7 context-aware Groq AI mentor ready to debug code, explain algorithms, and guide your learning.',
    href: '/chatbot',
    cta: 'Ask SK Tutor',
  },
  {
    icon: UserPlus,
    title: 'Join SK Online Admission',
    text: 'Fast 3-step admission generating your official SKC Application ID and B&W stamped receipt.',
    href: '/admission',
    cta: 'Join SK',
  },
  {
    icon: Award,
    title: 'SK Classes Certificate',
    text: 'Solve 10 coding challenges to earn your official stamped Certificate of Completion signed by Prof. Sahil Khan.',
    href: '/practice',
    cta: 'Unlock Certificate',
  },
];

const FAQS = [
  {
    q: 'Who mentors and teaches students at SK Classes?',
    a: `All core tracks at ${INSTITUTE_CONFIG.name} are led by Founder ${INSTITUTE_CONFIG.founderName} — a Professor, former Manager at TCS (Tata Consultancy Services), AI Developer, and Full Stack Developer with 12+ years of real academic and IT industry experience.`,
  },
  {
    q: 'Where is SK Classes located and what batch timings are available?',
    a: `Our institute is located at ${INSTITUTE_CONFIG.address}. We offer flexible Morning, Afternoon, Evening, and Weekend batches for school, college, and working learners.`,
  },
  {
    q: 'How do students unlock the official SK Classes Completion Certificate?',
    a: 'Simply register with your personal Student ID, solve 10 distinct coding challenges from scratch inside the SK Challenges Arena, and your verified Certificate of Completion with Prof. Sahil Khan’s signature & official SK Classes stamp unlocks automatically on your profile.',
  },
  {
    q: 'How can I apply for admission or enquire about fees?',
    a: `Click Join SK (/admission) to submit our 3-step form, or reach out directly via WhatsApp / Phone at ${INSTITUTE_CONFIG.phone} or email ${INSTITUTE_CONFIG.email}.`,
  },
];

export default function HomePage() {
  const [activeCat, setActiveCat] = useState(PATH_CATEGORIES[0].id);
  const [activePersona, setActivePersona] = useState(LEARNER_PERSONAS[0].id);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const selectedCategory = PATH_CATEGORIES.find((c) => c.id === activeCat) || PATH_CATEGORIES[0];
  const selectedPersona = LEARNER_PERSONAS.find((p) => p.id === activePersona) || LEARNER_PERSONAS[0];

  return (
    <div className={styles.page}>
      {/* SECTION 1: CLEAN EDITORIAL HERO + SPOTLIGHT CARD */}
      <section className={styles.hero}>
        <div className={styles.heroGrid}>
          <div className={styles.heroLeft}>
            <FadeInUp>
              <div className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> AI &amp; FULL-STACK ERA &bull; 12+ YEARS AT SK CLASSES
              </div>
            </FadeInUp>

            <FadeInUp delay={0.06}>
              <h1 className={styles.heroTitle}>
                <span className={styles.heroTitleMain}>AI is essential to learn.</span>
                <span className={styles.heroTitleAccent}>Fundamentals get you ready.</span>
              </h1>
            </FadeInUp>

            <FadeInUp delay={0.12}>
              <p className={styles.heroDesc}>
                IT leaders expect engineers to build with AI, while mastering core DSA, Full Stack Web
                Development, and System Design. Learn directly with{' '}
                <strong>{INSTITUTE_CONFIG.founderName}</strong> (Professor, Ex-TCS Manager, AI &amp; Full Stack Developer).
              </p>
            </FadeInUp>

            <FadeInUp delay={0.18}>
              <div className={styles.ctaRow}>
                <Link href="/admission" className={styles.primaryCta}>
                  <GraduationCap size={18} /> Join SK <ArrowRight size={16} />
                </Link>
                <a
                  href={getWhatsAppEnquiryUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.whatsappCta}
                >
                  <span className={styles.whatsappDot}>
                    <MessageCircle size={14} />
                  </span>
                  Enquire on WhatsApp
                </a>
                <Link href="/notes" className={styles.ghostLink}>
                  Browse Courses <ArrowUpRight size={15} />
                </Link>
              </div>
            </FadeInUp>
          </div>

          <FadeInUp delay={0.14}>
            <div className={styles.spotlightCard}>
              <div className={styles.spotlightOverlayContent}>
                <div className={styles.spotlightTag}>KEY OF SUCCESS</div>
                <h2 className={styles.spotlightTitle}>
                  Real Skills.<br />
                  <span className={styles.spotlightHighlight}>Industry Ready.</span>
                </h2>
                <p className={styles.spotlightSub}>
                  12+ Years Mentoring Developers in Panvel &amp; Online
                </p>
                <div className={styles.mentorPill}>
                  <strong>Prof. Sahil Ibrahim Khan</strong>
                  <span>Ex-TCS Manager &bull; AI &amp; Full Stack Dev</span>
                </div>
              </div>
              <div className={styles.spotlightPortraitWrap}>
                <img
                  src="/images/hero-student.jpg"
                  alt="SK Classes Engineering Mentor and Student"
                  className={styles.spotlightImg}
                />
              </div>
            </div>
          </FadeInUp>
        </div>
      </section>

      {/* SECTION 2: CLEAN & COMPACT-FONT EXPANDED ABOUT US */}
      <section className={styles.section}>
        <ScrollReveal>
          <div className={styles.aboutCard}>
            <div className={styles.aboutGrid}>
              <div className={styles.aboutStoryCol}>
                <div className={styles.eyebrow}>
                  <span className={styles.eyebrowDot} /> ABOUT SK CLASSES &bull; KEY OF SUCCESS
                </div>
                <h2 className={styles.aboutHeading}>
                  12+ Years of Academic Depth &amp; Real Enterprise Engineering
                </h2>
                <p className={styles.aboutText}>
                  For more than <strong>12 years</strong>, <strong>SK Classes</strong> has helped students transform
                  from complete beginners into confident software engineers. Founded and led by{' '}
                  <strong>Prof. Sahil Ibrahim Khan</strong>—an experienced <strong>Professor</strong>,{' '}
                  <strong>former Manager at TCS (Tata Consultancy Services)</strong>,{' '}
                  <strong>AI Developer</strong>, and <strong>Full Stack Developer</strong>—every session blends clear
                  concept foundations with real-world enterprise coding standards.
                </p>
                <p className={styles.aboutText}>
                  Rather than memorizing slides, students write real programs, build production full-stack &amp; AI
                  projects, solve 100 structured challenges, and earn verified certifications right on their personal
                  SK KeyCode portfolio.
                </p>
                <div className={styles.aboutMetaRow}>
                  <Link href="/about" className={styles.inlineActionLink}>
                    Read our full story &amp; credentials <ArrowUpRight size={15} />
                  </Link>
                </div>
              </div>

              <div className={styles.aboutBadgesGrid}>
                <div className={styles.credTile}>
                  <GraduationCap size={19} color="#6366f1" />
                  <strong>12+ Years Experience</strong>
                  <span>Over a decade training coders from foundational logic to job-ready mastery.</span>
                </div>
                <div className={styles.credTile}>
                  <Briefcase size={19} color="#10b981" />
                  <strong>Ex-TCS Manager</strong>
                  <span>Proven IT team leadership, software lifecycle &amp; hiring insight from TCS.</span>
                </div>
                <div className={styles.credTile}>
                  <Cpu size={19} color="#f59e0b" />
                  <strong>AI Developer</strong>
                  <span>Practical applied AI, Python automation, LLMs &amp; modern workflows.</span>
                </div>
                <div className={styles.credTile}>
                  <Layers size={19} color="#8b5cf6" />
                  <strong>Professor &amp; Full Stack</strong>
                  <span>End-to-end engineering across Java, C++, Next.js, Node, SQL &amp; MongoDB.</span>
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* SECTION 3: CHOOSE YOUR PATH — EXPLORE TRACKS */}
      <section className={styles.section}>
        <ScrollReveal>
          <div className={styles.sectionTopSplit}>
            <div>
              <div className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> EXPLORE OUR COURSES
              </div>
              <h2 className={styles.sectionHeading}>
                Choose your path.<br />
                <span className={styles.headingAccent}>Build what&apos;s next.</span>
              </h2>
              <p className={styles.sectionSub}>
                From computer science fundamentals to applied AI and Full Stack engineering, pick a structured track.
              </p>
            </div>
            <Link href="/notes" className={styles.inlineActionLink}>
              Browse all 20 tracks <ArrowUpRight size={15} />
            </Link>
          </div>

          <div className={styles.tabShelf} role="tablist" aria-label="Course categories">
            {PATH_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={activeCat === cat.id}
                className={`${styles.shelfTab} ${activeCat === cat.id ? styles.shelfTabActive : ''}`}
                onClick={() => setActiveCat(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className={styles.tracksGrid}>
            {selectedCategory.tracks.map((tr) => (
              <div key={tr.title} className={styles.trackCard}>
                <div className={styles.trackTag}>{tr.tag}</div>
                <h3 className={styles.trackTitle}>{tr.title}</h3>
                <p className={styles.trackDesc}>{tr.desc}</p>
                <div className={styles.trackFooter}>
                  <Link href={tr.href} prefetch={false} className={styles.inlineActionLink}>
                    Explore syllabus <ArrowUpRight size={14} />
                  </Link>
                  <Link href="/admission" className={styles.trackApplyBtn}>
                    Join SK
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </ScrollReveal>
      </section>

      {/* SECTION 4: YOUR NEXT STEP IN TECH + DEMAND GROWTH CHART */}
      <section className={styles.section}>
        <ScrollReveal>
          <div className={styles.roadmapGrid}>
            <div className={styles.roadmapLeft}>
              <div className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> A ROADMAP FOR EVERY LEARNER
              </div>
              <h2 className={styles.sectionHeading}>
                Your next step in tech.<br />
                <span className={styles.headingTeal}>Built from where you are.</span>
              </h2>
              <p className={styles.sectionSub}>
                Start with strong fundamentals, build practical AI &amp; Full Stack projects you can showcase, and grow
                at your own pace.
              </p>

              <div className={styles.personaPills}>
                {LEARNER_PERSONAS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`${styles.personaBtn} ${activePersona === p.id ? styles.personaBtnActive : ''}`}
                    onClick={() => setActivePersona(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className={styles.personaQuote}>{selectedPersona.quote}</div>

              <Link href="/notes" className={styles.inlineActionLink}>
                Find your learning path <ArrowUpRight size={15} />
              </Link>
            </div>

            <div className={styles.chartCard}>
              <div className={styles.eyebrow}>
                <span className={styles.eyebrowDot} style={{ background: '#10b981' }} /> THE OPPORTUNITY AHEAD
              </div>
              <h3 className={styles.chartTitle}>Growing demand for AI &amp; Full Stack engineers.</h3>
              <p className={styles.chartSub}>Projected global skill demand trajectory (2025–2030)</p>

              <div className={styles.barsWrap} role="img" aria-label="Growth trajectory from 2025 to 2030">
                {DEMAND_CHART.map((bar) => (
                  <div key={bar.year} className={styles.barCol}>
                    <span className={styles.barVal}>{bar.val}</span>
                    <div className={styles.barTrack}>
                      <div
                        className={`${styles.barFill} ${bar.peak ? styles.barFillPeak : ''}`}
                        style={{ height: `${bar.pct}%` }}
                      />
                    </div>
                    <span className={styles.barYear}>{bar.year}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* SECTION 5: CAREER SUMMIT PROGRESSION */}
      <section className={styles.section}>
        <ScrollReveal>
          <div className={styles.summitCard}>
            <div className={styles.summitTopRow}>
              <div>
                <div className={styles.summitEyebrow}>THE SK KEYCODE SUMMIT</div>
                <h2 className={styles.summitTitle}>Structured Path from First Program to Job-Ready Portfolio</h2>
              </div>
              <Link href="/practice" className={styles.summitCta}>
                Start 100 Challenges <ArrowRight size={15} />
              </Link>
            </div>

            <div className={styles.summitSteps}>
              {SUMMIT_MILESTONES.map((m, idx) => (
                <div key={m.title} className={styles.summitStep}>
                  <span className={styles.summitStepNum}>0{idx + 1} &bull; {m.tag}</span>
                  <h3 className={styles.summitStepTitle}>{m.title}</h3>
                  <p className={styles.summitStepSub}>{m.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* SECTION 6: ONLINE ADMISSION BANNER */}
      <div className={styles.section}>
        <ScrollReveal>
          <AdmissionCard />
        </ScrollReveal>
      </div>

      {/* SECTION 7: PLATFORM TOOLS ("LEARN SOMETHING. BUILD SOMETHING.") */}
      <section className={styles.section}>
        <ScrollReveal>
          <div className={styles.sectionTopSplit}>
            <div>
              <div className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> LEARN SOMETHING. BUILD SOMETHING.
              </div>
              <h2 className={styles.sectionHeading}>
                Everything you need in <span className={styles.headingAccent}>one platform.</span>
              </h2>
            </div>
            <Link href="/editor" className={styles.inlineActionLink}>
              Open CodeLab Editor <ArrowUpRight size={15} />
            </Link>
          </div>

          <div className={styles.featuresGrid}>
            {FEATURES.map((f, idx) => {
              const Icon = f.icon;
              return (
                <ScrollReveal key={f.title} delay={idx * 0.04}>
                  <Tilt tiltMaxAngleX={5} tiltMaxAngleY={5} glareEnable={false} style={{ height: '100%' }}>
                    <div className={styles.featureCard}>
                      <div className={styles.featureIcon}>
                        <Icon size={20} />
                      </div>
                      <h3 className={styles.featureTitle}>{f.title}</h3>
                      <p className={styles.featureText}>{f.text}</p>
                      <Link href={f.href} prefetch={false} className={styles.inlineActionLink}>
                        {f.cta} <ArrowUpRight size={14} />
                      </Link>
                    </div>
                  </Tilt>
                </ScrollReveal>
              );
            })}
          </div>
        </ScrollReveal>
      </section>

      {/* SECTION 8: FAQ ACCORDION ("A LITTLE CLARITY") */}
      <section className={styles.section}>
        <ScrollReveal>
          <div className={styles.faqWrap}>
            <div className={styles.eyebrow}>
              <span className={styles.eyebrowDot} /> A LITTLE CLARITY
            </div>
            <h2 className={styles.sectionHeading} style={{ marginBottom: 22 }}>
              Questions about SK Classes &amp; learning in today&apos;s AI world?
            </h2>

            <div className={styles.faqList}>
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className={styles.faqItem}>
                    <button
                      type="button"
                      className={styles.faqBtn}
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                    >
                      <span>{item.q}</span>
                      {isOpen ? <Minus size={18} color="#6366f1" /> : <Plus size={18} color="#6366f1" />}
                    </button>
                    {isOpen && <p className={styles.faqAnswer}>{item.a}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        </ScrollReveal>
      </section>

      <Link href="/admission" className={styles.mobileStickyAdmission}>
        <span>Admissions Open 2026</span>
        <span>Join SK →</span>
      </Link>
    </div>
  );
}
