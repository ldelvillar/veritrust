-- Sources now carry a Spanish translation of their quote; an older one has none, and its summary stays unread under its old key.
UPDATE public.analysis_history
SET sources = (
    SELECT jsonb_agg(
        source || jsonb_build_object('quote_es', NULL)
        ORDER BY position
    )
    FROM jsonb_array_elements(sources) WITH ORDINALITY AS item(source, position)
)
WHERE jsonb_typeof(sources) = 'array' AND jsonb_array_length(sources) > 0;
