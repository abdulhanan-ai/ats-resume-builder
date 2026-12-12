# ATS Resume Builder + Job Match Checker

A free web tool to build a clean, ATS-friendly resume with a live preview, download it as a PDF, and check how well it matches a job description — including the important keywords you are missing.

**Live demo:** https://abdulhanan-ai.github.io/ats-resume-builder/

## What is ATS?

ATS stands for **Applicant Tracking System** — the software many companies use to scan and shortlist resumes before a person reads them. It looks for the skills and keywords from the job description, and it needs a simple, readable format. Fancy tables, photos and graphics can confuse it. That is why every template in this tool is single-column with standard headings: professional for a human, readable for the software.

## Features

- **Resume form** — personal details, professional summary, skills, education, experience, projects, languages and certifications, with add/remove entries where needed
- **Live A4 preview** — your resume builds itself as you type, on a sheet shaped like one A4 page
- **3 ATS-safe templates** — Classic, Modern and Minimal, each single-column with standard headings (Summary, Skills, Education, Experience, Projects) and selectable text
- **Accent colors** — five professional color choices that keep the layout ATS-readable
- **Direct PDF download** — clicking Download PDF saves a real PDF file straight away, with no print dialog and no date, time, page title or web address anywhere on it. The text is selectable, so ATS software can read it, and the file is named after you (for example `Ayesha-Khan-Resume.pdf`)
- **Always exactly one page** — however much you write, the layout auto-fits by scaling font sizes and spacing down, in both the preview and the PDF, so the resume never spills onto a second page. If it gets very dense, the tool gently suggests trimming
- **ATS completeness checklist** — contact details, summary length, skills count, education, experience/projects, action verbs, numbers and results, resume length — each with a practical tip
- **Job Match Checker** — paste a job description and get a match percentage with a visual meter, matched keyword chips, missing keyword chips, and concrete suggestions
- **Sample data** — one click loads a clearly fictional example so you can see a finished resume
- **Autosave** — your work is saved in your browser automatically; nothing is uploaded anywhere
- **Export / import JSON** — back up your resume data to a file and restore it later
- **Private by design** — no sign-up, no server, no tracking; all processing happens in your browser

## How the Job Match Checker works

1. You paste a job description.
2. The tool extracts its important keywords in two ways: known skills from a built-in dictionary of 120+ technical and professional terms, plus frequent meaningful words from the description itself (common filler words are filtered out).
3. Each keyword is checked against the full text of your resume.
4. You get a match percentage, the keywords found, the keywords missing, and suggestions for improving your resume honestly.

## Tech Stack

- **HTML5** — semantic markup
- **CSS3** — responsive layout, template themes, one-page A4 preview with auto-fit scaling
- **Vanilla JavaScript** — no frameworks, no build step, no external dependencies or CDNs; the PDF is generated in the browser with a small built-in PDF writer using the standard Helvetica fonts

## Run Locally

No build tools needed. Download this repository as a ZIP, extract it, and either open `index.html` directly in a browser or serve the folder:

```bash
cd ats-resume-builder
python3 -m http.server 8000
# then open http://localhost:8000
```

## Limitations

- The job match percentage is keyword guidance to help you improve your resume. It is **not** a guarantee of shortlisting or a job, and it cannot know any specific company's ATS rules.
- Only add keywords for skills you genuinely have. Keyword stuffing or false skills will hurt you in interviews.
- The PDF uses the standard Helvetica font family, so it looks clean and professional but will not match every preview font exactly. Very long resumes stay on one page by using smaller text, which can become hard to read — trimming is better than shrinking.
- Your data is stored only in your browser's local storage. Clearing browser data removes it, so use Export JSON for backups.

## Roadmap

- [ ] More ATS-safe templates
- [ ] Cover letter builder
- [ ] Resume score history per job application
- [ ] Urdu interface option

## Author

**Abdul Hanan** — Computer Science student at the University of Okara, interested in Android development, AI tools, and SEO.

## License

MIT License — free to use, learn from, and build upon.
