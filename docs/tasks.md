# Tasks & 10-Phase Roadmap — CheatShield AI (v4.0)

## Learning & Execution Rule: 20% Theory / 80% Practical Mentorship per Phase

- [ ] **Phase 1: Project Setup & Database Schema**
  - Theory (20%): Supabase PostgreSQL DDL, Row Level Security (RLS), and database relationships.
  - Practical (80%): Initialize Next.js 15, run SQL DDL script, set up Supabase client.

- [ ] **Phase 2: Batch Credential Engine & Auth System**
  - Theory (20%): Shared email alias security, 6-digit PIN hashing, JWT session handling.
  - Practical (80%): Build Recruiter Batch PIN Generator API and Candidate PIN Login page (`/login`).

- [ ] **Phase 3: Candidate Onboarding & Webcam Baseline**
  - Theory (20%): MediaDevices API, hardware permissions, facial embedding baseline capture.
  - Practical (80%): Build hardware diagnostic step + live selfie capture component using ThreeUI background shaders.

- [ ] **Phase 4: Client-Side Edge AI Engine (Gaze, Face, Voice, Phone)**
  - Theory (20%): MediaPipe WASM, Web Workers, Web Audio VAD, and YOLOv11 Edge inference.
  - Practical (80%): Implement client-side tracking hooks with 60 FPS Canvas overlays and Thinking Orbs indicators.

- [ ] **Phase 5: Candidate Exam Viewport & Browser Lockdown**
  - Theory (20%): Fullscreen API, Page Visibility API, DOM lockdown, event listeners.
  - Practical (80%): Build isolated candidate exam player (`/exam/[id]`) with auto-submit on violation limits.

- [ ] **Phase 6: Real-Time Proctor Dashboard & WebSocket Alerts**
  - Theory (20%): Supabase Realtime WebSockets, state synchronization, video grid layouts.
  - Practical (80%): Build multi-card proctor grid (`/proctor/monitor/[examId]`) with live alert ticker and Cult UI cards.

- [ ] **Phase 7: 2-Stage Result Approval & 24-Hour Release Lock**
  - Theory (20%): Approval state machine, timestamp math (`submitted_at + 24h`), release countdowns.
  - Practical (80%): Build recruiter approval control panel and candidate countdown score page.

- [ ] **Phase 8: Owner Super Admin Dashboard (20-Feature Analytics)**
  - Theory (20%): Data aggregation, telemetry visualization, system health monitoring.
  - Practical (80%): Implement `/admin/analytics` with Recharts, batch credential logs, latency tracking, and storage metrics.

- [ ] **Phase 9: Animation & UI Refinement (React Bits, GSAP, Framer Motion)**
  - Theory (20%): Spring physics, layout animation performance, GPU acceleration.
  - Practical (80%): Polish UI with Skiper UI micro-interactions, React Bits text animations, and GSAP micro-gestures.

- [ ] **Phase 10: Testing, Security Audit & Vercel Deployment**
  - Theory (20%): Security hardening, WebRTC fallback strategies, zero-cost production scaling.
  - Practical (80%): Deploy to Vercel, test live sessions, verify $0.00/month operation.
