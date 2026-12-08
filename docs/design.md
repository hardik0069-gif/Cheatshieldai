# Design & UI/UX Specifications — CheatShield AI (v4.0)

## 1. Visual Language & Tokens
- **Theme**: Premium Dark Mode (`#0B0F17` canvas background, `#121824` card surfaces).
- **Accents**: Cyber Cyan (`#00F2FE`), Emerald Integrity (`#10B981`), Violation Amber (`#F59E0B`), Critical Red (`#EF4444`).
- **Typography**: Inter / Geist Sans for UI body, JetBrains Mono for telemetry codes.
- **Glassmorphic Panels**: Backdrop blur `backdrop-blur-md`, subtle 1px border `border-slate-800/60`.

## 2. UI Component Provider References
- **Cult UI**: Modern Shadcn templates for high-density dashboard layouts.
- **Skiper UI (Un-common Components)**: Micro-interactions and animated badges.
- **Watermelon UI**: Clean card blocks and statistical metrics widgets.
- **BagUI**: Custom form controls, PIN keypad inputs, and switch toggles.
- **4513 UI Elements**: CSS & Tailwind styled badges, telemetry bars, and data tables.
- **Thinking Orbs**: AI activity indicators displaying pulsing state during Edge AI inference.
- **ThreeUI (Three.js)**: Subtle background shader canvases for candidate onboarding.

## 3. Motion & Animation Design Rules
- **Page Transitions**: Framer Motion spring mechanics (`stiffness: 300, damping: 30`).
- **Telemetry Indicators**: Radial pulsing camera scanning rings.
- **Alert Feed**: Slide-in toast alerts with spring physics on WebSocket event triggers.
- **Video Canvas**: 60 FPS Canvas overlays for head pose vectors and face bounding boxes.
