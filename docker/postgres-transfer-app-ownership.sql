DO $$
DECLARE rec RECORD;
BEGIN
  FOR rec IN
    SELECT c.relname,c.relkind FROM pg_class c
    WHERE c.relnamespace='public'::regnamespace
      AND c.relkind IN ('r','p','S','v','m')
      AND c.relowner=current_user::regrole
      AND NOT EXISTS (
        SELECT 1 FROM pg_depend d
        WHERE d.classid='pg_class'::regclass AND d.objid=c.oid AND d.deptype='e'
      )
  LOOP
    IF rec.relkind='S' THEN
      EXECUTE format('ALTER SEQUENCE public.%I OWNER TO cultura_migrator', rec.relname);
    ELSIF rec.relkind='v' THEN
      EXECUTE format('ALTER VIEW public.%I OWNER TO cultura_migrator', rec.relname);
    ELSIF rec.relkind='m' THEN
      EXECUTE format('ALTER MATERIALIZED VIEW public.%I OWNER TO cultura_migrator', rec.relname);
    ELSE
      EXECUTE format('ALTER TABLE public.%I OWNER TO cultura_migrator', rec.relname);
    END IF;
  END LOOP;
  FOR rec IN
    SELECT t.typname FROM pg_type t
    WHERE t.typnamespace='public'::regnamespace
      AND t.typtype='e'
      AND t.typowner=current_user::regrole
      AND NOT EXISTS (
        SELECT 1 FROM pg_depend d
        WHERE d.classid='pg_type'::regclass AND d.objid=t.oid AND d.deptype='e'
      )
  LOOP
    EXECUTE format('ALTER TYPE public.%I OWNER TO cultura_migrator', rec.typname);
  END LOOP;
END $$;
