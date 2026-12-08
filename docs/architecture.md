# Architecture Specification — CheatShield AI (v4.0)

## 1. High-Level System Architecture
```
[ Candidate Client (Next.js 15) ]
   ├── Client-Side Edge AI (MediaPipe WASM / Web Audio VAD / YOLOv11)
   ├── WebRTC Live Video Stream & Canvas Overlays (60 FPS)
   └── Supabase Realtime WebSocket Connection
             │
             ▼
[ Supabase Free Tier Backend ]
   ├── PostgreSQL Database (RLS Enforced)
   ├── Auth Engine (Batch Email + 6-Digit Numeric PIN Auth)
   ├── Encrypted Snapshot Storage (640x480 Compressed JPEG)
   └── Realtime WebSocket Event Engine
             │
             ▼
[ Proctor & Owner Dashboards ]
   ├── Live Multi-Stream Monitoring Grid
   └── 20-Feature Analytics Suite (Recharts & Health Telemetry)
```

## 2. Database Schema (PostgreSQL DDL for Supabase)
```sql
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Exams Table
CREATE TABLE exams (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL,
  recruiter_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  status VARCHAR(50) DEFAULT 'draft'
);

-- 2. Candidate Batch Credentials Table
CREATE TABLE candidate_credentials (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  exam_id UUID REFERENCES exams(id) ON DELETE CASCADE,
  candidate_id VARCHAR(100) NOT NULL,
  shared_email VARCHAR(255) NOT NULL,
  numeric_pin VARCHAR(6) NOT NULL,
  webcam_baseline_url TEXT,
  status VARCHAR(50) DEFAULT 'unused', -- 'unused', 'active', 'completed'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Exam Submissions Table
CREATE TABLE exam_submissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  exam_id UUID REFERENCES exams(id) ON DELETE CASCADE,
  candidate_id VARCHAR(100) NOT NULL,
  integrity_score INT DEFAULT 100,
  submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  recruiter_approval VARCHAR(50) DEFAULT 'pending', -- 'pending', 'approved', 'flagged'
  approved_at TIMESTAMP WITH TIME ZONE,
  results_released_at TIMESTAMP WITH TIME ZONE -- submitted_at + 24 hours
);

-- 4. Violations Table
CREATE TABLE violations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  submission_id UUID REFERENCES exam_submissions(id) ON DELETE CASCADE,
  violation_type VARCHAR(100) NOT NULL, -- 'OFF_SCREEN_GAZE', 'MULTI_FACE', 'AUDIO_ANOMALY', 'DEVICE_DETECTED'
  severity VARCHAR(50) NOT NULL, -- 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'
  snapshot_url TEXT,
  timestamp_ms BIGINT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. System Telemetry Table
CREATE TABLE system_telemetry (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL,
  fps_rate INT DEFAULT 60,
  ai_latency_ms INT DEFAULT 25,
  ws_connection_status VARCHAR(50) DEFAULT 'connected',
  recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## 3. UI & Animation Integration Stack
- **Component Libraries**: Cult UI, Skiper UI, Watermelon UI, BagUI, 4513 UI Elements, React Bits.
- **Animation Frameworks**: Framer Motion, GSAP, Anime.js, React-Spring, MotionSites, ThreeUI.
