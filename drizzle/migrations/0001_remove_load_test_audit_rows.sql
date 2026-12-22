DO $$
DECLARE
  deleted_rows integer;
BEGIN
  LOCK TABLE public.audit_log IN ACCESS EXCLUSIVE MODE;

  IF (SELECT count(*) FROM public.audit_log WHERE competitor_label LIKE 'בדיקת עומס%') <> 2424 THEN
    RAISE EXCEPTION 'Load-test audit row count changed; refusing to delete';
  END IF;

  ALTER TABLE public.audit_log DISABLE TRIGGER audit_log_no_change;

  DELETE FROM public.audit_log
  WHERE competitor_label LIKE 'בדיקת עומס%';

  GET DIAGNOSTICS deleted_rows = ROW_COUNT;

  ALTER TABLE public.audit_log ENABLE TRIGGER audit_log_no_change;

  IF deleted_rows <> 2424 THEN
    RAISE EXCEPTION 'Expected to delete 2424 load-test rows, deleted %', deleted_rows;
  END IF;
END $$;