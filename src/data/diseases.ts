import type { TomatoDiseaseClass } from '@/types/domain';

export type TreatmentCategory =
  | 'Fungisida Kontak'
  | 'Fungisida Sistemik'
  | 'Fungisida Kombinasi'
  | 'Bakterisida'
  | 'Hayati / Organik';

export interface TreatmentOption {
  activeIngredient: string;
  category: TreatmentCategory;
  fracCode?: string;
  exampleProducts: string;
  usageRole: string;
  source: string;
  imageUrl?: string;
  packagingType?: string;
}

export const TREATMENT_CATEGORY_VISUALS: Record<
  TreatmentCategory,
  { imageUrl: string; packagingType: string }
> = {
  'Fungisida Kontak': {
    imageUrl: '/images/treatments/fungisida-kontak.jpg',
    packagingType: 'Kemasan Pouch Tepung (WP)',
  },
  'Fungisida Sistemik': {
    imageUrl: '/images/treatments/fungisida-sistemik.jpg',
    packagingType: 'Botol Cairan Pekat (EC / SC)',
  },
  'Fungisida Kombinasi': {
    imageUrl: '/images/treatments/fungisida-kombinasi.jpg',
    packagingType: 'Botol & Dus Kemasan Ganda',
  },
  Bakterisida: {
    imageUrl: '/images/treatments/bakterisida.jpg',
    packagingType: 'Kemasan Tepung Bakterisida',
  },
  'Hayati / Organik': {
    imageUrl: '/images/treatments/hayati-organik.jpg',
    packagingType: 'Botol Biofungisida Hayati',
  },
};

export interface DiseaseGuide {
  id: TomatoDiseaseClass;
  slug: string;
  indonesianName: string;
  scientificName: string;
  severity: 'healthy' | 'warning' | 'danger';
  shortDescription: string;
  visualSymptoms: string[];
  riskFactors: string[];
  prevention: string[];
  management: string[];
  recommendedTreatments: TreatmentOption[];
  treatmentCaution?: string;
  references: { title: string; source: string }[];
}

export const DISEASE_GUIDES: Record<TomatoDiseaseClass, DiseaseGuide> = {
  Healthy: {
    id: 'Healthy',
    slug: 'healthy',
    indonesianName: 'Daun Tomat Sehat',
    scientificName: 'Solanum lycopersicum (Kondisi Normal)',
    severity: 'healthy',
    shortDescription:
      'Daun tampak hijau merata tanpa bercak nekrotik, lesi basah, atau lapisan spora jamur.',
    visualSymptoms: [
      'Warna hijau segar dan merata pada seluruh helai daun.',
      'Tidak ditemukan bercak konsentris, tepi menguning (klorosis), atau bercak berair.',
      'Permukaan bawah daun bersih dari lapisan beludru keunguan/abu-abu.',
    ],
    riskFactors: [
      'Tetap waspada saat kelembapan udara tinggi (>80%) atau musim hujan berkepanjangan.',
    ],
    prevention: [
      'Pertahankan jarak tanam yang cukup untuk sirkulasi udara.',
      'Siram pada pangkal batang di pagi hari agar daun tidak basah terlalu lama.',
      'Lakukan pemantauan rutin setiap 2–3 hari.',
    ],
    management: [
      'Tidak diperlukan tindakan pengendalian penyakit.',
      'Lanjutkan pemupukan berimbang dan sanitasi gulma di sekitar bedengan.',
    ],
    recommendedTreatments: [],
    references: [
      {
        title: 'Panduan Budidaya Tomat Sehat',
        source: 'Balai Penelitian Tanaman Sayuran (Balitsa), Kementan RI',
      },
    ],
  },
  'Early Blight': {
    id: 'Early Blight',
    slug: 'early-blight',
    indonesianName: 'Bercak Kering (Early Blight)',
    scientificName: 'Alternaria solani',
    severity: 'warning',
    shortDescription:
      'Penyakit jamur yang umumnya menyerang daun tua terlebih dahulu dengan pola bercak bercincin konsentris seperti papan sasaran.',
    visualSymptoms: [
      'Bercak cokelat tua hingga hitam berbentuk bulat dengan cincin konsentris khas.',
      'Sering dikelilingi lingkaran kuning (halo klorosis) di sekitar bercak.',
      'Umumnya dimulai dari daun bagian bawah lalu menyebar ke atas.',
    ],
    riskFactors: [
      'Suhu hangat (24–29°C) disertai embun pagi atau hujan rintik-rintik.',
      'Tanaman kekurangan nitrogen atau mengalami stres buah lebat.',
      'Sisa tanaman terinfeksi yang masih tertinggal di lahan.',
    ],
    prevention: [
      'Gunakan mulsa plastik atau jerami untuk mengurangi percikan spora dari tanah.',
      'Lakukan rotasi tanaman dengan famili non-Solanaceae minimal 2–3 musim.',
      'Pangkas daun bawah yang menyentuh tanah.',
    ],
    management: [
      'Petik dan musnahkan daun yang terinfeksi berat di luar area kebun.',
      'Hindari penyiraman dari atas tajuk (overhead irrigation).',
      'Lakukan penyemprotan fungisida berbahan aktif sesuai rekomendasi di bawah secara bergilir (rotasi) untuk mencegah resistensi.',
    ],
    recommendedTreatments: [
      {
        activeIngredient: 'Klorotalonil (Chlorothalonil)',
        category: 'Fungisida Kontak',
        fracCode: 'FRAC M5',
        exampleProducts: 'Dakonil, Bravo',
        usageRole:
          'Membentuk lapisan pelindung di permukaan daun untuk mencegah spora Alternaria berkecambah; cocok sebagai semprotan dasar pencegahan.',
        source: 'UC IPM & Cornell Extension',
      },
      {
        activeIngredient: 'Mankozeb / Propineb (Mancozeb / Propineb)',
        category: 'Fungisida Kontak',
        fracCode: 'FRAC M3',
        exampleProducts: 'Dithane M-45, Antracol',
        usageRole:
          'Fungisida protektif spektrum luas untuk menekan bercak daun sejak dini; Propineb juga membantu suplai unsur hara mikro seng (Zn).',
        source: 'Balitsa Kementan RI & UC IPM',
      },
      {
        activeIngredient: 'Difenokonazol (Difenoconazole)',
        category: 'Fungisida Sistemik',
        fracCode: 'FRAC 3',
        exampleProducts: 'Score',
        usageRole:
          'Fungisida sistemik golongan triazol dengan daya protektif dan kuratif terhadap infeksi Alternaria solani yang sudah mulai muncul.',
        source: 'Cornell Extension & Balitsa Kementan RI',
      },
      {
        activeIngredient:
          'Azoksistrobin + Difenokonazol (Azoxystrobin + Difenoconazole)',
        category: 'Fungisida Kombinasi',
        fracCode: 'FRAC 11 + 3',
        exampleProducts: 'AmistarTop, Quadris Top',
        usageRole:
          'Kombinasi dua cara kerja sistemik untuk serangan aktif sekaligus menurunkan risiko jamur menjadi kebal.',
        source: 'NCSU Extension & Cornell Extension',
      },
    ],
    treatmentCaution:
      'Rotasikan fungisida kontak (FRAC M3/M5) dan sistemik (FRAC 3/11) agar jamur tidak kebal. Selalu ikuti dosis resmi pada label kemasan dan patuhi masa tunggu sebelum panen (PHI).',
    references: [
      {
        title: 'Tomato Diseases · Early Blight (Alternaria solani)',
        source: 'Cornell University Vegetable MD Online',
      },
      {
        title: 'Tomato Early Blight Pest Management Guidelines',
        source: 'UC IPM (University of California)',
      },
    ],
  },
  'Late Blight': {
    id: 'Late Blight',
    slug: 'late-blight',
    indonesianName: 'Hawar Daun (Late Blight)',
    scientificName: 'Phytophthora infestans',
    severity: 'danger',
    shortDescription:
      'Penyakit oomycete yang sangat agresif dan dapat merusak daun, batang, serta buah dalam waktu singkat pada kondisi sejuk dan lembap.',
    visualSymptoms: [
      'Bercak basah (water-soaked) berwarna hijau gelap hingga cokelat keunguan yang cepat meluas.',
      'Tepi bercak sering tampak pucat atau hijau muda.',
      'Saat lembap, muncul lapisan putih tipis (sporangia) di sisi bawah daun.',
    ],
    riskFactors: [
      'Kelembapan relatif tinggi (>85–90%) dan suhu sejuk (15–22°C).',
      'Kabut tebal, hujan berkepanjangan, dan drainase lahan yang buruk.',
    ],
    prevention: [
      'Gunakan varietas toleran jika tersedia dan bibit bebas penyakit.',
      'Pastikan drainase bedengan lancar dan jarak tanam tidak terlalu rapat.',
      'Pantau prakiraan cuaca lembap untuk kewaspadaan dini.',
    ],
    management: [
      'Segera isolasi dan buang bagian tanaman yang bergejala agar tidak menular ke seluruh blok.',
      'Jangan mengomposkan sisa tanaman yang terkena hawar daun.',
      'Terapkan penyemprotan fungisida preventif maupun sistemik khusus oomycete sesuai daftar bahan aktif di bawah pada cuaca lembap.',
    ],
    recommendedTreatments: [
      {
        activeIngredient: 'Mankozeb / Klorotalonil (Mancozeb / Chlorothalonil)',
        category: 'Fungisida Kontak',
        fracCode: 'FRAC M3 / M5',
        exampleProducts: 'Dithane M-45, Dakonil',
        usageRole:
          'Pelindung wajib sebelum gejala meluas saat cuaca sejuk, hujan, atau berkabut untuk mencegah spora menempel di daun.',
        source: 'UC IPM & NCSU Extension',
      },
      {
        activeIngredient: 'Dimetomorf (Dimethomorph)',
        category: 'Fungisida Sistemik',
        fracCode: 'FRAC 40',
        exampleProducts: 'Acrobat',
        usageRole:
          'Bekerja translaminar dan spesifik menghentikan perkembangan serta sporulasi patogen oomycete (Phytophthora infestans) di dalam jaringan daun.',
        source: 'Balitsa Kementan RI & Plantwise',
      },
      {
        activeIngredient: 'Simoksanil + Mankozeb (Cymoxanil + Mancozeb)',
        category: 'Fungisida Kombinasi',
        fracCode: 'FRAC 27 + M3',
        exampleProducts: 'Curzate',
        usageRole:
          'Memadukan aksi kuratif lokal dan pelindung kontak untuk mengerem laju serangan hawar daun yang baru terdeteksi.',
        source: 'Balitsa Kementan RI & University Extension',
      },
      {
        activeIngredient:
          'Metalaksil / Mefenoksam + Mankozeb (Metalaxyl + Mancozeb)',
        category: 'Fungisida Kombinasi',
        fracCode: 'FRAC 4 + M3',
        exampleProducts: 'Ridomil Gold',
        usageRole:
          'Fungisida sistemik campuran untuk infeksi aktif; jangan digunakan tunggal dan batasi jumlah aplikasi per musim karena Phytophthora cepat resisten.',
        source: 'UC IPM & Plantwise',
      },
    ],
    treatmentCaution:
      'Hawar daun menyebar sangat cepat saat hujan atau embun tebal. Semprot merata hingga bagian bawah daun setiap 7–10 hari pada kondisi berisiko, rotasikan golongan FRAC, dan patuhi dosis label kemasan.',
    references: [
      {
        title: 'Late Blight of Tomato (Phytophthora infestans)',
        source: 'Cornell University Vegetable MD Online',
      },
      {
        title: 'Pengendalian Penyakit Busuk Daun Tomat',
        source: 'Balitsa, Kementerian Pertanian RI',
      },
    ],
  },
  'Bacterial Spot': {
    id: 'Bacterial Spot',
    slug: 'bacterial-spot',
    indonesianName: 'Bercak Bakteri (Bacterial Spot)',
    scientificName: 'Xanthomonas spp.',
    severity: 'warning',
    shortDescription:
      'Infeksi bakteri yang menyebabkan bercak kecil berair pada daun dan dapat mengurangi luas permukaan fotosintesis.',
    visualSymptoms: [
      'Bercak kecil (1–3 mm) berbentuk tidak beraturan, awalnya tampak basah/berminyak.',
      'Bercak berubah menjadi cokelat kehitaman dan bagian tengahnya bisa mengering atau berlubang.',
      'Daun dapat menguning dan gugur lebih awal pada infeksi berat.',
    ],
    riskFactors: [
      'Hujan deras disertai angin kencang yang menyebarkan percikan bakteri.',
      'Bekerja di kebun (pemangkasan/panen) saat daun masih basah.',
      'Benih atau bibit yang membawa bakteri.',
    ],
    prevention: [
      'Gunakan benih bersertifikat dan bebas patogen.',
      'Hindari menyentuh atau memangkas tanaman saat dedaunan basah.',
      'Bersihkan peralatan pangkas antar blok tanaman.',
    ],
    management: [
      'Singkirkan tanaman muda yang terinfeksi parah sejak awal.',
      'Kurangi irigasi percik dan perbaiki aliran udara antar baris.',
      'Gunakan bakterisida terdaftar (bukan fungisida biasa) karena penyebabnya adalah bakteri Xanthomonas.',
    ],
    recommendedTreatments: [
      {
        activeIngredient:
          'Tembaga Hidroksida / Tembaga Oksiklorida (Copper Hydroxide / Oxychloride)',
        category: 'Bakterisida',
        fracCode: 'FRAC M1',
        exampleProducts: 'Kocide, Nordox',
        usageRole:
          'Lapisan pelindung utama berbasis tembaga di permukaan daun untuk menekan infeksi dan penyebaran bakteri Xanthomonas.',
        source: 'UF/IFAS & UC IPM',
      },
      {
        activeIngredient: 'Tembaga + Mankozeb (Copper + Mancozeb)',
        category: 'Bakterisida',
        fracCode: 'FRAC M1 + M3',
        exampleProducts: 'Campuran tangki tembaga + Dithane M-45',
        usageRole:
          'Mankozeb meningkatkan pelepasan ion tembaga aktif (Cu²⁺) sehingga pengendalian lebih efektif pada galur bakteri yang mulai toleran terhadap tembaga.',
        source: 'UF/IFAS Extension',
      },
      {
        activeIngredient:
          'Streptomisin Sulfat / Oksitetrasiklin (Streptomycin / Oxytetracycline)',
        category: 'Bakterisida',
        fracCode: 'Antibiotik Pertanian',
        exampleProducts: 'Agrept 20 WP, Bactocyn',
        usageRole:
          'Bakterisida antibiotik sistemik untuk menekan populasi bakteri secara cepat; prioritaskan pada fase bibit atau awal tanam dan hindari pemakaian berlebih agar bakteri tidak resisten.',
        source: 'UF/IFAS, UC IPM & Balitsa Kementan RI',
      },
    ],
    treatmentCaution:
      'Fungisida biasa tidak dapat membunuh bakteri Xanthomonas. Gunakan bakterisida berbahan tembaga atau antibiotik pertanian terdaftar Kementan sesuai dosis label, dan jangan memangkas atau bekerja di kebun saat daun basah.',
    references: [
      {
        title: 'Tomato Bacterial Spot Management',
        source: 'UC IPM (University of California)',
      },
    ],
  },
  'Leaf Mold': {
    id: 'Leaf Mold',
    slug: 'leaf-mold',
    indonesianName: 'Jamur Daun (Leaf Mold)',
    scientificName: 'Passalora fulva (sin. Fulvia fulva)',
    severity: 'warning',
    shortDescription:
      'Penyakit jamur yang sering muncul pada lingkungan sangat lembap atau di dalam rumah kaca (greenhouse) dengan sirkulasi udara kurang baik.',
    visualSymptoms: [
      'Bercak kuning pucat tidak beraturan di permukaan atas daun.',
      'Pada sisi bawah daun tepat di bawah bercak kuning, tumbuh lapisan jamur berwarna hijau zaitun hingga ungu keabu-abuan.',
      'Daun menggulung, mengering, dan akhirnya rontok.',
    ],
    riskFactors: [
      'Kelembapan relatif di atas 85% dalam jangka waktu lama.',
      'Ventilasi greenhouse yang kurang memadai atau tajuk tanaman terlalu rimbun.',
    ],
    prevention: [
      'Tingkatkan ventilasi pada greenhouse atau lakukan perompesan daun tua secara teratur.',
      'Jaga kelembapan ruang tanam dan hindari penyiraman sore hari.',
    ],
    management: [
      'Buang daun terinfeksi secara hati-hati ke dalam kantong tertutup agar spora tidak beterbangan.',
      'Atur ulang jarak tanam, ventilasi greenhouse, dan sirkulasi udara di sekitar tanaman.',
      'Semprotkan fungisida translaminar/sistemik secara merata hingga sisi bawah daun tempat spora berkembang.',
    ],
    recommendedTreatments: [
      {
        activeIngredient: 'Azoksistrobin (Azoxystrobin)',
        category: 'Fungisida Sistemik',
        fracCode: 'FRAC 11',
        exampleProducts: 'Amistar, Quadris',
        usageRole:
          'Bekerja translaminar menembus jaringan daun untuk menekan jamur Passalora fulva yang masuk melalui stomata.',
        source: 'Cornell Extension & AHDB',
      },
      {
        activeIngredient: 'Difenokonazol (Difenoconazole)',
        category: 'Fungisida Sistemik',
        fracCode: 'FRAC 3',
        exampleProducts: 'Score, AmistarTop (kombinasi)',
        usageRole:
          'Fungisida sistemik golongan triazol yang efektif dipakai bergantian dengan golongan FRAC 11 atau FRAC 7.',
        source: 'Cornell Extension & UMN Extension',
      },
      {
        activeIngredient: 'Klorotalonil / Tembaga (Chlorothalonil / Copper)',
        category: 'Fungisida Kontak',
        fracCode: 'FRAC M5 / M1',
        exampleProducts: 'Dakonil, Kocide',
        usageRole:
          'Pelindung kontak di permukaan daun; arahkan nosel semprot hingga menutupi sisi bawah daun tempat lapisan jamur hijau zaitun muncul.',
        source: 'AHDB & Cornell Extension',
      },
      {
        activeIngredient: 'Bacillus subtilis (strain QST 713)',
        category: 'Hayati / Organik',
        fracCode: 'FRAC BM02',
        exampleProducts: 'Serenade ASO / biofungisida Bacillus subtilis',
        usageRole:
          'Biofungisida hayati untuk pencegahan dini dan memperpanjang interval semprot kimia di dalam greenhouse.',
        source: 'AHDB & University Extension',
      },
    ],
    treatmentCaution:
      'Penyemprotan saja kurang efektif jika kelembapan greenhouse tetap di atas 85%. Kombinasikan pengendalian obat dengan perbaikan ventilasi dan rotasi golongan FRAC sesuai label kemasan.',
    references: [
      {
        title: 'Tomato Leaf Mold Identification & Control',
        source: 'University of Minnesota Extension',
      },
    ],
  },
  'Target Spot': {
    id: 'Target Spot',
    slug: 'target-spot',
    indonesianName: 'Bercak Target (Target Spot)',
    scientificName: 'Corynespora cassiicola',
    severity: 'warning',
    shortDescription:
      'Penyakit jamur yang menimbulkan bercak cokelat dengan lingkaran konsentris halus pada daun, batang, maupun buah tomat.',
    visualSymptoms: [
      'Titik-titik kecil berair yang berkembang menjadi bercak cokelat dengan tepi lebih gelap.',
      'Sering memperlihatkan pola cincin konsentris mirip Early Blight, namun lebih sering muncul merata pada kanopi tengah-bawah.',
      'Infeksi berat menyebabkan daun menguning dan rontok.',
    ],
    riskFactors: [
      'Suhu hangat (20–30°C) dengan periode daun basah yang lama.',
      'Kanopi tanaman yang sangat rapat dan lembap.',
    ],
    prevention: [
      'Lakukan sanitasi sisa tanaman pascapanen dan rotasi tanaman.',
      'Jaga jarak tanam dan pangkas tunas air berlebih untuk memperbaiki aliran udara.',
    ],
    management: [
      'Buang daun bergejala berat di kanopi bawah dan perbaiki drainase.',
      'Lakukan penyemprotan fungisida protektif secara merata pada daun tengah-bawah serta buah muda dengan rotasi bahan aktif.',
    ],
    recommendedTreatments: [
      {
        activeIngredient: 'Klorotalonil (Chlorothalonil)',
        category: 'Fungisida Kontak',
        fracCode: 'FRAC M5',
        exampleProducts: 'Dakonil, Bravo',
        usageRole:
          'Fungisida kontak paling konsisten dalam uji UF/IFAS untuk mengendalikan Corynespora cassiicola sekaligus mencegah resistensi.',
        source: 'UF/IFAS Extension',
      },
      {
        activeIngredient: 'Mankozeb (Mancozeb)',
        category: 'Fungisida Kontak',
        fracCode: 'FRAC M3',
        exampleProducts: 'Dithane M-45',
        usageRole:
          'Pelindung spektrum luas untuk aplikasi rutin pencegahan atau sebagai pasangan rotasi fungisida sistemik.',
        source: 'UF/IFAS Extension',
      },
      {
        activeIngredient:
          'Azoksistrobin + Difenokonazol (Azoxystrobin + Difenoconazole)',
        category: 'Fungisida Kombinasi',
        fracCode: 'FRAC 11 + 3',
        exampleProducts: 'AmistarTop, Quadris',
        usageRole:
          'Pengendalian sistemik; UF/IFAS menyarankan selalu dirotasi atau dicampur dengan Klorotalonil/Mankozeb karena ditemukan galur jamur yang mulai kurang sensitif terhadap golongan strobilurin (FRAC 11).',
        source: 'UF/IFAS Extension',
      },
    ],
    treatmentCaution:
      'Semprot menyeluruh pada daun kanopi tengah-bawah dan buah muda setiap 10–14 hari sesuai label. Selalu rotasi bahan aktif sistemik dengan Klorotalonil atau Mankozeb.',
    references: [
      {
        title: 'Target Spot of Tomato (Corynespora cassiicola)',
        source: 'UF/IFAS Extension, University of Florida',
      },
    ],
  },
};
