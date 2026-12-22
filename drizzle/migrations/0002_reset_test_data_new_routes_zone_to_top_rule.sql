DO $$
DECLARE
  n integer;
BEGIN
  LOCK TABLE public.audit_log, public.results, public.competitors, public.routes IN ACCESS EXCLUSIVE MODE;

  DELETE FROM public.results;
  DELETE FROM public.competitor_identities;
  DELETE FROM public.competitors;

  ALTER TABLE public.audit_log DISABLE TRIGGER audit_log_no_change;
  DELETE FROM public.audit_log;
  ALTER TABLE public.audit_log ENABLE TRIGGER audit_log_no_change;

  DELETE FROM public.login_attempts;

  DELETE FROM public.routes;
  INSERT INTO public.routes (route_number, grade, color, top_points, zone_points) VALUES
    (1,'5c','צהוב',4,2),
    (2,'6a','צהוב',6,4),
    (3,'6a','שחור',6,4),
    (4,'6a+','ירוק',8,5),
    (5,'6b','ירוק',10,7),
    (6,'6b','אפור',10,7),
    (7,'6b+','לבן',12,9),
    (8,'6b+','כחול',12,9),
    (9,'6b+','לבן',12,9),
    (10,'6c','צהוב',15,11),
    (11,'6c','ירוק',15,11),
    (12,'6c','צהוב',15,11),
    (13,'6c+','צהוב',18,13),
    (14,'6c+','כתום',18,13),
    (15,'7a','אדום',22,15),
    (16,'7a','כתום',22,15),
    (17,'7a+','אדום',26,18),
    (18,'7a+','צהוב',26,18),
    (19,'7b','שחור',30,20),
    (20,'7b','צהוב',30,20),
    (21,'7b','כחול',30,20),
    (22,'7b+','שחור',35,24),
    (23,'7c','שחור',42,28),
    (24,'7c+','אדום',50,32),
    (25,'8a','שחור',58,38),
    (26,'8a+','כחול',67,44),
    (27,'8b','שחור',77,52),
    (28,'8c','אדום',100,68);

  SELECT count(*) INTO n FROM public.routes;
  IF n <> 28 THEN RAISE EXCEPTION 'Expected 28 routes, found %', n; END IF;
  SELECT count(*) INTO n FROM public.admin_account;
  IF n <> 1 THEN RAISE EXCEPTION 'Operator account missing (% rows)', n; END IF;
  SELECT count(*) INTO n FROM public.competition_settings;
  IF n <> 1 THEN RAISE EXCEPTION 'Competition settings missing (% rows)', n; END IF;
  SELECT count(*) INTO n FROM public.audit_log;
  IF n <> 0 THEN RAISE EXCEPTION 'Change log not empty (% rows)', n; END IF;
END $$;

-- A competitor who turns a Zone into a Top must report more attempts than for the Zone.
-- The operator (and server code without a signed-in user) may store any value.
CREATE OR REPLACE FUNCTION public.results_zone_to_top_check()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $fn$
BEGIN
  IF old.result_type = 'zone' AND new.result_type = 'top' AND new.attempts <= old.attempts
     AND auth.uid() IS NOT NULL AND NOT public.is_operator() THEN
    RAISE EXCEPTION 'A Top after a Zone needs more attempts than the Zone'
      USING ERRCODE = 'ZT001', DETAIL = old.attempts::text;
  END IF;
  RETURN new;
END;
$fn$;

REVOKE ALL ON FUNCTION public.results_zone_to_top_check() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER results_zone_to_top
  BEFORE UPDATE ON public.results
  FOR EACH ROW EXECUTE FUNCTION public.results_zone_to_top_check();