lock table public.product_feedback in access exclusive mode;
do $$
begin
  if (select count(*) from public.product_feedback) > 1 then
    raise exception 'Unexpected feedback pending review';
  end if;
end $$;
drop table public.product_feedback;
drop function private.limit_feedback_submissions();
