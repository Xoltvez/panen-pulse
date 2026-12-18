# PANENPULSE — Workspace Rules

1. **AI & Data Integrity:** Never fabricate predictions, model accuracies, evaluation metrics, weather readings, or agricultural references. Keep the explicit `"AI Model Not Available"` state when `/models/panenpulse_mobilenetv3_small.onnx` is absent.
2. **Design & Language:** Maintain the clean iOS-inspired minimalist Bento UI (`#F3F4F1` canvas, `#FFFFFF` cards, `#174C38` / `#1D9A5C` forest accents), clear Bahasa Indonesia farmer-facing copy, and responsive desktop/mobile behavior.
3. **Security:** Never expose Supabase `service_role` keys or commit `.env` files. Enforce RLS on all private tables.
4. **Verification & GitHub Auto-Push:** After making code changes, run `npm run typecheck`, `npm run lint`, and `npm run build`, then commit clean changes with descriptive messages and push to `origin main` before concluding the turn.
