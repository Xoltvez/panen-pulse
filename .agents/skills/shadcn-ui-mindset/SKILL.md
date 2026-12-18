---
name: shadcn-ui-mindset
description: >-
  Prinsip desain dan arsitektur komponen ala ui.shadcn.com (New York style, semantic tokens,
  komposisi modular, aksesibilitas penuh, dan ikon bertema warna lembut iOS/Bento).
---

# shadcn/ui Mindset & PANENPULSE UI Craft

1. **Compositional Primitives (`@/components/ui`):** Bangun UI dari komponen kecil yang komposabel (`Button`, `Card`, `Badge`, `Input`, `Alert`, `IconTile`, `ResponsiveModal`, `Skeleton`) dengan token warna semantik.
2. **Official Registry Sync:** Gunakan `components.json` di root proyek agar komponen resmi dari `https://ui.shadcn.com/` dapat dicari dan dipasang melalui `npx shadcn@latest add <component>` atau melalui **shadcn MCP server** (`npx shadcn@latest mcp`).
3. **Calm Visual Hierarchy:** Utamakan whitespace yang seimbang, border tipis `#E6E8E3`, sudut konsisten (`16px`–`24px`), dan hindari gradien berlebihan atau *glassmorphism* yang ramai.
4. **Semantic Colored Iconography (`IconTile`):** Gunakan kontainer ikon berwarna semantik lembut (*tinted squircles*) agar navigasi, metrik cuaca, dan status penyakit langsung terbaca sekilas tanpa terasa polos atau terlalu mencolok.
