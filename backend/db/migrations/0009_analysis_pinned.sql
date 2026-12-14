-- Whether the user pinned the analysis to the top of the menu.
ALTER TABLE public.analysis_history ADD COLUMN pinned BOOLEAN NOT NULL DEFAULT false;
