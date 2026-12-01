import type { DomainId } from "@/types/api";

export interface SampleCatalogItem {
  id: string;
  title: string;
  domain: DomainId;
  category: string;
  trendStatus: "Emerging" | "Stable" | "Declining";
  imageUrl: string;
  matchScore: number;
}

export const SAMPLE_CATALOG: SampleCatalogItem[] = [
  {
    id: "f-coat",
    title: "Tailored Trench Coat",
    domain: "fashion",
    category: "Outerwear",
    trendStatus: "Emerging",
    imageUrl: "/images/sample-coat.jpg",
    matchScore: 0.964,
  },
  {
    id: "f-sneakers",
    title: "Minimalist Leather Sneakers",
    domain: "fashion",
    category: "Footwear",
    trendStatus: "Stable",
    imageUrl: "/images/sample-sneakers.jpg",
    matchScore: 0.932,
  },
  {
    id: "f-blazer",
    title: "Structured Wool Blazer",
    domain: "fashion",
    category: "Tailoring",
    trendStatus: "Emerging",
    imageUrl: "/images/sample-blazer.png".replace(".png", ".jpg"),
    matchScore: 0.917,
  },
  {
    id: "a-sedan",
    title: "Metallic Sport Sedan",
    domain: "automobiles",
    category: "Sedan",
    trendStatus: "Emerging",
    imageUrl: "/images/sample-sedan.jpg",
    matchScore: 0.951,
  },
  {
    id: "f-tote",
    title: "Structured Leather Tote",
    domain: "fashion",
    category: "Accessories",
    trendStatus: "Stable",
    imageUrl: "/images/sample-tote.jpg",
    matchScore: 0.894,
  },
];
