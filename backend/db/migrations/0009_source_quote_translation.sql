-- Sources now carry a Spanish translation of their quote; an older summary is no translation, so it goes and the translation is NULL.
UPDATE public.analysis_history
SET sources = (
    SELECT jsonb_agg(
        (source - 'finding') || jsonb_build_object('quote_es', NULL)
        ORDER BY position
    )
    FROM jsonb_array_elements(sources) WITH ORDINALITY AS item(source, position)
)
WHERE jsonb_typeof(sources) = 'array' AND jsonb_array_length(sources) > 0;
