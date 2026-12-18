# PANENPULSE — ML Training & Evaluation Pipeline (`MobileNetV3Small`)

## Aturan Dataset & Pemisahan Data
- Target kelas penyakit utama (urutan indeks 0–5):
  1. `Healthy`
  2. `Early Blight`
  3. `Late Blight`
  4. `Bacterial Spot`
  5. `Leaf Mold`
  6. `Target Spot`
- Kelas penolakan opsional (indeks 6): `Non_Leaf` (ruangan, manusia, benda non-daun) jika folder `Non_Leaf` tersedia. Anda dapat menyertakan gambar negatif dengan flag `--negatives-dir` pada `ml/prepare_dataset.py`.
- Pemisahan data (`70% train / 15% val / 15% test`) dilakukan secara terstratifikasi tanpa kebocoran citra antar split.
- Preprocessing (`Resize(224) → CenterCrop(224) → Normalize(ImageNet)`) dijaga identik dengan `src/services/ai/preprocessing.ts`.

## Pelatihan & Evaluasi
```bash
pip install -r ml/requirements.txt
python ml/prepare_dataset.py --out-dir ml/datasets/tomato --negatives-dir ml/datasets/negatives
python ml/train_mobilenetv3.py --data-dir ml/datasets/tomato --epochs 15
```
Hasil evaluasi nyata (akurasi, macro-F1, metrik per kelas, dan confusion matrix) otomatis disimpan ke `ml/checkpoints/evaluation_report.json`.

## Ekspor ke ONNX & Verifikasi Paritas
```bash
python ml/export_onnx.py \
  --checkpoint ml/checkpoints/mobilenetv3_small_best.pt \
  --eval-report ml/checkpoints/evaluation_report.json \
  --model-version v1.0.0
```
Skrip ini memverifikasi kesesuaian output PyTorch vs ONNX Runtime sebelum menghasilkan `public/models/panenpulse_mobilenetv3_small.onnx` dan `public/models/model_metadata.json`.
