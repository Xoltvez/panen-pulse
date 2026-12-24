import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  FlaskConical,
  Search,
  ShieldCheck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { DiseaseLeafIllustration } from "@/components/ui/DiseaseLeafIllustration";
import { DISEASE_GUIDES, TREATMENT_CATEGORY_VISUALS } from "@/data/diseases";
import { listSupabaseRecommendations } from "@/services/referenceService";
import {
  TOMATO_DISEASE_CLASSES,
  type SupabaseRecommendation,
  type TomatoDiseaseClass,
} from "@/types/domain";
import "./diseases.css";

export function DiseasesPage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("all");
  const reduced = useReducedMotion();
  const [db, setDb] = useState<
    Partial<Record<TomatoDiseaseClass, SupabaseRecommendation>>
  >({});
  const open = TOMATO_DISEASE_CLASSES.find(
    (c) => DISEASE_GUIDES[c].slug === params.get("penyakit"),
  );
  useEffect(() => {
    let active = true;
    listSupabaseRecommendations()
      .then((rows) => {
        if (active)
          setDb(Object.fromEntries(rows.map((r) => [r.diseaseClass, r])));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const filtered = useMemo(
    () =>
      TOMATO_DISEASE_CLASSES.filter((c) => {
        const g = DISEASE_GUIDES[c];
        return (
          (severity === "all" || g.severity === severity) &&
          [
            c,
            g.indonesianName,
            g.scientificName,
            g.shortDescription,
            ...g.visualSymptoms,
            ...g.recommendedTreatments.map((t) => t.activeIngredient),
          ]
            .join(" ")
            .toLowerCase()
            .includes(search.trim().toLowerCase())
        );
      }),
    [search, severity],
  );
  return (
    <AppShell
      title="Kenali daun, pahami perawatannya."
      subtitle="Panduan penyakit tomat, dari gejala awal hingga pilihan penanganan."
    >
      <div className="disease-library">
        <div className="disease-intro">
          <div className="library-icon">
            <BookOpen size={24} />
          </div>
          <div>
            <span className="library-eyebrow">PUSTAKA KEBUN</span>
            <h2>Informasi penyakit</h2>
            <p>
              Pilih kondisi daun untuk melihat gejala, pencegahan, dan
              rekomendasi obat dalam satu panduan.
            </p>
          </div>
          <span className="library-count">6 kondisi daun</span>
        </div>
        <div className="disease-filters">
          <label className="disease-search">
            <Search size={19} />
            <input
              type="search"
              aria-label="Cari penyakit atau bahan aktif"
              placeholder="Cari penyakit, gejala, atau bahan aktif"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <div
            className="disease-pills"
            role="group"
            aria-label="Filter kondisi"
          >
            {[
              ["all", "Semua"],
              ["healthy", "Sehat"],
              ["warning", "Waspada"],
              ["danger", "Kritis"],
            ].map(([value, label]) => (
              <button
                key={value}
                aria-pressed={severity === value}
                onClick={() => setSeverity(value!)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="library-results" role="status">
          {filtered.length} kondisi ditemukan{" "}
          <span>Kenali lebih awal. Rawat dengan tepat.</span>
        </div>
        <div className="disease-grid">
          {filtered.map((cls) => {
            const g = DISEASE_GUIDES[cls],
              rec = db[cls],
              expanded = open === cls;
            const groups = [
              ["Gejala visual", g.visualSymptoms],
              [
                "Pencegahan",
                rec?.preventionSteps.length
                  ? rec.preventionSteps
                  : g.prevention,
              ],
              [
                "Penanganan awal",
                rec?.managementSteps.length
                  ? rec.managementSteps
                  : g.management,
              ],
            ] as const;
            return (
              <Card
                key={cls}
                padded={false}
                className={"disease-entry " + (expanded ? "is-open" : "")}
              >
                <button
                  className="disease-summary"
                  aria-expanded={expanded}
                  aria-controls={"detail-" + g.slug}
                  onClick={() => {
                    const next = new URLSearchParams(params);
                    if (expanded) next.delete("penyakit");
                    else next.set("penyakit", g.slug);
                    setParams(next, { replace: true });
                  }}
                >
                  <DiseaseLeafIllustration
                    disease={cls}
                    size="lg"
                    className="shrink-0"
                  />
                  <div className="disease-summary-copy">
                    <Badge tone={g.severity}>
                      {g.severity === "healthy"
                        ? "Daun sehat"
                        : g.severity === "danger"
                          ? "Perlu perhatian segera"
                          : "Kenali gejalanya"}
                    </Badge>
                    <h2>{g.indonesianName.split(" (")[0]}</h2>
                    <p>{rec?.summary || g.shortDescription}</p>
                    <span className="disease-open-label">
                      {expanded ? "Tutup panduan" : "Lihat panduan"}{" "}
                      <ArrowUpRight size={14} />
                    </span>
                  </div>
                  <ChevronDown
                    size={18}
                    className={expanded ? "rotate-180" : ""}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      id={"detail-" + g.slug}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: reduced ? 0 : 0.3 }}
                      className="overflow-hidden"
                    >
                      <div className="disease-detail">
                        <div className="disease-care">
                          <p className="scientific-name">{g.scientificName}</p>
                          {groups.map(([title, items]) => (
                            <section key={title}>
                              <h3>{title}</h3>
                              <ul>
                                {items.map((item) => (
                                  <li key={item}>{item}</li>
                                ))}
                              </ul>
                            </section>
                          ))}
                          <details className="disease-references">
                            <summary>Referensi panduan</summary>
                            {g.references.map((ref) => (
                              <p key={ref.title}>
                                {ref.title}
                                <br />
                                {ref.source}
                              </p>
                            ))}
                            {rec?.referenceSource && (
                              <p>{rec.referenceSource}</p>
                            )}
                          </details>
                        </div>
                        <section className="disease-treatment">
                          <div className="treatment-title">
                            {cls === "Healthy" ? (
                              <ShieldCheck size={20} />
                            ) : (
                              <FlaskConical size={20} />
                            )}
                            <h3>
                              {cls === "Healthy"
                                ? "Lanjutkan perawatan rutin"
                                : "Rekomendasi obat"}
                            </h3>
                          </div>
                          {cls === "Healthy" ? (
                            <p>
                              Daun sehat tidak memerlukan pengendalian penyakit.
                              Jaga kebersihan kebun dan pantau kondisi daun
                              secara berkala.
                            </p>
                          ) : (
                            <>
                              <p className="treatment-lead">
                                Pilihan bahan aktif dari referensi panduan.
                                Pastikan produk terdaftar untuk tomat dan ikuti
                                label penggunaannya.
                              </p>
                              {g.recommendedTreatments.map((item, idx) => {
                                const visual =
                                  TREATMENT_CATEGORY_VISUALS[item.category];
                                const imgSrc = item.imageUrl ?? visual.imageUrl;
                                const packLabel =
                                  item.packagingType ?? visual.packagingType;
                                const productList = item.exampleProducts
                                  .split(",")
                                  .map((p) => p.trim())
                                  .filter(Boolean);

                                return (
                                  <details
                                    key={item.activeIngredient}
                                    open={idx === 0}
                                    className="treatment-option"
                                  >
                                    <summary>
                                      <div className="treatment-summary-main">
                                        <img
                                          src={imgSrc}
                                          alt={`Ilustrasi kemasan ${item.category}`}
                                          loading="lazy"
                                          className="treatment-thumb"
                                        />
                                        <span>
                                          <b>{item.activeIngredient}</b>
                                          <small>
                                            {item.category}
                                            {item.fracCode
                                              ? " · " + item.fracCode
                                              : ""}
                                          </small>
                                        </span>
                                      </div>
                                      <ChevronDown size={16} />
                                    </summary>
                                    <div>
                                      <div className="treatment-visual-card">
                                        <img
                                          src={imgSrc}
                                          alt={`Referensi bentuk kemasan ${item.activeIngredient}`}
                                          loading="lazy"
                                          className="treatment-photo"
                                        />
                                        <div className="treatment-visual-meta">
                                          <span className="treatment-pack-badge">
                                            {packLabel}
                                          </span>
                                          <p className="treatment-products-label">
                                            Contoh produk di toko tani:
                                          </p>
                                          <div className="treatment-product-chips">
                                            {productList.map((prod) => (
                                              <span
                                                key={prod}
                                                className="treatment-product-chip"
                                              >
                                                {prod}
                                              </span>
                                            ))}
                                          </div>
                                          <small className="treatment-caption">
                                            Ilustrasi bentuk kemasan umum · pastikan
                                            bahan aktif &amp; izin Kementan pada
                                            label.
                                          </small>
                                        </div>
                                      </div>
                                      <p>{item.usageRole}</p>
                                      <small>{item.source}</small>
                                    </div>
                                  </details>
                                );
                              })}
                              {g.treatmentCaution && (
                                <p className="treatment-note">
                                  {g.treatmentCaution}
                                </p>
                              )}
                            </>
                          )}
                        </section>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Card>
            );
          })}
        </div>
        {!filtered.length && (
          <Card className="text-center py-12">
            <Search className="mx-auto mb-3 text-forest" />
            <h2>Tidak ada panduan yang cocok</h2>
            <p className="mt-2 text-sm text-text-secondary">
              Coba kata lain atau tampilkan semua kondisi.
            </p>
            <button
              className="mt-4 text-forest underline"
              onClick={() => {
                setSearch("");
                setSeverity("all");
              }}
            >
              Reset pencarian
            </button>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
