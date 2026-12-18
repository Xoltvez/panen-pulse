"""
PANENPULSE — Download & Prepare Real 6-Class Tomato Leaf Dataset from HuggingFace

Dataset source: Project-AgML/tomato_leaf_disease (10-class Tomato Leaf Disease, MIT/CC0 public PlantVillage subset)
Filters strictly to the 6 fixed PANENPULSE classes:
  Healthy, Early Blight, Late Blight, Bacterial Spot, Leaf Mold, Target Spot
"""

from __future__ import annotations

import argparse
from pathlib import Path
from PIL import Image
from datasets import load_dataset

TARGET_CLASSES = [
    "Healthy",
    "Early Blight",
    "Late Blight",
    "Bacterial Spot",
    "Leaf Mold",
    "Target Spot",
]
REJECTION_CLASS = "Non_Leaf"


def export_negatives(negatives_dir: Path, out_dir: Path, max_negatives: int) -> int:
    if not negatives_dir.is_dir():
        raise ValueError(f"Folder negatif tidak ditemukan: {negatives_dir}")

    dest_dir = out_dir / REJECTION_CLASS
    dest_dir.mkdir(parents=True, exist_ok=True)
    exts = {".jpg", ".jpeg", ".png", ".webp"}
    exported = 0
    for src in sorted(negatives_dir.rglob("*")):
        if src.suffix.lower() not in exts:
            continue
        if max_negatives > 0 and exported >= max_negatives:
            break
        with Image.open(src) as im:
            rgb = im.convert("RGB")
            rgb.thumbnail((512, 512))
            exported += 1
            rgb.save(dest_dir / f"non_leaf_{exported:04d}.jpg", format="JPEG", quality=92)
    return exported


def main() -> None:
    parser = argparse.ArgumentParser(description="Prepare real 6-class tomato dataset (+ optional Non_Leaf)")
    parser.add_argument("--out-dir", type=Path, default=Path("ml/datasets/tomato"))
    parser.add_argument(
        "--max-per-class",
        type=int,
        default=650,
        help="Maximum real images per class to export (0 = all available)",
    )
    parser.add_argument(
        "--negatives-dir",
        type=Path,
        default=None,
        help="Optional directory of non-leaf images (rooms, objects, scenes) to populate the Non_Leaf class",
    )
    args = parser.parse_args()

    print("Loading Project-AgML/tomato_leaf_disease from Hugging Face...")
    ds = load_dataset("Project-AgML/tomato_leaf_disease", split="train")
    label_names = ds.features["label"].names
    print(f"Dataset loaded: {len(ds)} total images across {len(label_names)} classes.")

    counts = {cls: 0 for cls in TARGET_CLASSES}
    for cls in TARGET_CLASSES:
        (args.out_dir / cls).mkdir(parents=True, exist_ok=True)

    for idx, row in enumerate(ds):
        cls_name = label_names[row["label"]]
        if cls_name not in counts:
            continue
        if args.max_per_class > 0 and counts[cls_name] >= args.max_per_class:
            if all(c >= args.max_per_class for c in counts.values()):
                break
            continue

        img = row["image"]
        if img.mode != "RGB":
            img = img.convert("RGB")
        counts[cls_name] += 1
        out_path = args.out_dir / cls_name / f"{cls_name.lower().replace(' ', '_')}_{counts[cls_name]:04d}.jpg"
        img.save(out_path, format="JPEG", quality=92)

    if args.negatives_dir is not None:
        neg_count = export_negatives(args.negatives_dir, args.out_dir, args.max_per_class)
        counts[REJECTION_CLASS] = neg_count

    print("Exported real dataset summary:")
    for cls, n in counts.items():
        print(f"  - {cls}: {n} images")


if __name__ == "__main__":
    main()
