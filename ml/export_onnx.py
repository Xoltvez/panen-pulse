"""
PANENPULSE — Export Trained MobileNetV3Small PyTorch Checkpoint to ONNX & Verify Parity
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
import torch

from train_mobilenetv3 import CLASSES, IMAGENET_MEAN, IMAGENET_STD, build_model


def main() -> None:
    parser = argparse.ArgumentParser(description="Export MobileNetV3Small checkpoint to ONNX")
    parser.add_argument("--checkpoint", type=Path, required=True)
    parser.add_argument("--eval-report", type=Path, default=None)
    parser.add_argument("--model-version", type=str, default="v1.0.0")
    parser.add_argument(
        "--trained-on",
        type=str,
        default="Project-AgML/tomato_leaf_disease (6-Class Stratified Subset)",
    )
    parser.add_argument("--out-dir", type=Path, default=Path("public/models"))
    args = parser.parse_args()

    active_classes = CLASSES
    rejection_class = None
    eval_summary = {}
    if args.eval_report and args.eval_report.exists():
        report = json.loads(args.eval_report.read_text(encoding="utf-8"))
        if isinstance(report.get("classes"), list) and len(report["classes"]) >= len(CLASSES):
            active_classes = report["classes"]
        rejection_class = report.get("rejection_class")
        eval_summary = {
            "testAccuracy": report.get("test_accuracy"),
            "macroF1": report.get("test_macro_f1"),
        }

    model = build_model(len(active_classes))
    model.load_state_dict(torch.load(args.checkpoint, map_location="cpu"))
    model.eval()

    args.out_dir.mkdir(parents=True, exist_ok=True)
    onnx_path = args.out_dir / "panenpulse_mobilenetv3_small.onnx"
    dummy_input = torch.randn(1, 3, 224, 224, dtype=torch.float32)

    torch.onnx.export(
        model,
        dummy_input,
        str(onnx_path),
        export_params=True,
        opset_version=17,
        do_constant_folding=True,
        input_names=["input"],
        output_names=["logits"],
        dynamic_axes={"input": {0: "batch"}, "logits": {0: "batch"}},
        dynamo=False,
    )

    onnx_model = onnx.load(str(onnx_path))
    onnx.checker.check_model(onnx_model)

    # Verify PyTorch vs ONNX Runtime parity
    with torch.no_grad():
        pt_out = model(dummy_input).numpy()
    ort_sess = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    ort_out = ort_sess.run(None, {"input": dummy_input.numpy()})[0]
    max_diff = float(np.max(np.abs(pt_out - ort_out)))
    print(f"ONNX parity check max absolute diff: {max_diff:.6e}")

    if eval_summary:
        eval_summary["modelSizeMb"] = round(onnx_path.stat().st_size / (1024 * 1024), 2)

    metadata = {
        "modelName": "PANENPULSE Tomato Leaf Classifier",
        "architecture": "MobileNetV3Small",
        "modelVersion": args.model_version,
        "inputSize": [224, 224],
        "classes": active_classes,
        "normalization": {"mean": IMAGENET_MEAN, "std": IMAGENET_STD},
        "confidenceThreshold": 0.60,
        "trainedOn": args.trained_on,
        "evaluationSummary": eval_summary,
    }
    if rejection_class:
        metadata["rejectionClass"] = rejection_class

    meta_path = args.out_dir / "model_metadata.json"
    meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print(f"Exported ONNX model to {onnx_path} and metadata to {meta_path}")


if __name__ == "__main__":
    main()
