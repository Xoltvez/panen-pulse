import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowUpRight,
  ArrowDown,
  ScanLine,
  Sprout,
  CloudSun,
  BookOpen,
  Play,
} from "lucide-react";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { DiseaseLeafIllustration } from "@/components/ui/DiseaseLeafIllustration";
import { DISEASE_GUIDES } from "@/data/diseases";
import { TOMATO_DISEASE_CLASSES } from "@/types/domain";
import "./landing.css";
gsap.registerPlugin(ScrollTrigger);
const Tour = lazy(() =>
  import("@/components/three/TomatoFarm3DScene").then((m) => ({
    default: m.TomatoFarm3DScene,
  })),
);
const Education = lazy(() =>
  import("@/components/education/LandingEducationShowcase").then((m) => ({
    default: m.LandingEducationShowcase,
  })),
);
export function LandingPage() {
  const root = useRef<HTMLDivElement>(null);
  const [tour, setTour] = useState(false);
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      if (document.documentElement.dataset.reduceMotion === "true") return;
      const ctx = gsap.context(() => {
        gsap.from(".land-intro > *", {
          y: 28,
          opacity: 0,
          stagger: 0.1,
          duration: 1,
          ease: "power3.out",
        });
        gsap.to(".land-hero-photo", {
          yPercent: 14,
          ease: "none",
          scrollTrigger: {
            trigger: ".land-hero",
            start: "top top",
            end: "bottom top",
            scrub: 1,
          },
        });
        gsap.utils
          .toArray<HTMLElement>(".land-reveal")
          .forEach((el) =>
            gsap.from(el, {
              y: 30,
              opacity: 0,
              duration: 0.8,
              ease: "power3.out",
              scrollTrigger: { trigger: el, start: "top 94%", once: true },
            }),
          );
      }, root);
      return () => ctx.revert();
    });
    return () => media.revert();
  }, []);
  return (
    <div ref={root} className="landing">
      <PublicNavbar />
      <main>
        <section className="land-hero">
          <div className="land-hero-photo">
            <img
              src="/images/tomato-greenhouse-hd.jpg"
              alt="Tanaman tomat di rumah kaca"
              fetchPriority="high"
            />
          </div>
          <div className="land-shade" />
          <div className="land-intro">
            <span className="land-kicker">
              <span /> TUMBUH BERSAMA PANENPULSE
            </span>
            <h1>
              Lebih dekat
              <br />
              dengan kebun.
              <br />
              <em>Lebih yakin merawat.</em>
            </h1>
            <p>
              Dari sehelai daun hingga seluruh kebun. Kenali kondisi tanaman,
              jelajahi petak 3D, dan ikuti perkembangannya setiap hari.
            </p>
            <div className="land-actions">
              <Link className="land-button light" to="/login?redirect=%2Ffarms">
                Jelajahi kebun 3D <ArrowUpRight size={18} />
              </Link>
              <Link className="land-text-link" to="/diagnosis">
                Pindai daun <ScanLine size={18} />
              </Link>
            </div>
          </div>
          <div className="land-hero-foot">
            <span>DIRANCANG UNTUK PETANI TOMAT</span>
            <a href="#solusi">
              Temukan kemungkinan <ArrowDown size={16} />
            </a>
          </div>
        </section>
        <section id="solusi" className="land-section">
          <div className="land-section-head land-reveal">
            <div>
              <span className="land-kicker">SATU KEBUN. SEMUA TERHUBUNG.</span>
              <h2>
                Perawatan yang terasa
                <br />
                <em>lebih sederhana.</em>
              </h2>
            </div>
            <p>
              Mulai dari yang Anda lihat hari ini.
              <br />
              Simpan pengamatan untuk langkah berikutnya.
            </p>
          </div>
          <div className="land-bento">
            <Link
              to="/login?redirect=%2Ffarms"
              className="land-feature land-feature-main land-reveal"
            >
              <div className="land-feature-copy">
                <span className="land-number">01 / JELAJAHI</span>
                <h3>
                  Kebun Anda.
                  <br />
                  Perspektif baru.
                </h3>
                <p>
                  Susun petak, dekati tanaman, dan jalani ronda kebun dalam
                  ruang 3D interaktif.
                </p>
                <span className="land-feature-link">
                  Buka Kebun 3D <ArrowUpRight size={18} />
                </span>
              </div>
              <div className="land-mini-garden" aria-hidden="true">
                {Array.from({ length: 12 }, (_, i) => (
                  <div key={i}>
                    <Sprout />
                    <span />
                  </div>
                ))}
              </div>
            </Link>
            <Link
              to="/diagnosis"
              className="land-feature land-scan land-reveal"
            >
              <div>
                <span className="land-number">02 / KENALI</span>
                <h3>
                  Cerita di balik
                  <br />
                  sehelai daun.
                </h3>
                <p>
                  Unggah foto untuk skrining awal, lalu pelajari gejala dan
                  penanganannya.
                </p>
                <span className="land-feature-link">
                  Mulai pemeriksaan <ArrowUpRight size={18} />
                </span>
              </div>
              <div className="land-scan-art">
                <img
                  src="/samples/healthy.jpg"
                  alt="Contoh foto daun untuk pemeriksaan"
                  loading="lazy"
                />
                <i />
                <ScanLine />
              </div>
            </Link>
            <Link
              id="cuaca"
              to="/weather"
              className="land-feature land-weather land-reveal"
            >
              <CloudSun size={54} strokeWidth={1} />
              <div>
                <span className="land-number">03 / PANTAU</span>
                <h3>Selangkah lebih siap.</h3>
                <p>Lihat prakiraan cuaca dan catat perkembangan kebun Anda.</p>
              </div>
              <ArrowUpRight size={22} />
            </Link>
          </div>
        </section>
        <section id="simulasi-3d" className="land-tour land-reveal">
          <div className="land-section-head">
            <div>
              <span className="land-kicker">RUANG UNTUK MENJELAJAH</span>
              <h2>Masuk. Lihat lebih dekat.</h2>
            </div>
            <Link className="land-button" to="/login?redirect=%2Ffarms">
              Buka kebun saya <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="land-tour-stage">
            {tour ? (
              <Suspense fallback={<p>Menyiapkan kebun 3D…</p>}>
                <Tour className="h-full w-full" />
              </Suspense>
            ) : (
              <>
                <img
                  src="/images/tomato-greenhouse-hd.jpg"
                  alt="Pratinjau tur rumah kaca"
                  loading="lazy"
                />
                <button
                  className="land-button light"
                  onClick={() => setTour(true)}
                >
                  <Play size={18} /> Mulai tur 3D
                </button>
                <span>Tur kebun contoh interaktif</span>
              </>
            )}
          </div>
        </section>
        <section id="cara-kerja" className="land-section">
          <div className="land-section-head land-reveal">
            <div>
              <span className="land-kicker">
                DARI PENGAMATAN MENJADI KEBIASAAN
              </span>
              <h2>
                Tiga langkah.
                <br />
                <em>Lebih kenal tanaman.</em>
              </h2>
            </div>
          </div>
          <div className="land-steps">
            {(
              [
                [
                  "01",
                  "Amati daun",
                  "Ambil foto daun dengan cahaya merata dan latar yang sederhana.",
                  ScanLine,
                ],
                [
                  "02",
                  "Pahami kondisinya",
                  "Pelajari hasil skrining bersama panduan gejala dan perawatan.",
                  BookOpen,
                ],
                [
                  "03",
                  "Kembali ke kebun",
                  "Catat pengamatan pada petak, lalu bandingkan pada ronda berikutnya.",
                  Sprout,
                ],
              ] as const
            ).map(([n, title, copy, Icon]) => (
              <article className="land-reveal" key={n as string}>
                <div>
                  <span>{n as string}</span>
                  <Icon size={22} />
                </div>
                <h3>{title as string}</h3>
                <p>{copy as string}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="info-penyakit" className="land-section land-library">
          <div className="land-section-head land-reveal">
            <div>
              <span className="land-kicker">PUSTAKA DAUN</span>
              <h2>Kenali tanda kecilnya.</h2>
            </div>
            <Link className="land-text-link" to="/diseases">
              Semua panduan <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="land-diseases">
            {TOMATO_DISEASE_CLASSES.map((c) => (
              <Link
                className="land-reveal"
                key={c}
                to={"/diseases?penyakit=" + DISEASE_GUIDES[c].slug}
              >
                <DiseaseLeafIllustration disease={c} size="lg" />
                <h3>{DISEASE_GUIDES[c].indonesianName.split(" (")[0]}</h3>
                <span>
                  Lihat panduan <ArrowUpRight size={14} />
                </span>
              </Link>
            ))}
          </div>
        </section>
        <div id="edukasi">
          <Suspense fallback={null}>
            <Education />
          </Suspense>
        </div>
        <section className="land-cta land-reveal">
          <span className="land-kicker">MULAI DARI KEBUN ANDA</span>
          <h2>
            Setiap tanaman
            <br />
            layak diperhatikan.
          </h2>
          <Link className="land-button light" to="/login?redirect=%2Ffarms">
            Coba Kebun 3D <ArrowUpRight size={18} />
          </Link>
          <p>Tersedia akun demo untuk menjelajah.</p>
        </section>
      </main>
      <footer className="land-footer">
        <BrandLogo />
        <div>
          <Link to="/diseases">Info penyakit</Link>
          <Link to="/education">Edukasi</Link>
          <Link to="/login">Masuk</Link>
        </div>
        <p>© {new Date().getFullYear()} PANENPULSE</p>
      </footer>
    </div>
  );
}
