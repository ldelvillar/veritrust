-- Short headline the Extractor writes for each Analysis; NULL while pending/failed, when the model gave none, and for older rows.
ALTER TABLE public.analysis_history
    ADD COLUMN title TEXT CHECK (title IS NULL OR char_length(title) <= 120);
