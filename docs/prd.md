# PRD — CheatShield AI (v4.0)

## 1. Executive Summary & Vision
CheatShield AI is a zero-cost, enterprise-grade AI proctoring and interview integrity platform designed to preserve academic and hiring honesty during remote assessments. It addresses issues like impersonation, secondary device usage, off-screen eye gaze, and unauthorized audio by leveraging client-side Edge AI (MediaPipe WASM, Web Audio VAD, YOLOv11 Web Worker) while providing zero-cost hosting on Next.js 15, Vercel, and Supabase Free Tier.

## 2. Platform Architecture: 3 Role-Based Dashboards
1. **Candidate Dashboard (`/exam/[id]`)**:
   - Auth via shared recruiter email alias (`exam2026@company.com`) + unique 6-digit numeric PIN (`482910`).
   - Hardware diagnostics & webcam baseline selfie capture.
   - Private, isolated exam viewport with fullscreen lockdown, tab-blur tracking, copy-paste block, countdown timer, and active AI scanning badges.
   - Strictly isolated test player: questions/answers are NOT visible to proctors.
2. **Proctor / Recruiter Dashboard (`/proctor/monitor/[examId]`)**:
   - Multi-card live video monitoring grid (1x1, 2x2, 3x3 layout).
   - Real-time WebSocket alert ticker for integrity flags (Gaze, Multi-Face, Audio, Device).
   - 2-Stage Result Approval Gate: Submissions stay in "Pending Review" until recruiter inspects snapshot evidence and clicks "Approve Result".
   - 24-Hour Release Lock: Approved score cards unlock for candidate view exactly 24 hours post-submission.
3. **Super Admin / Owner Dashboard (`/admin/analytics`)**:
   - Global platform counters (Total Exams, Active Sessions, Flagged Violations).
   - Batch Credential PIN Engine (generates shared email credentials + candidate PINs).
   - 20-Feature Analytics Suite: User activity table, Recharts violation charts, client-side AI latency tracker, and Supabase storage quota monitor.

## 3. UI Component Providers & Animation Stack Integration
Integrated UI & Animation Ecosystem:
- **UI Libraries**: Cult UI, Skiper UI (Un-common shadcn/ui), Watermelon UI, BagUI, 4513 UI Elements, React Bits.
- **Motion & Animation**: Framer Motion (Motion), GSAP, Anime.js, React-Spring, MotionSites.
- **Specialized 3D & AI Elements**: ThreeUI (Three.js components/shaders), Thinking Orbs (AI thinking indicators), Taste Skill design standards.

## 4. 20 Core Platform Features
1. Batch Credential PIN Generator
2. Credential Audit & Usage Log
3. Candidate Hardware Diagnostics & Webcam Baseline Capture
4. Isolated Candidate Exam Viewport
5. Client-Side Edge AI Vision Engine (MediaPipe WASM)
6. Multi-Face & Missing Candidate Detection
7. 3D Head Pose & Iris Eye Gaze Telemetry
8. Client-Side Voice Activity Detection (Web Audio API VAD)
9. Object & Device Recognition (YOLOv11 Web Worker)
10. Browser Lockdown Enforcer (Fullscreen, Blur, Copy-Paste Lock)
11. Live Multi-Stream Proctor Grid (1x1, 2x2, 3x3)
12. Real-Time WebSocket Alert Ticker (Supabase Realtime)
13. Timestamped Snapshot & Evidence Vault (Encrypted 640x480 JPEG)
14. Post-Exam Video Review Player
15. Weighted Candidate Integrity Scoring Engine (0-100%)
16. Global Platform Telemetry Counter
17. Cross-Dashboard User Activity Table
18. Violation Distribution Visualizers (Recharts)
19. AI Latency & Supabase Storage Health Monitor
20. AI Executive Summary Report Generator (LLM Summary)

## 5. Non-Functional Requirements
- Zero-Cost Architecture: Total operational cost = $0.00/month.
- Client Latency: Edge AI processing frame rate <= 50ms/frame.
- Data Privacy: Candidate test choices remain client-isolated. Violation snapshots encrypted at rest.
