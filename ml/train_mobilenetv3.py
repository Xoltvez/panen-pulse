"""
PANENPULSE — MobileNetV3Small Tomato Leaf Disease Training Script (PyTorch)

Ensures:
- Exact 6-class label mapping matching src/types/domain.ts
- Leakage-free stratified train/val/test split (or pre-split folders)
- Consistent 224x224 preprocessing with ImageNet normalization
- Real evaluation report exported to JSON (never fabricated)
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import torch
import torch.nn as nn
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import train_test_split
from torch.utils.data import DataLoader, Subset
from torchvision import datasets, models, transforms

CLASSES: List[str] = [
    "Healthy",
    "Early Blight",
    "Late Blight",
    "Bacterial Spot",
    "Leaf Mold",
    "Target Spot",
]
REJECTION_CLASS = "Non_Leaf"

IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]


def build_transforms(input_size: int = 224) -> Tuple[transforms.Compose, transforms.Compose]:
    train_tf = transforms.Compose([
        transforms.RandomResizedCrop(input_size, scale=(0.8, 1.0)),
        transforms.RandomHorizontalFlip(p=0.5),
        transforms.RandomRotation(degrees=15),
        transforms.ColorJitter(brightness=0.15, contrast=0.15, saturation=0.15),
        transforms.ToTensor(),
        transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
    ])

    eval_tf = transforms.Compose([
        transforms.Resize(input_size),
        transforms.CenterCrop(input_size),
        transforms.ToTensor(),
        transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
    ])
    return train_tf, eval_tf


def validate_class_mapping(
    dataset: datasets.ImageFolder, target_classes: List[str]
) -> Dict[int, int]:
    """Map ImageFolder class indices to the fixed PANENPULSE class order."""
    missing = [c for c in target_classes if c not in dataset.class_to_idx]
    if missing:
        raise ValueError(
            f"Folder kelas berikut tidak ditemukan pada dataset: {missing}. "
            f"Kelas tersedia: {list(dataset.class_to_idx.keys())}"
        )
    return {dataset.class_to_idx[c]: idx for idx, c in enumerate(target_classes)}


class RemappedSubset(torch.utils.data.Dataset):
    def __init__(self, subset: Subset, idx_map: Dict[int, int]):
        self.subset = subset
        self.idx_map = idx_map

    def __len__(self) -> int:
        return len(self.subset)

    def __getitem__(self, index: int):
        img, orig_label = self.subset[index]
        return img, self.idx_map[orig_label]


def build_model(num_classes: int = 6) -> nn.Module:
    weights = models.MobileNet_V3_Small_Weights.IMAGENET1K_V1
    model = models.mobilenet_v3_small(weights=weights)
    in_features = model.classifier[-1].in_features
    model.classifier[-1] = nn.Linear(in_features, num_classes)
    return model


def evaluate_model(
    model: nn.Module,
    loader: DataLoader,
    device: torch.device,
    target_classes: List[str],
) -> Tuple[float, float, Dict, List[List[int]]]:
    model.eval()
    all_preds: List[int] = []
    all_targets: List[int] = []

    with torch.no_grad():
        for images, labels in loader:
            images = images.to(device)
            logits = model(images)
            preds = torch.argmax(logits, dim=1).cpu().numpy().tolist()
            all_preds.extend(preds)
            all_targets.extend(labels.numpy().tolist())

    acc = float(accuracy_score(all_targets, all_preds))
    macro_f1 = float(f1_score(all_targets, all_preds, average="macro"))
    report = classification_report(
        all_targets, all_preds, target_names=target_classes, output_dict=True, zero_division=0
    )
    cm = confusion_matrix(all_targets, all_preds).tolist()
    return acc, macro_f1, report, cm


def main() -> None:
    parser = argparse.ArgumentParser(description="Train PANENPULSE MobileNetV3Small")
    parser.add_argument("--data-dir", type=Path, required=True, help="Root folder containing 6 class directories")
    parser.add_argument("--output-dir", type=Path, default=Path("ml/checkpoints"))
    parser.add_argument("--epochs", type=int, default=15)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--lr", type=float, default=3e-4)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    torch.manual_seed(args.seed)
    np.random.seed(args.seed)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Training on device: {device}")

    has_rejection_class = (args.data_dir / REJECTION_CLASS).is_dir()
    active_classes = CLASSES + ([REJECTION_CLASS] if has_rejection_class else [])
    print(f"Active classes ({len(active_classes)}): {active_classes}")

    train_tf, eval_tf = build_transforms(224)
    base_train = datasets.ImageFolder(args.data_dir, transform=train_tf)
    base_eval = datasets.ImageFolder(args.data_dir, transform=eval_tf)
    idx_map = validate_class_mapping(base_train, active_classes)

    # Filter only the target classes and split without leakage (70% train / 15% val / 15% test)
    valid_indices = [i for i, (_, y) in enumerate(base_train.samples) if y in idx_map]
    mapped_targets = [idx_map[base_train.samples[i][1]] for i in valid_indices]

    train_idx, temp_idx, _, temp_y = train_test_split(
        valid_indices, mapped_targets, test_size=0.30, stratify=mapped_targets, random_state=args.seed
    )
    val_idx, test_idx = train_test_split(
        temp_idx, test_size=0.50, stratify=temp_y, random_state=args.seed
    )

    train_ds = RemappedSubset(Subset(base_train, train_idx), idx_map)
    val_ds = RemappedSubset(Subset(base_eval, val_idx), idx_map)
    test_ds = RemappedSubset(Subset(base_eval, test_idx), idx_map)

    workers = 0 if os.name == "nt" else 2
    train_loader = DataLoader(train_ds, batch_size=args.batch_size, shuffle=True, num_workers=workers)
    val_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False, num_workers=workers)
    test_loader = DataLoader(test_ds, batch_size=args.batch_size, shuffle=False, num_workers=workers)

    model = build_model(len(active_classes)).to(device)
    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)

    args.output_dir.mkdir(parents=True, exist_ok=True)
    best_val_f1 = -1.0
    best_ckpt = args.output_dir / "mobilenetv3_small_best.pt"

    for epoch in range(1, args.epochs + 1):
        model.train()
        running_loss = 0.0
        for images, labels in train_loader:
            images, labels = images.to(device), labels.to(device)
            optimizer.zero_grad()
            loss = criterion(model(images), labels)
            loss.backward()
            optimizer.step()
            running_loss += float(loss.item()) * images.size(0)

        val_acc, val_f1, _, _ = evaluate_model(model, val_loader, device, active_classes)
        train_loss = running_loss / max(1, len(train_ds))
        print(
            f"Epoch {epoch:02d}/{args.epochs} | Train Loss: {train_loss:.4f} | "
            f"Val Acc: {val_acc:.4f} | Val Macro-F1: {val_f1:.4f}",
            flush=True,
        )

        if val_f1 > best_val_f1:
            best_val_f1 = val_f1
            torch.save(model.state_dict(), best_ckpt)

    model.load_state_dict(torch.load(best_ckpt, map_location=device))
    test_acc, test_f1, test_report, test_cm = evaluate_model(model, test_loader, device, active_classes)

    # Export 1 strictly unseen held-out test sample per tomato leaf class for interactive localhost verification
    samples_dir = Path("public/samples")
    samples_dir.mkdir(parents=True, exist_ok=True)
    exported_classes = set()
    for sample_idx in test_idx:
        src_path_str, orig_label = base_eval.samples[sample_idx]
        mapped_cls_idx = idx_map[orig_label]
        cls_name = active_classes[mapped_cls_idx]
        if cls_name == REJECTION_CLASS or cls_name in exported_classes:
            continue
        exported_classes.add(cls_name)
        slug = cls_name.lower().replace(" ", "-")
        shutil.copy2(src_path_str, samples_dir / f"{slug}.jpg")
        if len(exported_classes) == len(CLASSES):
            break

    eval_report = {
        "architecture": "MobileNetV3Small",
        "input_size": [224, 224],
        "classes": active_classes,
        "rejection_class": REJECTION_CLASS if has_rejection_class else None,
        "normalization": {"mean": IMAGENET_MEAN, "std": IMAGENET_STD},
        "splits": {"train": len(train_idx), "val": len(val_idx), "test": len(test_idx)},
        "test_accuracy": round(test_acc, 4),
        "test_macro_f1": round(test_f1, 4),
        "classification_report": test_report,
        "confusion_matrix": test_cm,
    }

    report_path = args.output_dir / "evaluation_report.json"
    report_path.write_text(json.dumps(eval_report, indent=2), encoding="utf-8")
    print(f"Saved evaluation report to {report_path} (Test Acc={test_acc:.4f}, Macro-F1={test_f1:.4f})")


if __name__ == "__main__":
    main()
