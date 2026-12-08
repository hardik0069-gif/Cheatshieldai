# Engineering Rules & Guidelines — CheatShield AI (v4.0)

## 1. Zero-Cost Enforcement Rule
- Server operational cost MUST remain $0.00/month.
- No paid cloud services or paid AI API endpoints for core proctoring tasks.
- All AI vision, gaze tracking, audio detection, and object recognition run on client-side Edge AI (WASM / Web Workers).
- Violation snapshots MUST be downscaled to compressed 640x480 JPEG before storing in Supabase Free Tier Storage.

## 2. Privacy & Viewport Isolation Rules
- Candidate test questions and answer selections are strictly isolated to the candidate's browser viewport.
- Proctors receive real-time video/audio streams, AI telemetry alerts, and violation scores — NOT candidate answer choices.

## 3. Authentication & Result Release Rules
- Login requires shared email alias (`exam2026@company.com`) + candidate 6-digit numeric PIN (`482910`).
- Exam results remain in "Pending Review" until explicitly approved by recruiter.
- Once approved, candidate score cards remain locked for 24 hours post-submission (`submitted_at + 24 hours`).

## 4. UI & Animation Rules
- Combine component structures from Cult UI, Skiper UI, Watermelon UI, BagUI, 4513 UI Elements, and React Bits.
- Use Framer Motion, GSAP, and Anime.js for fluid motion.
- Never block UI thread during Edge AI inference; use Web Workers.
