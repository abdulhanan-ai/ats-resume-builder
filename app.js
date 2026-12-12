/* ATS Resume Builder + Job Match Checker
   Pure HTML/CSS/vanilla JS. All data stays in the browser. */
'use strict';

/* ---------------- Pure helpers (unit-tested in Node) ---------------- */

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#. ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function countWords(text) {
  var clean = String(text || '').trim();
  if (!clean) return 0;
  return clean.split(/\s+/).length;
}

function splitList(text) {
  return String(text || '')
    .split(/[,\n]/)
    .map(function (item) { return item.trim(); })
    .filter(Boolean);
}

function splitBullets(text) {
  return String(text || '')
    .split('\n')
    .map(function (line) { return line.replace(/^[-•*]\s*/, '').trim(); })
    .filter(Boolean);
}

/* Skills / keywords dictionary used by the Job Match Checker.
   Matched against the job description first, then compared with the resume. */
var SKILL_KEYWORDS = [
  'javascript','typescript','python','java','c++','c#','php','ruby','go','rust','kotlin','swift',
  'html','css','react','angular','vue','node.js','express','django','flask','laravel','spring',
  'sql','mysql','postgresql','mongodb','firebase','sqlite','redis','graphql','rest api','api',
  'git','github','gitlab','docker','kubernetes','linux','aws','azure','google cloud','ci/cd',
  'android','ios','flutter','react native','wordpress','shopify','seo','google analytics',
  'machine learning','data analysis','data science','excel','power bi','tableau','figma',
  'photoshop','illustrator','canva','ui design','ux design','responsive design','testing',
  'unit testing','debugging','agile','scrum','jira','project management','communication',
  'teamwork','leadership','problem solving','time management','customer service','sales',
  'marketing','social media','content writing','copywriting','email marketing','accounting',
  'bookkeeping','data entry','microsoft office','word','powerpoint','presentation','research',
  'teaching','training','support','troubleshooting','networking','cybersecurity','cloud',
  'database','frontend','front-end','backend','back-end','full stack','web development',
  'mobile development','software development','algorithms','data structures','oop',
  'object oriented','version control','automation','scripting','bash','powershell',
  'digital marketing','keyword research','link building','on-page seo','technical seo',
  'video editing','graphic design','illustration','animation','branding','advertising',
  'negotiation','public speaking','writing','editing','translation','urdu','english',
  'inventory','logistics','operations','quality assurance','documentation','reporting',
  'budgeting','forecasting','crm','erp','sap','tally','quickbooks','reception','administration'
];

var STOPWORDS = {};
('the and for with you your our are will have has this that from they them then than into ' +
 'about over under more most other some such only also can all any per via etc who whom what ' +
 'when where which while would should could their there these those been being were was is am ' +
 'an as at be by do if in it its of on or to we us job work role team years year experience ' +
 'required requirements responsibilities qualifications candidate candidates apply application ' +
 'opportunity company looking seeking join help ensure including include includes ability able ' +
 'strong good excellent great new using use used day days time full part based well within across'
).split(' ').forEach(function (word) { STOPWORDS[word] = true; });

function keywordInText(keyword, normalizedText) {
  var haystack = ' ' + normalizedText + ' ';
  var needle = ' ' + normalizeText(keyword) + ' ';
  return haystack.indexOf(needle) !== -1;
}

/* Extract important keywords from a job description:
   1) known skills from the dictionary that appear in the JD
   2) frequent meaningful words (stopword-filtered) as a supplement */
function extractKeywords(jobDescription, limit) {
  limit = limit || 40;
  var normalized = normalizeText(jobDescription);
  if (!normalized) return [];

  var found = [];
  var seen = {};
  SKILL_KEYWORDS.forEach(function (skill) {
    if (keywordInText(skill, normalized) && !seen[skill]) {
      seen[skill] = true;
      found.push(skill);
    }
  });

  var freq = {};
  normalized.split(' ').forEach(function (word) {
    var clean = word.replace(/^\.+|\.+$/g, '');
    if (clean.length < 4 || STOPWORDS[clean] || /^\d+$/.test(clean)) return;
    freq[clean] = (freq[clean] || 0) + 1;
  });
  Object.keys(freq)
    .filter(function (word) { return freq[word] >= 2 && !seen[word]; })
    .sort(function (a, b) { return freq[b] - freq[a]; })
    .forEach(function (word) {
      if (found.length < limit) { seen[word] = true; found.push(word); }
    });

  return found.slice(0, limit);
}

function computeMatch(keywords, resumeText) {
  var normalizedResume = normalizeText(resumeText);
  var matched = [];
  var missing = [];
  (keywords || []).forEach(function (keyword) {
    if (keywordInText(keyword, normalizedResume)) matched.push(keyword);
    else missing.push(keyword);
  });
  var total = matched.length + missing.length;
  var percent = total === 0 ? 0 : Math.round((matched.length / total) * 100);
  return { matched: matched, missing: missing, percent: percent, total: total };
}

var ACTION_VERBS = [
  'built','developed','designed','created','improved','increased','reduced','managed','led',
  'helped','launched','delivered','implemented','automated','optimized','achieved','organized',
  'trained','supported','maintained','tested','deployed','wrote','analyzed','researched'
];

function allBullets(data) {
  var bullets = [];
  ['experience', 'projects'].forEach(function (section) {
    (data[section] || []).forEach(function (entry) {
      splitBullets(entry.bullets).forEach(function (b) { bullets.push(b); });
      if (entry.description) bullets.push(entry.description);
    });
  });
  return bullets;
}

function resumePlainText(data) {
  var parts = [
    data.name, data.title, data.email, data.phone, data.city,
    data.linkedin, data.github, data.portfolio, data.summary,
    data.skills, data.languages, data.certifications
  ];
  (data.education || []).forEach(function (e) {
    parts.push(e.degree, e.institute, e.years, e.grade);
  });
  (data.experience || []).forEach(function (e) {
    parts.push(e.role, e.company, e.dates, e.bullets);
  });
  (data.projects || []).forEach(function (p) {
    parts.push(p.name, p.tech, p.link, p.bullets);
  });
  return parts.filter(Boolean).join('\n');
}

/* Completeness / ATS checklist. Each item: pass or warn, with a tip. */
function completenessChecks(data) {
  var checks = [];
  function add(label, pass, tip) {
    checks.push({ label: label, status: pass ? 'pass' : 'warn', tip: tip });
  }
  var bullets = allBullets(data);
  var bulletText = bullets.join(' ').toLowerCase();
  var summaryWords = countWords(data.summary);
  var skillCount = splitList(data.skills).length;
  var totalWords = countWords(resumePlainText(data));
  var hasActionVerb = ACTION_VERBS.some(function (verb) {
    return new RegExp('\\b' + verb + '\\b').test(bulletText);
  });
  var hasNumbers = /\d/.test(bulletText);

  add('Contact details complete',
    Boolean(data.name && data.email && data.phone),
    'Add your name, a professional email, and a phone number so employers can reach you.');
  add('Professional summary added',
    summaryWords >= 25 && summaryWords <= 90,
    'Write 2–4 lines (about 25–90 words): who you are, top skills, and the role you want.');
  add('Enough skills listed',
    skillCount >= 6,
    'List at least 6 relevant skills, using the same words as the job description where honest.');
  add('Education added',
    (data.education || []).some(function (e) { return e.degree || e.institute; }),
    'Add your degree and institute so ATS and employers can see your background.');
  add('Experience or projects added',
    (data.experience || []).some(function (e) { return e.role || e.company; }) ||
    (data.projects || []).some(function (p) { return p.name; }),
    'Add work experience, or projects if you are a student. Projects count as proof of skill.');
  add('Action verbs used',
    hasActionVerb,
    'Start bullet points with action verbs: Built, Developed, Improved, Managed, Helped.');
  add('Numbers and results included',
    hasNumbers,
    'Add numbers where you can: users, marks, percentage, time saved, or items completed.');
  add('Resume length reasonable',
    totalWords >= 150 && totalWords <= 900,
    'Aim for roughly one page. Too short looks empty; too long gets skipped.');

  return checks;
}

function emptyData() {
  return {
    name: '', title: '', email: '', phone: '', city: '',
    linkedin: '', github: '', portfolio: '',
    summary: '', skills: '', languages: '', certifications: '',
    education: [], experience: [], projects: []
  };
}

/* Clearly fictional sample person for demonstration. */
function sampleData() {
  return {
    name: 'Ayesha Khan (Sample)',
    title: 'Junior Web Developer',
    email: 'ayesha.sample@example.com',
    phone: '+92 300 0000000',
    city: 'Lahore, Pakistan',
    linkedin: 'linkedin.com/in/sample-profile',
    github: 'github.com/sample-profile',
    portfolio: '',
    summary: 'Computer Science graduate skilled in HTML, CSS and JavaScript with hands-on project experience building responsive websites. Comfortable with Git, GitHub and basic SEO. Looking for a junior web developer role where I can grow with a product team.',
    skills: 'HTML, CSS, JavaScript, React, Git, GitHub, Responsive Design, SEO, Problem Solving, Teamwork, Communication',
    languages: 'Urdu (Native), English (Professional)',
    certifications: 'freeCodeCamp Responsive Web Design',
    education: [
      { degree: 'BS Computer Science', institute: 'Sample University, Lahore', years: '2021 – 2025', grade: 'CGPA 3.4 / 4.0' }
    ],
    experience: [
      {
        role: 'Web Development Intern', company: 'Sample Software House', dates: 'Jun 2025 – Aug 2025',
        bullets: 'Built 5 responsive landing pages with HTML, CSS and JavaScript\nImproved page load time by 30% by compressing images\nWorked with a team of 4 using Git and GitHub'
      }
    ],
    projects: [
      {
        name: 'Online Book Store', tech: 'HTML, CSS, JavaScript', link: 'example.com/book-store',
        bullets: 'Developed a book store website with search and cart features\nDesigned a mobile-friendly layout used by 200+ demo visitors'
      },
      {
        name: 'Personal Portfolio Website', tech: 'HTML, CSS, JavaScript', link: 'example.com/portfolio',
        bullets: 'Created a portfolio site to showcase projects and skills\nAdded SEO basics including meta tags and semantic HTML'
      }
    ]
  };
}


/* ---------------- One-page PDF generator (no print dialog) ----------------
   Builds a real PDF with selectable text using the built-in Helvetica
   family. No date, time, page title or URL is written anywhere. */

var PDF_PAGE_WIDTH = 595.28;   /* A4 in points */
var PDF_PAGE_HEIGHT = 841.89;
var PDF_MARGIN = 40;

function hexToRgb(hex) {
  var clean = String(hex || '#1d4ed8').replace('#', '');
  if (clean.length === 3) {
    clean = clean.split('').map(function (c) { return c + c; }).join('');
  }
  var num = parseInt(clean, 16);
  if (isNaN(num)) num = 0x1d4ed8;
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function tintRgb(rgb, amount) {
  return rgb.map(function (v) { return v + (1 - v) * amount; });
}

/* Approximate Helvetica character widths (fractions of font size),
   with a small safety factor so wrapped lines never overflow. */
function pdfCharWidth(ch, bold) {
  var w;
  if (ch === ' ') w = 0.278;
  else if ('ilj.,:;\'|!'.indexOf(ch) !== -1) w = 0.30;
  else if ('ftr()[]{}-'.indexOf(ch) !== -1) w = 0.36;
  else if (ch === '•') w = 0.35;
  else if ('mwMW'.indexOf(ch) !== -1) w = 0.92;
  else if (ch >= 'A' && ch <= 'Z') w = 0.68;
  else if (ch >= '0' && ch <= '9') w = 0.556;
  else w = 0.52;
  return w * (bold ? 1.04 : 1) * 1.03;
}

function pdfTextWidth(text, size, bold) {
  var total = 0;
  var str = String(text || '');
  for (var i = 0; i < str.length; i++) total += pdfCharWidth(str[i], bold);
  return total * size;
}

function wrapPdfText(text, maxWidth, size, bold) {
  var words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) return [];
  var lines = [];
  var line = '';
  words.forEach(function (word) {
    var candidate = line ? line + ' ' + word : word;
    if (pdfTextWidth(candidate, size, bold) <= maxWidth || !line) {
      /* A single very long word is hard-split so it can never overflow. */
      while (pdfTextWidth(word, size, bold) > maxWidth && word.length > 1) {
        var cut = word.length - 1;
        while (cut > 1 && pdfTextWidth(word.slice(0, cut), size, bold) > maxWidth) cut--;
        if (line) { lines.push(line); line = ''; }
        lines.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      line = line ? line + ' ' + word : word;
    } else {
      lines.push(line);
      line = word;
    }
  });
  if (line) lines.push(line);
  return lines;
}

/* Lay the resume out as draw operations at a given scale.
   Coordinates are points from the top-left of the A4 page. */
function layoutResume(data, scale, options) {
  options = options || {};
  var template = options.template || 'classic';
  var accent = hexToRgb(options.accent || '#1d4ed8');
  var dark = [0.10, 0.10, 0.10];
  var gray = [0.30, 0.30, 0.30];
  var s = scale;
  var margin = PDF_MARGIN;
  var width = PDF_PAGE_WIDTH - margin * 2;
  var ops = [];
  var y = margin;
  var lineFactor = 1.28 + 0.17 * Math.min(1, s);
  var centered = template === 'minimal';

  function addText(text, opts) {
    opts = opts || {};
    var size = (opts.size || 10.2) * s;
    var bold = Boolean(opts.bold);
    var maxWidth = opts.maxWidth || width;
    var lines = wrapPdfText(text, maxWidth, size, bold);
    lines.forEach(function (line) {
      var x = opts.x != null ? opts.x : margin;
      if (opts.align === 'center') {
        x = margin + (width - pdfTextWidth(line, size, bold)) / 2;
      } else if (opts.align === 'right') {
        x = margin + width - pdfTextWidth(line, size, bold);
      }
      ops.push({
        type: 'text', text: line, x: x, y: y, size: size,
        font: opts.font || (bold ? 'bold' : 'regular'),
        color: opts.color || dark
      });
      y += size * (opts.lineFactor || lineFactor);
    });
    if (opts.spaceAfter) y += opts.spaceAfter * s;
    return lines.length;
  }

  function addHeading(label) {
    y += 13 * s;
    var size = 11 * s;
    var headingColor = template === 'minimal' ? dark : accent;
    if (template === 'modern') {
      ops.push({ type: 'rect', x: margin, y: y - 3 * s, w: width, h: size + 9 * s, color: tintRgb(accent, 0.90) });
      ops.push({ type: 'text', text: label.toUpperCase(), x: margin + 7 * s, y: y + 1.5 * s, size: size, font: 'bold', color: headingColor });
      y += size + 13 * s;
    } else {
      ops.push({ type: 'text', text: label.toUpperCase(), x: margin, y: y, size: size, font: 'bold', color: headingColor });
      y += size + 4 * s;
      ops.push({
        type: 'line', x1: margin, x2: margin + width, y: y,
        width: Math.max(0.6, 1.3 * s),
        color: template === 'minimal' ? [0.72, 0.72, 0.72] : accent
      });
      y += 7 * s;
    }
  }

  function addBullets(text) {
    splitBullets(text).forEach(function (bullet) {
      var size = 10.2 * s;
      var lines = wrapPdfText(bullet, width - 15 * s, size, false);
      lines.forEach(function (line, i) {
        if (i === 0) {
          ops.push({ type: 'text', text: '•', x: margin + 2 * s, y: y, size: size, font: 'regular', color: dark });
        }
        ops.push({ type: 'text', text: line, x: margin + 15 * s, y: y, size: size, font: 'regular', color: dark });
        y += size * lineFactor;
      });
      y += 1.5 * s;
    });
  }

  function addEntryHead(title, dates) {
    var size = 10.8 * s;
    var dateText = dates || '';
    var dateWidth = dateText ? pdfTextWidth(dateText, 9.5 * s, false) : 0;
    if (dateText && pdfTextWidth(title, size, true) + dateWidth + 16 * s <= width) {
      ops.push({ type: 'text', text: title, x: margin, y: y, size: size, font: 'bold', color: dark });
      ops.push({ type: 'text', text: dateText, x: margin + width - dateWidth, y: y + 1 * s, size: 9.5 * s, font: 'regular', color: gray });
      y += size * lineFactor;
    } else {
      addText(title, { size: 10.8, bold: true });
      if (dateText) addText(dateText, { size: 9.5, color: gray });
    }
  }

  /* Header block */
  var headStartY = y;
  var nameSize = template === 'modern' ? 26 : template === 'minimal' ? 22 : 24;
  addText(data.name || 'Your Name', {
    size: nameSize, bold: true, align: centered ? 'center' : 'left',
    x: template === 'modern' ? margin + 14 * s : margin,
    maxWidth: template === 'modern' ? width - 14 * s : width,
    lineFactor: 1.15
  });
  if (data.title) {
    addText(data.title, {
      size: 12, bold: true, color: accent, align: centered ? 'center' : 'left',
      x: template === 'modern' ? margin + 14 * s : margin,
      maxWidth: template === 'modern' ? width - 14 * s : width
    });
  }
  var contact = [data.email, data.phone, data.city, data.linkedin, data.github, data.portfolio]
    .filter(function (v) { return v && String(v).trim(); })
    .map(function (v) { return String(v).trim(); }).join('  |  ');
  if (contact) {
    y += 3 * s;
    addText(contact, {
      size: 9.5, color: gray, align: centered ? 'center' : 'left',
      x: template === 'modern' ? margin + 14 * s : margin,
      maxWidth: template === 'modern' ? width - 14 * s : width
    });
  }
  if (template === 'modern') {
    ops.unshift({ type: 'rect', x: margin, y: headStartY, w: 4.5 * s, h: y - headStartY, color: accent });
  }

  if (data.summary && data.summary.trim()) {
    addHeading('Summary');
    addText(data.summary.trim(), { size: 10.2 });
  }

  var skills = splitList(data.skills);
  if (skills.length) {
    addHeading('Skills');
    addText(skills.join('  •  '), { size: 10.2 });
  }

  var education = (data.education || []).filter(function (e) { return e.degree || e.institute; });
  if (education.length) {
    addHeading('Education');
    education.forEach(function (e) {
      addEntryHead(e.degree || e.institute, e.years);
      var sub = [e.degree ? e.institute : '', e.grade].filter(Boolean).join(' — ');
      if (sub) addText(sub, { size: 10, font: 'italic', color: gray });
      y += 5 * s;
    });
  }

  var experience = (data.experience || []).filter(function (e) { return e.role || e.company; });
  if (experience.length) {
    addHeading('Experience');
    experience.forEach(function (e) {
      addEntryHead(e.role || e.company, e.dates);
      if (e.company && e.role) addText(e.company, { size: 10, font: 'italic', color: gray });
      addBullets(e.bullets);
      y += 5 * s;
    });
  }

  var projects = (data.projects || []).filter(function (p) { return p.name; });
  if (projects.length) {
    addHeading('Projects');
    projects.forEach(function (p) {
      addEntryHead(p.name, '');
      var sub = [p.tech, p.link].filter(Boolean).join(' — ');
      if (sub) addText(sub, { size: 10, font: 'italic', color: gray });
      addBullets(p.bullets);
      y += 5 * s;
    });
  }

  var languages = splitList(data.languages);
  if (languages.length) {
    addHeading('Languages');
    addText(languages.join('  •  '), { size: 10.2 });
  }

  var certifications = splitList(data.certifications);
  if (certifications.length) {
    addHeading('Certifications');
    certifications.forEach(function (cert) { addBullets(cert); });
  }

  return { ops: ops, height: y + 34, scale: s };
}

/* Find the largest scale (up to 1) at which the resume fits one A4 page.
   Extremely long resumes keep shrinking so they still fit exactly one page. */
function computeResumeFit(data, options) {
  var full = layoutResume(data, 1, options);
  if (full.height <= PDF_PAGE_HEIGHT) {
    return { scale: 1, layout: full, dense: false };
  }
  var low = 0.15, high = 1, best = null;
  for (var i = 0; i < 28; i++) {
    var mid = (low + high) / 2;
    var attempt = layoutResume(data, mid, options);
    if (attempt.height <= PDF_PAGE_HEIGHT) {
      best = attempt;
      low = mid;
    } else {
      high = mid;
    }
  }
  if (!best) {
    var scale = 0.15;
    best = layoutResume(data, scale, options);
    var guard = 0;
    while (best.height > PDF_PAGE_HEIGHT && guard < 40) {
      scale *= (PDF_PAGE_HEIGHT / best.height) * 0.99;
      best = layoutResume(data, scale, options);
      guard++;
    }
  }
  return { scale: best.scale, layout: best, dense: best.scale < 0.72 };
}

/* Map common characters to WinAnsiEncoding byte values; drop the rest. */
var WINANSI_MAP = {
  '•': 0x95, '–': 0x96, '—': 0x97, '‘': 0x91, '’': 0x92,
  '“': 0x93, '”': 0x94, '…': 0x85, '™': 0x99, '✓': 0x95,
  '→': 0xAE, ' ': 0xA0
};
function pdfEscapeText(text) {
  var out = '';
  var str = String(text == null ? '' : text);
  for (var i = 0; i < str.length; i++) {
    var ch = str[i];
    var code = str.charCodeAt(i);
    if (WINANSI_MAP[ch] != null) {
      out += String.fromCharCode(WINANSI_MAP[ch]);
    } else if (code >= 32 && code <= 255 && code !== 127) {
      out += ch;
    } else if (ch === '\t') {
      out += ' ';
    }
    /* anything else is unsupported in WinAnsi and is removed safely */
  }
  return out.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function pdfNum(n) {
  return String(Math.round(n * 100) / 100);
}

function generateResumePdf(data, options) {
  var fit = computeResumeFit(data, options);
  var fontIds = { regular: 'F1', bold: 'F2', italic: 'F3', bolditalic: 'F4' };
  var stream = '';

  fit.layout.ops.forEach(function (op) {
    if (op.type === 'rect') {
      stream += pdfNum(op.color[0]) + ' ' + pdfNum(op.color[1]) + ' ' + pdfNum(op.color[2]) + ' rg ' +
        pdfNum(op.x) + ' ' + pdfNum(PDF_PAGE_HEIGHT - op.y - op.h) + ' ' +
        pdfNum(op.w) + ' ' + pdfNum(op.h) + ' re f\n';
    } else if (op.type === 'line') {
      stream += pdfNum(op.color[0]) + ' ' + pdfNum(op.color[1]) + ' ' + pdfNum(op.color[2]) + ' RG ' +
        pdfNum(op.width) + ' w ' + pdfNum(op.x1) + ' ' + pdfNum(PDF_PAGE_HEIGHT - op.y) +
        ' m ' + pdfNum(op.x2) + ' ' + pdfNum(PDF_PAGE_HEIGHT - op.y) + ' l S\n';
    } else if (op.type === 'text') {
      var baseline = PDF_PAGE_HEIGHT - op.y - op.size * 0.92;
      stream += 'BT /' + fontIds[op.font] + ' ' + pdfNum(op.size) + ' Tf ' +
        pdfNum(op.color[0]) + ' ' + pdfNum(op.color[1]) + ' ' + pdfNum(op.color[2]) + ' rg ' +
        pdfNum(op.x) + ' ' + pdfNum(baseline) + ' Td (' + pdfEscapeText(op.text) + ') Tj ET\n';
    }
  });

  var objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PDF_PAGE_WIDTH + ' ' + PDF_PAGE_HEIGHT + '] ' +
      '/Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R /F4 8 0 R >> >> /Contents 4 0 R >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-BoldOblique /Encoding /WinAnsiEncoding >>'
  ];

  var pdf = '%PDF-1.4\n';
  var offsets = [];
  objects.forEach(function (body, index) {
    offsets.push(pdf.length);
    pdf += (index + 1) + ' 0 obj\n' + body + '\nendobj\n';
  });
  var xrefStart = pdf.length;
  pdf += 'xref\n0 ' + (objects.length + 1) + '\n';
  pdf += '0000000000 65535 f \n';
  offsets.forEach(function (offset) {
    var padded = String(offset);
    while (padded.length < 10) padded = '0' + padded;
    pdf += padded + ' 00000 n \n';
  });
  pdf += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\n' +
    'startxref\n' + xrefStart + '\n%%EOF';

  var bytes = new Uint8Array(pdf.length);
  for (var i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
  return bytes;
}

function resumeFileName(data) {
  var name = String((data && data.name) || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (name ? name + '-Resume' : 'Resume') + '.pdf';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    escapeHtml: escapeHtml,
    normalizeText: normalizeText,
    countWords: countWords,
    splitList: splitList,
    splitBullets: splitBullets,
    extractKeywords: extractKeywords,
    computeMatch: computeMatch,
    completenessChecks: completenessChecks,
    resumePlainText: resumePlainText,
    emptyData: emptyData,
    sampleData: sampleData,
    SKILL_KEYWORDS: SKILL_KEYWORDS,
    layoutResume: layoutResume,
    computeResumeFit: computeResumeFit,
    generateResumePdf: generateResumePdf,
    resumeFileName: resumeFileName,
    pdfEscapeText: pdfEscapeText,
    PDF_PAGE_HEIGHT: PDF_PAGE_HEIGHT
  };
}

/* ---------------- Browser app ---------------- */

if (typeof document !== 'undefined') {
  var STORAGE_KEY = 'atsResumeBuilderData';
  var state = {
    data: emptyData(),
    template: 'classic',
    accent: '#1d4ed8'
  };

  var SECTION_CONFIG = {
    education: {
      listId: 'educationList', label: 'Education',
      fields: [
        { key: 'degree', label: 'Degree', placeholder: 'BS Computer Science', half: true },
        { key: 'institute', label: 'Institute', placeholder: 'University of Okara', half: true },
        { key: 'years', label: 'Years', placeholder: '2023 – 2027', half: true },
        { key: 'grade', label: 'Grade / CGPA', placeholder: 'CGPA 3.5 / 4.0', half: true }
      ]
    },
    experience: {
      listId: 'experienceList', label: 'Experience',
      fields: [
        { key: 'role', label: 'Job title', placeholder: 'Web Development Intern', half: true },
        { key: 'company', label: 'Company', placeholder: 'Company name', half: true },
        { key: 'dates', label: 'Dates', placeholder: 'Jun 2026 – Aug 2026', half: false },
        { key: 'bullets', label: 'What you did (one point per line)', placeholder: 'Built a website for local clients\nImproved loading speed by 30%', textarea: true }
      ]
    },
    projects: {
      listId: 'projectsList', label: 'Project',
      fields: [
        { key: 'name', label: 'Project name', placeholder: 'SEO Audit Tool', half: true },
        { key: 'tech', label: 'Tools / tech used', placeholder: 'HTML, CSS, JavaScript', half: true },
        { key: 'link', label: 'Live link', placeholder: 'yourname.github.io/project', half: false },
        { key: 'bullets', label: 'What it does (one point per line)', placeholder: 'Checks 22 on-page SEO items and gives a score\nUsed by students to audit their websites', textarea: true }
      ]
    }
  };

  function $(selector) { return document.querySelector(selector); }
  function $all(selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* storage unavailable: editing still works */ }
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.data) {
        state.data = Object.assign(emptyData(), parsed.data);
        state.template = parsed.template || 'classic';
        state.accent = parsed.accent || '#1d4ed8';
      }
    } catch (e) { /* corrupted save: start fresh */ }
  }

  /* ----- Editor rendering ----- */

  function renderEntryLists() {
    Object.keys(SECTION_CONFIG).forEach(function (section) {
      var config = SECTION_CONFIG[section];
      var container = document.getElementById(config.listId);
      var entries = state.data[section] || [];
      container.innerHTML = entries.map(function (entry, index) {
        var fieldsHtml = '';
        var halfBuffer = [];
        function flushHalves() {
          if (halfBuffer.length) {
            fieldsHtml += '<div class="grid-2">' + halfBuffer.join('') + '</div>';
            halfBuffer = [];
          }
        }
        config.fields.forEach(function (field) {
          var value = escapeHtml(entry[field.key] || '');
          var input = field.textarea
            ? '<textarea rows="3" data-section="' + section + '" data-index="' + index +
              '" data-key="' + field.key + '" placeholder="' + escapeHtml(field.placeholder) + '">' + value + '</textarea>'
            : '<input type="text" value="' + value + '" data-section="' + section +
              '" data-index="' + index + '" data-key="' + field.key +
              '" placeholder="' + escapeHtml(field.placeholder) + '">';
          var html = '<label class="field"><span>' + field.label + '</span>' + input + '</label>';
          if (field.half) halfBuffer.push(html); else { flushHalves(); fieldsHtml += html; }
        });
        flushHalves();
        return '<div class="entry">' +
          '<div class="entry-head"><strong>' + config.label + ' ' + (index + 1) + '</strong>' +
          '<button type="button" class="remove-btn" data-remove="' + section + '" data-index="' + index +
          '" aria-label="Remove ' + config.label + ' ' + (index + 1) + '">Remove</button></div>' +
          fieldsHtml + '</div>';
      }).join('');
    });
  }

  function fillForm() {
    $all('[data-field]').forEach(function (input) {
      input.value = state.data[input.getAttribute('data-field')] || '';
    });
    renderEntryLists();
    $all('.template-chip').forEach(function (chip) {
      chip.classList.toggle('active', chip.getAttribute('data-template') === state.template);
    });
    $all('.swatch').forEach(function (swatch) {
      swatch.classList.toggle('active', swatch.getAttribute('data-accent') === state.accent);
    });
  }

  /* ----- Resume preview ----- */

  function contactLine(data) {
    var items = [];
    [data.email, data.phone, data.city, data.linkedin, data.github, data.portfolio]
      .forEach(function (item) { if (item && item.trim()) items.push(escapeHtml(item.trim())); });
    return items.join(' &nbsp;|&nbsp; ');
  }

  function bulletList(text) {
    var bullets = splitBullets(text);
    if (!bullets.length) return '';
    return '<ul>' + bullets.map(function (b) {
      return '<li>' + escapeHtml(b) + '</li>';
    }).join('') + '</ul>';
  }

  function renderPreview() {
    var data = state.data;
    var preview = $('#resumePreview');
    preview.className = 'resume template-' + state.template;
    preview.style.setProperty('--resume-accent', state.accent);

    var fit = computeResumeFit(data, { template: state.template, accent: state.accent });
    state.fitScale = fit.scale;
    state.dense = fit.dense;

    var hasContent = data.name || data.summary || data.skills ||
      data.education.length || data.experience.length || data.projects.length;
    if (!hasContent) {
      state.fitScale = 1;
      state.dense = false;
      preview.innerHTML =
        '<div class="r-empty"><h2>Your resume will appear here</h2>' +
        '<p>Start typing on the left, or click “Sample data” to see a finished example. ' +
        'The design stays clean and single-column so ATS software can read it easily.</p></div>';
      fitPreview();
      return;
    }

    var html = '<div class="r-head">';
    html += '<h1>' + escapeHtml(data.name || 'Your Name') + '</h1>';
    if (data.title) html += '<p class="r-title">' + escapeHtml(data.title) + '</p>';
    var contact = contactLine(data);
    if (contact) html += '<p class="r-contact">' + contact + '</p>';
    html += '</div>';

    if (data.summary && data.summary.trim()) {
      html += '<section><h2>Summary</h2><p>' + escapeHtml(data.summary.trim()) + '</p></section>';
    }

    var skills = splitList(data.skills);
    if (skills.length) {
      html += '<section><h2>Skills</h2><p class="r-skills">' +
        skills.map(escapeHtml).join(' &nbsp;•&nbsp; ') + '</p></section>';
    }

    var education = data.education.filter(function (e) { return e.degree || e.institute; });
    if (education.length) {
      html += '<section><h2>Education</h2>' + education.map(function (e) {
        var sub = [e.institute, e.grade].filter(Boolean).map(escapeHtml).join(' — ');
        return '<div class="r-entry"><div class="r-entry-head"><strong>' +
          escapeHtml(e.degree || e.institute) + '</strong>' +
          (e.years ? '<span class="r-dates">' + escapeHtml(e.years) + '</span>' : '') +
          '</div>' + (sub && e.degree ? '<p class="r-sub">' + sub + '</p>' : '') + '</div>';
      }).join('') + '</section>';
    }

    var experience = data.experience.filter(function (e) { return e.role || e.company; });
    if (experience.length) {
      html += '<section><h2>Experience</h2>' + experience.map(function (e) {
        return '<div class="r-entry"><div class="r-entry-head"><strong>' +
          escapeHtml(e.role || e.company) + '</strong>' +
          (e.dates ? '<span class="r-dates">' + escapeHtml(e.dates) + '</span>' : '') +
          '</div>' + (e.company && e.role ? '<p class="r-sub">' + escapeHtml(e.company) + '</p>' : '') +
          bulletList(e.bullets) + '</div>';
      }).join('') + '</section>';
    }

    var projects = data.projects.filter(function (p) { return p.name; });
    if (projects.length) {
      html += '<section><h2>Projects</h2>' + projects.map(function (p) {
        var sub = [p.tech, p.link].filter(Boolean).map(escapeHtml).join(' — ');
        return '<div class="r-entry"><div class="r-entry-head"><strong>' +
          escapeHtml(p.name) + '</strong></div>' +
          (sub ? '<p class="r-sub">' + sub + '</p>' : '') +
          bulletList(p.bullets) + '</div>';
      }).join('') + '</section>';
    }

    var languages = splitList(data.languages);
    if (languages.length) {
      html += '<section><h2>Languages</h2><p>' + languages.map(escapeHtml).join(' &nbsp;•&nbsp; ') + '</p></section>';
    }

    var certifications = splitList(data.certifications);
    if (certifications.length) {
      html += '<section><h2>Certifications</h2><ul>' +
        certifications.map(function (c) { return '<li>' + escapeHtml(c) + '</li>'; }).join('') +
        '</ul></section>';
    }

    preview.innerHTML = html;
    fitPreview();
  }

  /* Scale the preview so the whole resume always fits one A4 page.
     The same fit scale drives the downloaded PDF. */
  function fitPreview() {
    var preview = $('#resumePreview');
    if (!preview) return;
    var scale = state.fitScale || 1;
    var widthFactor = Math.min(1, (preview.clientWidth || 794) / 794);
    preview.style.setProperty('--fit', String(Math.max(0.12, scale * widthFactor)));
    var tip = $('#denseTip');
    if (tip) tip.hidden = !state.dense;
  }

  function renderChecklist() {
    var checks = completenessChecks(state.data);
    var passed = checks.filter(function (c) { return c.status === 'pass'; }).length;
    $('#checklist').innerHTML =
      '<p class="checklist-score">' + passed + ' of ' + checks.length + ' checks passed</p>' +
      checks.map(function (check) {
        var icon = check.status === 'pass' ? '✓' : '!';
        return '<div class="check-item check-' + check.status + '">' +
          '<span class="check-icon" aria-hidden="true">' + icon + '</span>' +
          '<div class="check-text"><strong>' + escapeHtml(check.label) + '</strong>' +
          (check.status === 'warn' ? '<span>' + escapeHtml(check.tip) + '</span>' : '') +
          '</div></div>';
      }).join('');
  }

  function refresh() {
    renderPreview();
    renderChecklist();
    save();
  }

  /* ----- Job match ----- */

  function runJobMatch() {
    var jd = $('#jobDescription').value;
    var box = $('#matchResults');
    if (!jd.trim()) {
      box.innerHTML = '<p class="match-empty">Paste a job description first, then click Check match.</p>';
      return;
    }
    var keywords = extractKeywords(jd, 40);
    if (!keywords.length) {
      box.innerHTML = '<p class="match-empty">No clear keywords found. Paste the full job description, including its skills and requirements sections.</p>';
      return;
    }
    var result = computeMatch(keywords, resumePlainText(state.data));
    var label = result.percent >= 75 ? 'Strong match — your resume covers most of what this job asks for.'
      : result.percent >= 50 ? 'Good start — add the missing keywords you honestly have.'
      : result.percent >= 25 ? 'Weak match — your resume needs work for this job.'
      : 'Very low match — this job may need skills your resume does not show yet.';

    var suggestions = [];
    if (result.missing.length) {
      suggestions.push('Add these missing keywords only if you genuinely have the skill: ' +
        result.missing.slice(0, 8).join(', ') + '.');
    }
    suggestions.push('Mirror the job title and key skills in your summary and Skills section.');
    suggestions.push('Show proof in Experience or Projects bullets, with action verbs and numbers.');
    if (result.percent >= 75) {
      suggestions.push('Your match is strong. Proofread once, download the PDF, and apply.');
    }

    box.innerHTML =
      '<p class="match-score">' + result.percent + '% match</p>' +
      '<p class="match-label">' + escapeHtml(label) + ' (' + result.matched.length +
      ' of ' + result.total + ' keywords found)</p>' +
      '<div class="meter" role="img" aria-label="Match score ' + result.percent + ' percent">' +
      '<div class="meter-fill" style="width:' + result.percent + '%"></div></div>' +
      (result.matched.length
        ? '<div class="keyword-group"><h3>Keywords found in your resume</h3><div class="keyword-chips">' +
          result.matched.map(function (k) { return '<span class="kw kw-matched">' + escapeHtml(k) + '</span>'; }).join('') +
          '</div></div>' : '') +
      (result.missing.length
        ? '<div class="keyword-group"><h3>Missing keywords</h3><div class="keyword-chips">' +
          result.missing.map(function (k) { return '<span class="kw kw-missing">' + escapeHtml(k) + '</span>'; }).join('') +
          '</div></div>' : '') +
      '<ul class="suggestions">' + suggestions.map(function (s) {
        return '<li>' + escapeHtml(s) + '</li>';
      }).join('') + '</ul>';
  }

  /* ----- Events ----- */

  function init() {
    load();
    fillForm();
    refresh();

    document.addEventListener('input', function (event) {
      var target = event.target;
      if (target.hasAttribute('data-field')) {
        state.data[target.getAttribute('data-field')] = target.value;
        refresh();
      } else if (target.hasAttribute('data-section')) {
        var section = target.getAttribute('data-section');
        var index = Number(target.getAttribute('data-index'));
        var key = target.getAttribute('data-key');
        if (state.data[section][index]) {
          state.data[section][index][key] = target.value;
          refresh();
        }
      }
    });

    document.addEventListener('click', function (event) {
      var addBtn = event.target.closest('[data-add]');
      if (addBtn) {
        var section = addBtn.getAttribute('data-add');
        var blank = {};
        SECTION_CONFIG[section].fields.forEach(function (f) { blank[f.key] = ''; });
        state.data[section].push(blank);
        renderEntryLists();
        refresh();
        return;
      }
      var removeBtn = event.target.closest('[data-remove]');
      if (removeBtn) {
        state.data[removeBtn.getAttribute('data-remove')]
          .splice(Number(removeBtn.getAttribute('data-index')), 1);
        renderEntryLists();
        refresh();
        return;
      }
      var chip = event.target.closest('.template-chip');
      if (chip) {
        state.template = chip.getAttribute('data-template');
        fillForm();
        refresh();
        return;
      }
      var swatch = event.target.closest('.swatch');
      if (swatch) {
        state.accent = swatch.getAttribute('data-accent');
        fillForm();
        refresh();
      }
    });

    function loadSample() {
      state.data = sampleData();
      fillForm();
      refresh();
      document.getElementById('builder').scrollIntoView({ behavior: 'smooth' });
    }
    $('#btnSample').addEventListener('click', loadSample);
    $('#btnSampleTop').addEventListener('click', loadSample);

    $('#btnClear').addEventListener('click', function () {
      if (!window.confirm('Clear all resume data? This cannot be undone.')) return;
      state.data = emptyData();
      $('#jobDescription').value = '';
      $('#matchResults').innerHTML = '';
      fillForm();
      refresh();
    });

    $('#btnDownloadPdf').addEventListener('click', function () {
      var bytes = generateResumePdf(state.data, { template: state.template, accent: state.accent });
      var blob = new Blob([bytes], { type: 'application/pdf' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = resumeFileName(state.data);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
    window.addEventListener('resize', fitPreview);
    $('#btnMatch').addEventListener('click', runJobMatch);

    $('#btnExport').addEventListener('click', function () {
      var blob = new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = 'resume-data.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });

    $('#importFile').addEventListener('change', function (event) {
      var file = event.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = JSON.parse(String(reader.result));
          if (!parsed || typeof parsed !== 'object') throw new Error('bad file');
          state.data = Object.assign(emptyData(), parsed);
          ['education', 'experience', 'projects'].forEach(function (section) {
            if (!Array.isArray(state.data[section])) state.data[section] = [];
          });
          fillForm();
          refresh();
        } catch (e) {
          window.alert('That file could not be imported. Please choose a JSON file exported from this tool.');
        }
        event.target.value = '';
      };
      reader.readAsText(file);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}
