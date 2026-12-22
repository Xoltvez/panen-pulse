import type * as OrtModule from 'onnxruntime-web';
import {
  TOMATO_DISEASE_CLASSES,
  type ClassProbability,
  type InferenceBackend,
  type InferenceResult,
  type ModelMetadata,
  type TomatoDiseaseClass,
} from '@/types/domain';
import {
  NonLeafImageError,
  validateLeafImageData,
} from './leafGatekeeper';
import {
  IMAGENET_MEAN,
  IMAGENET_STD,
  MODEL_INPUT_SIZE,
  extractCenterCropImageData,
  imageDataToNCHW,
} from './preprocessing';

const DEFAULT_MODEL_URL = '/models/panenpulse_mobilenetv3_small.onnx';
const DEFAULT_METADATA_URL = '/models/model_metadata.json';
const ORT_WASM_CDN = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';

export type ModelAvailabilityState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; backend: InferenceBackend; metadata: ModelMetadata }
  | { status: 'unavailable'; reason: string };

let ortPromise: Promise<typeof OrtModule> | null = null;
let cachedSession: OrtModule.InferenceSession | null = null;
let cachedBackend: InferenceBackend | null = null;
let cachedMetadata: ModelMetadata | null = null;

async function getOrt(): Promise<typeof OrtModule> {
  if (!ortPromise) {
    ortPromise = import('onnxruntime-web').then((mod) => {
      mod.env.wasm.wasmPaths = ORT_WASM_CDN;
      return mod;
    });
  }
  return ortPromise;
}

function softmax(logits: Float32Array): number[] {
  let maxLogit = -Infinity;
  for (let i = 0; i < logits.length; i++) {
    const val = logits[i] ?? -Infinity;
    if (val > maxLogit) maxLogit = val;
  }

  const exps: number[] = [];
  let sumExp = 0;
  for (let i = 0; i < logits.length; i++) {
    const e = Math.exp((logits[i] ?? 0) - maxLogit);
    exps.push(e);
    sumExp += e;
  }

  return exps.map((e) => e / (sumExp || 1));
}

async function fetchModelMetadata(): Promise<ModelMetadata> {
  const res = await fetch(DEFAULT_METADATA_URL);
  if (!res.ok) {
    throw new Error(
      `Metadata model tidak ditemukan (${DEFAULT_METADATA_URL}, HTTP ${res.status}).`
    );
  }
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      `Berkas model terlatih (${DEFAULT_MODEL_URL}) dan metadata belum tersedia.`
    );
  }
  const parsed = (await res.json()) as ModelMetadata;
  const hasAllDiseaseClasses =
    Array.isArray(parsed.classes) &&
    TOMATO_DISEASE_CLASSES.every((cls, idx) => parsed.classes[idx] === cls);
  const hasValidLength =
    Array.isArray(parsed.classes) &&
    (parsed.classes.length === TOMATO_DISEASE_CLASSES.length ||
      (Boolean(parsed.rejectionClass) &&
        parsed.classes.length === TOMATO_DISEASE_CLASSES.length + 1 &&
        parsed.classes.includes(parsed.rejectionClass!)));

  if (!hasAllDiseaseClasses || !hasValidLength) {
    throw new Error(
      'Pemetaan kelas pada metadata model tidak sesuai dengan kelas target PANENPULSE.'
    );
  }
  return parsed;
}

function looksLikeHtmlDocument(bytes: Uint8Array): boolean {
  const sampleLen = Math.min(bytes.byteLength, 64);
  let text = '';
  for (let i = 0; i < sampleLen; i++) {
    text += String.fromCharCode(bytes[i] ?? 0);
  }
  const trimmed = text.trimStart().toLowerCase();
  return trimmed.startsWith('<!doctype') || trimmed.startsWith('<html');
}

async function fetchVerifiedModelBytes(): Promise<Uint8Array> {
  const res = await fetch(DEFAULT_MODEL_URL);
  const contentType = res.headers.get('content-type') ?? '';
  if (!res.ok || contentType.includes('text/html')) {
    throw new Error(
      `Berkas model terlatih (${DEFAULT_MODEL_URL}) belum tersedia di server (HTTP ${res.status}).`
    );
  }

  const buffer = await res.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (bytes.byteLength < 1024 || looksLikeHtmlDocument(bytes)) {
    throw new Error(
      `Berkas model terlatih (${DEFAULT_MODEL_URL}) tidak valid atau terpotong di server.`
    );
  }
  return bytes;
}

type LoadedModel = { backend: InferenceBackend; metadata: ModelMetadata };
let modelLoadPromise: Promise<LoadedModel> | null = null;

// Share downloads and runtime initialization across concurrent mounts and retries.
export function loadOnnxModel(): Promise<LoadedModel> {
  if (cachedSession && cachedBackend && cachedMetadata) {
    return Promise.resolve({ backend: cachedBackend, metadata: cachedMetadata });
  }
  if (!modelLoadPromise) {
    modelLoadPromise = initializeOnnxModel().finally(() => { modelLoadPromise = null; });
  }
  return modelLoadPromise;
}

async function initializeOnnxModel(): Promise<{
  backend: InferenceBackend;
  metadata: ModelMetadata;
}> {
  if (cachedSession && cachedBackend && cachedMetadata) {
    return { backend: cachedBackend, metadata: cachedMetadata };
  }

  const metadata = await fetchModelMetadata();
  const modelBytes = await fetchVerifiedModelBytes();
  const ort = await getOrt();

  let session: OrtModule.InferenceSession | null = null;
  let backend: InferenceBackend = 'wasm';

  if (typeof navigator !== 'undefined' && 'gpu' in navigator) {
    try {
      session = await ort.InferenceSession.create(modelBytes, {
        executionProviders: ['webgpu'],
      });
      backend = 'webgpu';
    } catch {
      session = null;
    }
  }

  if (!session) {
    session = await ort.InferenceSession.create(modelBytes, {
      executionProviders: ['wasm'],
    });
    backend = 'wasm';
  }

  cachedSession = session;
  cachedBackend = backend;
  cachedMetadata = metadata;

  return { backend, metadata };
}

export async function runTomatoLeafInference(
  image: HTMLImageElement
): Promise<InferenceResult> {
  const ort = await getOrt();
  const { backend, metadata } = await loadOnnxModel();
  if (!cachedSession) {
    throw new Error('Sesi ONNX Runtime Web belum siap.');
  }

  // Stage-1 Botanical Gatekeeper: verify leaf lamina presence before running disease classifier
  const imageData = extractCenterCropImageData(image);
  const gate = validateLeafImageData(
    imageData.data,
    imageData.width,
    imageData.height
  );
  if (!gate.isLeaf) {
    throw new NonLeafImageError(gate.reason, gate.code, gate.metrics);
  }

  const mean = metadata.normalization?.mean ?? IMAGENET_MEAN;
  const std = metadata.normalization?.std ?? IMAGENET_STD;
  const inputTensorData = imageDataToNCHW(imageData, mean, std);

  const inputName = cachedSession.inputNames[0];
  if (!inputName) {
    throw new Error('Model ONNX tidak memiliki nama tensor input.');
  }

  const inputTensor = new ort.Tensor('float32', inputTensorData, [
    1,
    3,
    MODEL_INPUT_SIZE,
    MODEL_INPUT_SIZE,
  ]);

  const start = performance.now();
  const outputs = await cachedSession.run({ [inputName]: inputTensor });
  const durationMs = Math.round(performance.now() - start);

  const outputName = cachedSession.outputNames[0];
  if (!outputName || !outputs[outputName]) {
    throw new Error('Model ONNX tidak mengembalikan tensor output.');
  }

  const logits = outputs[outputName].data as Float32Array;
  const probs = softmax(logits);

  // If the ONNX model was trained with an explicit 7th rejection class (e.g. Non_Leaf)
  if (metadata.rejectionClass) {
    const rejectionIdx = metadata.classes.indexOf(metadata.rejectionClass);
    if (rejectionIdx >= 0) {
      const nonLeafProb = probs[rejectionIdx] ?? 0;
      const isArgmaxRejection = probs.every(
        (p, idx) => idx === rejectionIdx || nonLeafProb >= p
      );
      if (nonLeafProb >= 0.35 || isArgmaxRejection) {
        throw new NonLeafImageError(
          'Model mendeteksi objek di luar kategori daun tomat.',
          'no_foliage',
          gate.metrics
        );
      }
    }
  }

  const diseaseItems: ClassProbability[] = [];
  let diseaseProbSum = 0;
  metadata.classes.forEach((label, idx) => {
    if ((TOMATO_DISEASE_CLASSES as readonly string[]).includes(label)) {
      const p = probs[idx] ?? 0;
      diseaseProbSum += p;
      diseaseItems.push({
        label: label as TomatoDiseaseClass,
        probability: p,
      });
    }
  });

  const probabilities: ClassProbability[] = diseaseItems
    .map((item) => ({
      label: item.label,
      probability:
        diseaseProbSum > 0 ? item.probability / diseaseProbSum : item.probability,
    }))
    .sort((a, b) => b.probability - a.probability);

  // Post-softmax out-of-distribution entropy guard for borderline foliage images
  const normalizedEntropy =
    probabilities.reduce((acc, item) => {
      const p = Math.max(item.probability, 1e-12);
      return acc - p * Math.log(p);
    }, 0) / Math.log(TOMATO_DISEASE_CLASSES.length);

  if (normalizedEntropy > 0.86 && gate.metrics.centerFoliageRatio < 0.18) {
    throw new NonLeafImageError(
      'Foto memiliki ciri daun yang terlalu lemah dan skor kelas tidak meyakinkan. Pastikan foto fokus pada satu helai daun tomat.',
      'no_foliage',
      gate.metrics
    );
  }

  const top = probabilities[0];
  if (!top) {
    throw new Error('Hasil probabilitas model kosong.');
  }

  const threshold = metadata.confidenceThreshold ?? 0.6;

  return {
    predictedClass: top.label,
    confidence: top.probability,
    isUncertain: top.probability < threshold,
    probabilities,
    inferenceDurationMs: durationMs,
    backend,
    modelVersion: metadata.modelVersion,
    timestamp: new Date().toISOString(),
  };
}
