ALTER TABLE public.competition_settings ADD COLUMN active_categories public.competitor_category[] NOT NULL DEFAULT ARRAY['masters_men','masters_women','u30_men','u30_women','u40_men','u40_women','seniors_men','seniors_women']::public.competitor_category[];
CREATE OR REPLACE FUNCTION public.is_competition_open() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (
 SELECT 1 FROM public.competition_settings s
 JOIN public.competitors c ON c.id = (SELECT auth.uid())
 WHERE s.opens_at IS NOT NULL AND now() >= s.opens_at
 AND (s.closes_at IS NULL OR now() < s.closes_at)
 AND c.category = ANY(s.active_categories)
 );
$$;
REVOKE EXECUTE ON FUNCTION public.is_competition_open() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_competition_open() TO authenticated, service_role;