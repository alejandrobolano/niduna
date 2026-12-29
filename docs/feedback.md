# Private feedback review

The account panel submits to public.product_feedback. Only authenticated, non-anonymous users may insert the five intake fields (five submissions per account per hour). There is no client read or moderation permission. Use the restricted Supabase dashboard, not a family admin account, to review.

1. Filter status = pending in Table Editor. Reply privately only if contact details were provided. Set status = rejected to decline.
2. Choose category ideas (Ideas), q-a (Q&A) or general (General). Write public_title and public_body separately. Remove all identifying details, sensitive data, mentions, private links and embedded media. Do not copy raw input. The publisher rejects @ signs.
3. Set status = approved last. This authorizes public posting. After merge to master, Publish reviewed feedback runs hourly or via manual dispatch on master using the production environment and GitHub Actions bot. It uses SUPABASE_SECRET_KEY and EXPO_PUBLIC_SUPABASE_URL plus the temporary GITHUB_TOKEN.
4. Verify status = published and discussion_url. If publishing is stuck after a failure, check GitHub before retrying. If posted, set discussion_url and published in the same update. Only reset to approved after confirming there is no duplicate.

Submitted feedback is deleted with the account. Public discussions are independent. Changing repository or categories requires updating the publisher IDs and tests.
