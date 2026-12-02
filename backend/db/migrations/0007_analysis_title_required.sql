-- Rows finished before titles existed get the label the app showed for them, then every done Analysis must carry a non-blank title.
UPDATE public.analysis_history
SET title = COALESCE(
    NULLIF(btrim(left(regexp_replace(COALESCE(
        NULLIF(btrim(input_url), ''),
        NULLIF(btrim(file_filename), ''),
        NULLIF(btrim(input_text), '')
    ), '\s+', ' ', 'g'), 120)), ''),
    'Análisis sin título'
)
WHERE status = 'done' AND title IS NULL;

ALTER TABLE public.analysis_history
    ADD CONSTRAINT analysis_history_title_when_done
    CHECK (status <> 'done' OR btrim(coalesce(title, '')) <> '');
