# PANENPULSE — PRODUCT REQUIREMENTS DOCUMENT

**Product:** PANENPULSE  
**Tagline:** Grow Smarter. Harvest Better.  
**Category:** AI Agricultural Technology  
**Primary Commodity:** Tomato  
**Target Platform:** Responsive Web Application  
**Primary Language:** Bahasa Indonesia  
**Secondary Language:** English-ready architecture  
**Infrastructure:** Free-tier first

---

## 1. PRODUCT OVERVIEW

PANENPULSE is an AI-powered agricultural intelligence platform designed to assist tomato growers in monitoring plant conditions through computer vision and environmental information.

The platform combines:

1. AI-powered tomato leaf disease classification.
2. Environmental and weather monitoring.
3. Diagnosis history and farm records.
4. Evidence-based agricultural recommendations.
5. Data-driven crop monitoring.

## 2. PRODUCT MODULES

- **Landing Page (`/`)**: Hero ("Mulai Diagnosis" / "Pelajari PANENPULSE"), Product introduction, How it works, AI capabilities, Environmental monitoring preview, Impact, Technology overview, CTA, Footer.
- **Authentication (`/login`, `/register`, `/forgot-password`)**: Supabase Auth.
- **Dashboard (`/dashboard`)**: Greeting, total diagnosis count, healthy/suspected counts, recent diagnosis, weather summary, farm selector, quick diagnosis button, recent activity (strictly from real records).
- **AI Diagnosis (`/diagnosis`)**: Upload/capture tomato leaf, file & quality validation, 224×224 preprocessing, MobileNetV3Small ONNX Runtime Web inference (WebGPU + WASM fallback), explicit "AI Model Not Available" state if `.onnx` artifact is absent, uncertainty/rejection handling, disease explanation & recommendations, save to Supabase, mandatory disclaimer.
- **Disease Information (`/diseases`)**: Credible agricultural reference pages for `Healthy`, `Early Blight`, `Late Blight`, `Bacterial Spot`, `Leaf Mold`, `Target Spot`.
- **Environmental Monitoring (`/weather`)**: Open-Meteo & BMKG Open Data with observation vs forecast distinction, source, timestamp, freshness.
- **Farm Management (`/farms`)**: Create, edit, delete farms; link diagnoses.
- **Diagnosis History (`/history`)**: Search, filter by class/date, details, delete.
- **Insights and Analytics (`/insights`)**: Recharts analytics from real user records.
- **Settings (`/settings`)**: Profile, privacy, delete account guidance, app & model information.

## 3. DATABASE REQUIREMENTS (Supabase PostgreSQL + RLS)

Tables: `profiles`, `farms`, `diagnoses`, `diagnosis_images`, `weather_records`, `recommendations`, `model_versions`.

## 4. AI INTEGRITY & INFRASTRUCTURE

- MobileNetV3Small (PyTorch -> ONNX -> ONNX Runtime Web, 224×224 RGB).
- Exact 6 classes: `Healthy`, `Early Blight`, `Late Blight`, `Bacterial Spot`, `Leaf Mold`, `Target Spot`.
- Free-tier deployment: Cloudflare Pages + GitHub + Supabase Free.
