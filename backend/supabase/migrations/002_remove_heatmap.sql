-- Remove the blur heatmap feature (out of scope for the hackathon).
-- The 0-100 image quality score stays; only the heatmap grid and its centre point are dropped.
alter table public.id_documents drop column if exists heatmap;
alter table public.id_documents drop column if exists hx;
alter table public.id_documents drop column if exists hy;
