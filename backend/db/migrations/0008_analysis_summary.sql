-- The Health Expert's summary points, each with the positions in `sources` it cites; NULL when there is no report.
ALTER TABLE public.analysis_history ADD COLUMN summary JSONB;
