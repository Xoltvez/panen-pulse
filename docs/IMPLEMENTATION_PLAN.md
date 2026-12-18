# PANENPULSE — IMPLEMENTATION PLAN

## Phase 0 — Repository Inspection
- Inspect current repository, read all documentation, create task checklist, identify missing credentials and services.

## Phase 1 — Project Foundation
- React + Vite + TypeScript strict mode, Tailwind CSS, routing, ESLint, design tokens, reusable UI components, environment configuration.

## Phase 2 — Design Implementation
- Landing page, navigation, authentication screens, dashboard shell, responsive sidebar, mobile navigation, shared cards and components.

## Phase 3 — Supabase Integration
- Supabase PostgreSQL schema, RLS, authentication, user profile, farm management, diagnosis persistence, private image storage.

## Phase 4 — AI Model Development
- PyTorch MobileNetV3Small training (RTX 3050 / RTX 2050), train/val/test split, evaluation report, class mapping, preprocessing spec.

## Phase 5 — ONNX Deployment
- Export trained PyTorch model to ONNX, verify graph, ONNX Runtime Web integration (WebGPU + WASM fallback), preprocessing, uncertain result handling, explicit "AI Model Not Available" state.

## Phase 6 — Product Modules
- AI diagnosis, disease information, weather monitoring, farm management, diagnosis history, insights, settings.

## Phase 7 — Weather Integration
- Open-Meteo & BMKG Open Data integration with source, timestamp, freshness, and error handling.

## Phase 8 — Quality Assurance
- Desktop/mobile, auth, RLS, uploads, AI inference, weather, error/empty states, security, performance.

## Phase 9 — Deployment
- Cloudflare Pages + GitHub + public env vars + HTTPS verification.

## Phase 10 — Competition Readiness
- Research documentation, evaluation report, walkthrough, labeled demo dataset, field testing evidence.
