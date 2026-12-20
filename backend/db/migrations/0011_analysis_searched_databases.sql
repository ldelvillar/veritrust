-- Literature sources that answered the Run's searches, with or without results; NULL while pending/failed.
ALTER TABLE public.analysis_history
    ADD COLUMN searched_databases TEXT[];
