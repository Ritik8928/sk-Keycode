'use client';

import { INSTITUTE_CONFIG } from '@/lib/api';

export interface AdmissionPDFData {
  applicationId: string;
  fullName: string;
  fatherName: string;
  motherName?: string | null;
  dob: string;
  gender: string;
  email: string;
  mobile: string;
  whatsapp?: string | null;
  address: string;
  city: string;
  state: string;
  pincode: string;
  course: string;
  batchTiming: string;
  education: string;
  submittedAt: string;
  status?: string;
  source?: string | null;
  message?: string | null;
}

function formatReadableDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Loads the official SK Classes stamp and converts it to crisp pure Black & White
 * grayscale on pure white (#FFFFFF) for static B&W PDF output.
 */
async function loadGrayscaleStampDataUrl(src: string): Promise<string | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 420;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);

        const imgData = ctx.getImageData(0, 0, size, size);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          // Lift off-white paper tint to pure white and deepen dark ink for sharp B&W print
          let bw = lum;
          if (lum > 218) bw = 255;
          else bw = Math.max(0, Math.min(255, (lum - 30) * 1.15));
          d[i] = bw;
          d[i + 1] = bw;
          d[i + 2] = bw;
        }
        ctx.putImageData(imgData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Generates and downloads a pure BLACK & WHITE, static A4 Admission Acknowledgment PDF.
 */
export async function generateAdmissionPDF(data: AdmissionPDFData): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF('p', 'mm', 'a4');

  const pageWidth = 210;
  const marginX = 18;
  const contentWidth = pageWidth - marginX * 2;
  let y = 16;

  // Helper: draw solid black/gray horizontal line
  const drawLine = (yPos: number, thickness = 0.3, gray = 0) => {
    doc.setDrawColor(gray, gray, gray);
    doc.setLineWidth(thickness);
    doc.line(marginX, yPos, pageWidth - marginX, yPos);
  };

  // Helper: draw double border rule
  const drawDoubleRule = (yPos: number) => {
    drawLine(yPos, 0.7, 0);
    drawLine(yPos + 1.4, 0.25, 80);
  };

  // Helper: draw labeled key-value row
  const drawField = (label: string, value: string) => {
    if (y > 272) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('times', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(40, 40, 40);
    doc.text(label, marginX + 2, y);

    doc.setFont('times', 'normal');
    doc.setTextColor(0, 0, 0);
    const wrapped = doc.splitTextToSize(`:  ${value || 'N/A'}`, contentWidth - 46);
    doc.text(wrapped, marginX + 46, y);
    y += Math.max(wrapped.length * 5.2, 6);
  };

  const drawSectionHeader = (title: string) => {
    if (y > 260) {
      doc.addPage();
      y = 20;
    }
    y += 2;
    doc.setFillColor(240, 240, 240);
    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.2);
    doc.rect(marginX, y - 4.2, contentWidth, 6.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(0, 0, 0);
    doc.text(title, marginX + 3, y + 0.4);
    y += 6.5;
  };

  // Outer clean B&W border frame
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.5);
  doc.rect(10, 10, 190, 277);

  // Monochrome Logo Emblem (Pure Black & White)
  doc.setFillColor(0, 0, 0);
  doc.rect(pageWidth / 2 - 9, y, 18, 12, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text('SK', pageWidth / 2, y + 8, { align: 'center' });
  y += 16;

  drawDoubleRule(y);
  y += 7;

  // Institute Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(0, 0, 0);
  doc.text(INSTITUTE_CONFIG.name.toUpperCase(), pageWidth / 2, y, { align: 'center' });
  y += 5.5;

  doc.setFont('times', 'italic');
  doc.setFontSize(10.5);
  doc.setTextColor(51, 51, 51);
  doc.text(`"${INSTITUTE_CONFIG.tagline}"`, pageWidth / 2, y, { align: 'center' });
  y += 5.5;

  doc.setFont('times', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(68, 68, 68);
  const addressLines = doc.splitTextToSize(INSTITUTE_CONFIG.address, 140);
  doc.text(addressLines, pageWidth / 2, y, { align: 'center' });
  y += addressLines.length * 4.5;
  doc.text(
    `Phone: ${INSTITUTE_CONFIG.phone}   |   Email: ${INSTITUTE_CONFIG.email}`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 5;

  drawDoubleRule(y);
  y += 9;

  // Document Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(0, 0, 0);
  doc.text('ADMISSION ACKNOWLEDGMENT', pageWidth / 2, y, { align: 'center' });
  y += 2.5;
  drawLine(y, 0.4, 0);
  y += 7;

  // Application ID & Date Box
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.35);
  doc.rect(marginX, y - 4.5, contentWidth, 12);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  doc.text(`Application ID: ${data.applicationId}`, marginX + 4, y + 2.5);

  doc.setFont('times', 'normal');
  doc.setFontSize(10.5);
  doc.text(
    `Date: ${formatReadableDate(data.submittedAt || new Date().toISOString())}`,
    pageWidth - marginX - 4,
    y + 2.5,
    { align: 'right' }
  );
  y += 13;

  // Section 1: Personal Details
  drawSectionHeader('PERSONAL DETAILS');
  drawField('Full Name', data.fullName);
  drawField("Father's Name", data.fatherName);
  if (data.motherName) drawField("Mother's Name", data.motherName);
  drawField('Date of Birth', formatReadableDate(data.dob));
  drawField('Gender', data.gender);

  // Section 2: Contact Details
  drawSectionHeader('CONTACT DETAILS');
  drawField('Email', data.email);
  drawField('Mobile', `+91 ${data.mobile}`);
  if (data.whatsapp) drawField('WhatsApp', `+91 ${data.whatsapp}`);
  drawField('Address', data.address);
  drawField('City, State', `${data.city}, ${data.state}`);
  drawField('PIN Code', data.pincode);

  // Section 3: Course Details
  drawSectionHeader('COURSE DETAILS');
  drawField('Course Interested', data.course);
  drawField('Preferred Batch', data.batchTiming);
  drawField('Current Education', data.education);

  y += 2;
  drawLine(y, 0.35, 80);
  y += 7;

  // Status Box
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.4);
  doc.rect(marginX, y - 4, contentWidth, 35);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  doc.text('STATUS: APPLICATION IN PROCESS', marginX + 4, y + 2);

  doc.setFont('times', 'normal');
  doc.setFontSize(9.8);
  doc.setTextColor(34, 34, 34);
  const engMsg =
    '"Your admission is in process. We will let you know soon. Please keep your Application ID safe for future reference."';
  const engLines = doc.splitTextToSize(engMsg, contentWidth - 8);
  doc.text(engLines, marginX + 4, y + 8.5);

  doc.setFont('times', 'italic');
  doc.setFontSize(9.5);
  doc.setTextColor(68, 68, 68);
  const hinMsg =
    '"Aapki admission process me hai. Hum aapko jald hi inform karenge. Kripya apna Application ID sambhal kar rakhein."';
  const hinLines = doc.splitTextToSize(hinMsg, contentWidth - 8);
  doc.text(hinLines, marginX + 4, y + 20.5);

  y += 40;

  // Signature & Seal Row
  if (y > 240) {
    doc.addPage();
    y = 24;
  }

  doc.setFont('times', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text('___________________________', marginX + 2, y + 12);
  doc.setFont('helvetica', 'bold');
  doc.text('Authorized Signatory', marginX + 2, y + 17);
  doc.setFont('times', 'normal');
  doc.text(INSTITUTE_CONFIG.name, marginX + 2, y + 21.5);

  // Official Circular SK Classes B&W Stamp / Seal
  const stampDataUrl = await loadGrayscaleStampDataUrl('/images/sk-stamp.jpg');
  if (stampDataUrl) {
    doc.addImage(stampDataUrl, 'PNG', pageWidth - marginX - 34, y - 5, 30, 30);
  } else {
    doc.setDrawColor(102, 102, 102);
    doc.setLineWidth(0.3);
    doc.rect(pageWidth - marginX - 38, y - 2, 36, 20);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(102, 102, 102);
    doc.text('INSTITUTE SEAL', pageWidth - marginX - 20, y + 9, { align: 'center' });
  }

  y += 28;
  drawLine(y, 0.25, 120);
  y += 5;

  // Computer-generated disclaimer & copyright
  doc.setFont('times', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(85, 85, 85);
  doc.text(
    'This is a computer-generated document. No signature required for acknowledgment purposes.',
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 4.5;
  doc.setFont('times', 'normal');
  doc.text(
    `Generated on: ${formatDateTime(new Date().toISOString())}   |   © ${INSTITUTE_CONFIG.name} ${new Date().getFullYear()}`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );

  doc.save(`SK-Classes-Admission-${data.applicationId}.pdf`);
}

/**
 * Static Black & White A4 preview card rendered on the /admission/success page.
 */
export function AdmissionPDFPreview({ data }: { data: AdmissionPDFData }) {
  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        color: '#000000',
        border: '2px solid #000000',
        padding: '28px 24px',
        maxWidth: '640px',
        width: '100%',
        margin: '0 auto',
        fontFamily: 'Georgia, Times New Roman, serif',
        boxShadow: '0 14px 40px rgba(0,0,0,0.35)',
        filter: 'grayscale(100%)',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: '14px' }}>
        <div
          style={{
            display: 'inline-block',
            backgroundColor: '#000000',
            color: '#ffffff',
            fontFamily: 'Arial, sans-serif',
            fontWeight: 800,
            padding: '6px 14px',
            fontSize: '15px',
            letterSpacing: '2px',
            marginBottom: '10px',
          }}
        >
          SK
        </div>
        <div style={{ borderTop: '2px solid #000', borderBottom: '1px solid #555', height: '4px', marginBottom: '12px' }} />
        <h3 style={{ fontFamily: 'Arial, sans-serif', fontWeight: 800, fontSize: '18px', letterSpacing: '1px', margin: 0 }}>
          {INSTITUTE_CONFIG.name.toUpperCase()}
        </h3>
        <p style={{ fontStyle: 'italic', fontSize: '13px', color: '#333333', margin: '2px 0 6px' }}>
          &ldquo;{INSTITUTE_CONFIG.tagline}&rdquo;
        </p>
        <p style={{ fontSize: '11px', color: '#444444', margin: 0 }}>{INSTITUTE_CONFIG.address}</p>
        <p style={{ fontSize: '11px', color: '#444444', margin: '2px 0 10px' }}>
          Phone: {INSTITUTE_CONFIG.phone} | Email: {INSTITUTE_CONFIG.email}
        </p>
        <div style={{ borderTop: '2px solid #000', borderBottom: '1px solid #555', height: '4px' }} />
      </div>

      <div style={{ textAlign: 'center', margin: '12px 0' }}>
        <strong style={{ fontFamily: 'Arial, sans-serif', fontSize: '14px', borderBottom: '1px solid #000', paddingBottom: '2px' }}>
          ADMISSION ACKNOWLEDGMENT
        </strong>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          border: '1px solid #000',
          padding: '8px 12px',
          fontSize: '12.5px',
          marginBottom: '14px',
          fontFamily: 'Arial, sans-serif',
        }}
      >
        <span><strong>Application ID:</strong> {data.applicationId}</span>
        <span><strong>Date:</strong> {formatReadableDate(data.submittedAt)}</span>
      </div>

      <div style={{ fontSize: '12.5px', lineHeight: 1.7 }}>
        <div style={{ background: '#eee', padding: '3px 8px', fontWeight: 700, fontFamily: 'Arial, sans-serif', fontSize: '11px', marginBottom: '6px' }}>
          PERSONAL DETAILS
        </div>
        <div><strong>Full Name:</strong> {data.fullName}</div>
        <div><strong>Father&apos;s Name:</strong> {data.fatherName}</div>
        <div><strong>Date of Birth:</strong> {formatReadableDate(data.dob)} | <strong>Gender:</strong> {data.gender}</div>

        <div style={{ background: '#eee', padding: '3px 8px', fontWeight: 700, fontFamily: 'Arial, sans-serif', fontSize: '11px', margin: '10px 0 6px' }}>
          CONTACT &amp; COURSE DETAILS
        </div>
        <div><strong>Email:</strong> {data.email} | <strong>Mobile:</strong> +91 {data.mobile}</div>
        <div><strong>Address:</strong> {data.address}, {data.city}, {data.state} - {data.pincode}</div>
        <div><strong>Course Interested:</strong> {data.course} | <strong>Batch:</strong> {data.batchTiming}</div>
      </div>

      <div style={{ border: '1px solid #000', padding: '10px 12px', marginTop: '14px', fontSize: '12px' }}>
        <strong style={{ fontFamily: 'Arial, sans-serif', display: 'block', marginBottom: '4px' }}>
          STATUS: APPLICATION IN PROCESS
        </strong>
        <p style={{ margin: '0 0 6px', color: '#222' }}>
          &ldquo;Your admission is in process. We will let you know soon. Please keep your Application ID safe for future reference.&rdquo;
        </p>
        <p style={{ margin: 0, fontStyle: 'italic', color: '#444' }}>
          &ldquo;Aapki admission process me hai. Hum aapko jald hi inform karenge. Kripya apna Application ID sambhal kar rakhein.&rdquo;
        </p>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '18px', fontSize: '11px' }}>
        <div>
          <div>______________________</div>
          <strong style={{ fontFamily: 'Arial, sans-serif' }}>Authorized Signatory</strong>
          <div>{INSTITUTE_CONFIG.name}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <img
            src="/images/sk-stamp.jpg"
            alt="SK Classes Authorized Signature Stamp"
            style={{
              width: '84px',
              height: '84px',
              objectFit: 'contain',
              filter: 'grayscale(100%) contrast(1.3)',
              mixBlendMode: 'multiply',
            }}
          />
        </div>
      </div>

      <div style={{ borderTop: '1px solid #999', marginTop: '14px', paddingTop: '8px', textAlign: 'center', fontSize: '10px', color: '#555' }}>
        This is a computer-generated document. No signature required for acknowledgment purposes.
      </div>
    </div>
  );
}
