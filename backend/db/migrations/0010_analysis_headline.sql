-- The Health Expert's band headline; NULL while pending/failed or when the model gave no usable one, and the page then shows the Verdict's generic headline.
ALTER TABLE public.analysis_history
    ADD COLUMN headline TEXT CHECK (headline IS NULL OR char_length(headline) <= 75);
