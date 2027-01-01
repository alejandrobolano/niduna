do $migration$
declare
  summary_sql text := pg_get_functiondef('public.get_care_range_summary(uuid,timestamptz,timestamptz)'::regprocedure);
  trend_sql text := pg_get_functiondef('public.get_care_summary_trend(uuid,timestamptz,timestamptz,integer)'::regprocedure);
  old_limit text := 'target_range_end - target_range_start > interval ''31 days''';
  year_limit text := 'target_range_end - target_range_start > interval ''366 days 2 hours''';
  old_buckets text := 'target_bucket_minutes not in (240, 1440)';
begin
  if strpos(summary_sql, old_limit) = 0 or strpos(trend_sql, old_limit) = 0
    or strpos(trend_sql, old_buckets) = 0 then
    raise exception 'unexpected_care_summary_definition';
  end if;
  execute replace(summary_sql, old_limit, year_limit);
  execute replace(replace(trend_sql, old_limit, year_limit), old_buckets,
    'target_bucket_minutes is null
    or target_bucket_minutes not in (240, 1440, 10080, 40320)
    or (target_bucket_minutes <= 1440 and target_range_end - target_range_start > interval ''31 days'')
    or (target_bucket_minutes = 10080 and target_range_end - target_range_start > interval ''140 days'')');
end
$migration$;
