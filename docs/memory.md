# Project Memory & Architectural Log — CheatShield AI (v4.0)

## Key Architectural Decisions Log
1. **Shared Email + 6-Digit Numeric PIN Auth**: Chosen over individual candidate email signups to allow recruiters to generate batch credentials instantly without candidate pre-registration.
2. **2-Stage Result Approval Gate**: Implemented to prevent accidental result leaks. Requires recruiter verification of flagged snapshots before triggering the mandatory 24-hour release countdown lock.
3. **Client-Side Edge AI WASM Engine**: Selected MediaPipe WASM, Web Audio VAD, and YOLOv11 Web Worker running directly in candidate browser. Preserves zero-cost constraint ($0.00/month) while keeping AI frame latency under 50ms.
4. **UI Ecosystem Synthesis**: Unified Cult UI, Skiper UI, Watermelon UI, BagUI, 4513 UI Elements, React Bits, Motion, GSAP, and ThreeUI into a dark-mode glassmorphic design system.

## Integrity Score Formula
`Integrity Score = Max(0, 100 - (OffScreenGazeCount * 2) - (MultiFaceCount * 15) - (AudioAnomalyCount * 5) - (DeviceDetectedCount * 25))`
